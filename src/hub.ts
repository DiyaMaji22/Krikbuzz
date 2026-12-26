import type { Server } from "node:http";
import { createClient } from "redis";
import { WebSocket, WebSocketServer } from "ws";

const MAX_LAG_BYTES = 1_000_000;
interface Envelope { type: string; seq?: number }
interface Client { replayedSeq: number; replayBytes: number; alive: boolean }

export function createHub(server: Server, matchId: string, backlog: (since: string | null) => Envelope[], maxSeq?: () => number) {
  const sockets = new WebSocketServer({ server, path: "/ws", maxPayload: 1024 });
  const clients = new WeakMap<WebSocket, Client>();

  sockets.on("connection", (socket, request) => {
    const client: Client = { replayedSeq: 0, replayBytes: 0, alive: true };
    clients.set(socket, client);
    socket.on("error", (error) => console.error("socket:", error));
    socket.on("pong", () => { client.alive = true; });
    try {
      const query = new URL(request.url ?? "", "http://localhost").searchParams;
      if (query.get("matchId") !== matchId) return socket.close(1008, "Unknown match");
      const rawSince = query.get("since");
      // Replay runs in one synchronous tick, so no live ball can interleave or be lost
      const messages = backlog(rawSince);
      const parsedSince = Number(rawSince ?? 0);
      if (Number.isSafeInteger(parsedSince) && parsedSince >= 0) {
        client.replayedSeq = Math.min(parsedSince, maxSeq ? maxSeq() : 0);
      }
      for (const message of messages) {
        if (message.type === "ball") client.replayedSeq = Math.max(client.replayedSeq, message.seq ?? 0);
        socket.send(JSON.stringify(message));
      }
      client.replayBytes = socket.bufferedAmount;
    } catch (error) {
      console.error("connection:", error);
      socket.close(1008, "Bad request");
    }
  });

  function deliver(payload: string): void {
    let message: Envelope;
    try {
      message = JSON.parse(payload) as Envelope;
    } catch (error) {
      console.error("deliver:", error);
      return;
    }
    const { type, seq } = message;
    for (const socket of sockets.clients) {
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
    sockets.close(() => resolve());
  });

  const url = process.env.REDIS_URL;
  // With Redis, viewers may be connected to another instance
  const hasViewers = () => Boolean(url) || sockets.clients.size > 0;
  if (!url) return { hasViewers, broadcast: <T extends Envelope>(message: T) => deliver(JSON.stringify(message)), close: closeSockets };

  const publisher = createClient({ url });
  const subscriber = publisher.duplicate();
  for (const redis of [publisher, subscriber]) redis.on("error", (error) => console.error("redis:", error));
  Promise.all([publisher.connect(), subscriber.connect()])
    .then(() => subscriber.subscribe(matchId, deliver))
    .catch((error: unknown) => { console.error("redis startup:", error); process.exit(1); });
  const broadcast = <T extends Envelope>(message: T) => {
    publisher.publish(matchId, JSON.stringify(message)).catch((error: unknown) => console.error("publish:", error));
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
