import type { Server } from "node:http";
import { createClient } from "redis";
import { WebSocket, WebSocketServer } from "ws";

const MAX_LAG_BYTES = 1_000_000;
const REDIS_PREFIX = "krikbuzz:";
interface Envelope { type: string; seq?: number }
interface Client { replayedSeq: number; replayBytes: number; alive: boolean }

export interface MatchHubSource {
  backlog: (since: string | null) => Envelope[];
  maxSeq: () => number;
}

export function createHub(server: Server, resolveMatch: (matchId: string) => MatchHubSource | null) {
  const sockets = new WebSocketServer({ server, path: "/ws", maxPayload: 1024 });
  const clients = new WeakMap<WebSocket, Client>();
  const rooms = new Map<string, Set<WebSocket>>();

  sockets.on("connection", (socket, request) => {
    const client: Client = { replayedSeq: 0, replayBytes: 0, alive: true };
    clients.set(socket, client);
    socket.on("error", (error) => console.error("socket:", error));
    socket.on("pong", () => { client.alive = true; });
    let joinedMatchId: string | null = null;
    const leaveRoom = () => {
      if (!joinedMatchId) return;
      const current = rooms.get(joinedMatchId);
      if (!current) return;
      current.delete(socket);
      if (current.size === 0) rooms.delete(joinedMatchId);
      joinedMatchId = null;
    };
    try {
      const query = new URL(request.url ?? "", "http://localhost").searchParams;
      const matchId = query.get("matchId") ?? "";
      const source = matchId ? resolveMatch(matchId) : null;
      if (!source) return socket.close(1008, "Unknown match");
      const rawSince = query.get("since");
      // Replay and room join run in one synchronous tick, so no live ball can interleave or be lost
      const messages = source.backlog(rawSince);
      const parsedSince = Number(rawSince ?? 0);
      if (Number.isSafeInteger(parsedSince) && parsedSince >= 0) {
        client.replayedSeq = Math.min(parsedSince, source.maxSeq());
      }
      for (const message of messages) {
        if (message.type === "ball") client.replayedSeq = Math.max(client.replayedSeq, message.seq ?? 0);
        socket.send(JSON.stringify(message));
      }
      client.replayBytes = socket.bufferedAmount;
      let room = rooms.get(matchId);
      if (!room) {
        room = new Set<WebSocket>();
        rooms.set(matchId, room);
      }
      room.add(socket);
      joinedMatchId = matchId;
      socket.on("close", leaveRoom);
    } catch (error) {
      leaveRoom();
      console.error("connection:", error);
      socket.close(1008, "Bad request");
    }
  });

  function deliver(matchId: string, payload: string): void {
    const room = rooms.get(matchId);
    if (!room || room.size === 0) return;
    let message: Envelope;
    try {
      message = JSON.parse(payload) as Envelope;
    } catch (error) {
      console.error("deliver:", error);
      return;
    }
    const { type, seq } = message;
    for (const socket of room) {
      const client = clients.get(socket);
      // Redis delivery is async, so a ball may already have been replayed
      if (!client || socket.readyState !== WebSocket.OPEN || (type === "ball" && (seq ?? 0) <= client.replayedSeq)) continue;
      client.replayBytes = Math.min(client.replayBytes, socket.bufferedAmount);
      if (socket.bufferedAmount > MAX_LAG_BYTES + client.replayBytes) socket.terminate();
      else socket.send(payload);
    }
  }

  const heartbeat = setInterval(() => {
    for (const socket of sockets.clients) {
      const client = clients.get(socket);
      if (!client?.alive) { socket.terminate(); continue; }
      client.alive = false;
      socket.ping();
    }
  }, 30_000).unref();
  server.on("close", () => clearInterval(heartbeat));

  const closeSockets = () => new Promise<void>((resolve) => {
    clearInterval(heartbeat);
    for (const socket of sockets.clients) socket.terminate();
    rooms.clear();
    sockets.close(() => resolve());
  });

  const url = process.env.REDIS_URL;
  // With Redis, viewers may be connected to another instance
  const hasViewers = (matchId: string): boolean => Boolean(url) || (rooms.get(matchId)?.size ?? 0) > 0;
  if (!url) {
    return {
      hasViewers,
      broadcast: <T extends Envelope>(matchId: string, message: T) => deliver(matchId, JSON.stringify(message)),
      close: closeSockets,
    };
  }

  const publisher = createClient({ url });
  const subscriber = publisher.duplicate();
  for (const redis of [publisher, subscriber]) redis.on("error", (error) => console.error("redis:", error));
  Promise.all([publisher.connect(), subscriber.connect()])
    .then(() => subscriber.pSubscribe(`${REDIS_PREFIX}*`, (payload, channel) => {
      if (channel.startsWith(REDIS_PREFIX)) deliver(channel.slice(REDIS_PREFIX.length), payload);
    }))
    .catch((error: unknown) => { console.error("redis startup:", error); process.exit(1); });
  const broadcast = <T extends Envelope>(matchId: string, message: T) => {
    publisher.publish(`${REDIS_PREFIX}${matchId}`, JSON.stringify(message))
      .catch((error: unknown) => console.error("publish:", error));
  };
  const close = async (): Promise<void> => {
    await closeSockets();
    await Promise.all([publisher, subscriber].map(async (redis) => {
      try {
        if (redis.isOpen) await redis.quit();
      } catch {
        // Ignore already-closed errors
      }
    }));
  };
  return { hasViewers, broadcast, close };
}
