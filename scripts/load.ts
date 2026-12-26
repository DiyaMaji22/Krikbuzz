import { WebSocket } from "ws";

const [base = "ws://localhost:3000", count = "50", seconds = "30"] = process.argv.slice(2);
const clients = Number(count);
const arrivals = new Map<number, number[]>();
const sockets = Array.from({ length: clients }, () => {
  const socket = new WebSocket(`${base}/ws?matchId=demo&since=${Number.MAX_SAFE_INTEGER}`);
  socket.on("error", (error) => console.error(error.message));
  socket.on("message", (data) => {
    const { type, seq } = JSON.parse(String(data)) as { type: string; seq: number };
    if (type === "ball") arrivals.set(seq, [...(arrivals.get(seq) ?? []), performance.now()]);
  });
  return socket;
});

setTimeout(() => {
  sockets.forEach((socket) => socket.close());
  // First and last balls may straddle connect and close
  const balls = [...arrivals.values()].slice(1, -1);
  const missed = balls.reduce((sum, times) => sum + clients - times.length, 0);
  // Spread between first and last receiver is immune to client/server clock skew
  const spread = Math.max(0, ...balls.map((times) => Math.max(...times) - Math.min(...times)));
  console.log({ balls: balls.length, missed, maxSpreadMs: Math.round(spread) });
  process.exitCode = !balls.length || missed || spread > 1000 ? 1 : 0;
}, Number(seconds) * 1000);
