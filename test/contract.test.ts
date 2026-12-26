import assert from "node:assert/strict";
import { once } from "node:events";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { WebSocket } from "ws";
import { bucketOf, pointsFor } from "../src/scoring";

interface ApiData {
  status?: string; token?: string; error?: string;
  balls?: { seq: number; innings?: number; over: number; runs: number }[];
  leaderboard?: { points: number }[];
}

const closeServer = (target: Server) => new Promise<void>((resolve) => {
  target.closeAllConnections();
  target.close(() => resolve());
});

const llm = createServer((req, res) => {
  let body = "";
  req.on("data", (chunk) => { body += chunk; });
  req.on("end", () => {
    const parsed = JSON.parse(body) as { messages?: { role?: string; content?: string }[] };
    const messages = parsed.messages ?? [];
    const system = messages.find((message) => message.role === "system")?.content ?? "";
    const lastMessage = messages.at(-1)?.content ?? "";
    const content = !system.includes("moderate") ? "Nicely played" : lastMessage.includes("abuse") ? "BLOCK" : "ALLOW";
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ choices: [{ message: { content } }] }));
  });
});

test("replay, moderation, rate limit and scoring", async () => {
  await new Promise<void>((done) => llm.listen(0, done));
  Object.assign(process.env, { DB_PATH: ":memory:", JWT_SECRET: "test-secret-test-secret-test-secret",
    LLM_URL: `http://localhost:${(llm.address() as AddressInfo).port}`, LLM_API_KEY: "test", LLM_MODEL: "test" });
  delete process.env.REDIS_URL;
  delete process.env.VAPID_PUBLIC_KEY;
  delete process.env.VAPID_PRIVATE_KEY;
  const { server, bowl } = await import("../src/server.js");
  await new Promise<void>((done) => server.listen(0, done));
  const host = `localhost:${(server.address() as AddressInfo).port}`;
  let token = "";
  let socket: WebSocket | undefined;
  const call = async (path: string, body?: object) => {
    const response = await fetch(`http://${host}/api${path}`, {
      method: body ? "POST" : "GET",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const raw = await response.text();
    const data = (response.headers.get("content-type")?.includes("application/json") ? JSON.parse(raw) : {}) as ApiData;
    return { status: response.status, data };
  };
  try {
    assert.deepEqual((await call("/health")).data, { status: "ok" });
    token = (await call("/auth/signup", { email: "a@b.co", password: "password1", name: "A" })).data.token ?? "";
    assert.equal((await call("/matches/demo/simulate", {})).status, 403);
    const first = bowl();
    bowl();
    assert.equal((await call("/matches/demo/predictions", { innings: 1, over: 1, bucket: "0-5" })).status, 409);
    assert.equal((await call("/matches/demo/predictions", { innings: 1, over: 2, bucket: "0-5" })).status, 201);

    const seqs: number[] = [];
    let targetSeq = Infinity;
    let resolveTarget: (() => void) | undefined;
    socket = new WebSocket(`ws://${host}/ws?matchId=demo&since=${first.seq}`);
    socket.on("message", (raw) => {
      const message = JSON.parse(String(raw)) as { type?: string; seq?: number };
      if (message.type === "ball" && typeof message.seq === "number") {
        seqs.push(message.seq);
        if (message.seq >= targetSeq) resolveTarget?.();
      }
    });
    await once(socket, "open");
    let last = bowl();
    while (last.totalLegal < 12) last = bowl();
    targetSeq = last.seq;
    if (!seqs.some((seq) => seq >= targetSeq)) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Timed out waiting for seq ${targetSeq}`)), 5000);
        resolveTarget = () => { clearTimeout(timer); resolve(); };
      });
    }
    const closed = once(socket, "close");
    socket.close();
    await closed;
    const balls = (await call("/matches/demo/balls?since=0")).data.balls ?? [];
    assert.deepEqual(seqs, balls.slice(1).map((ball) => ball.seq));

    const runs = balls.filter((ball) => ball.innings === 1 && ball.over === 2).reduce((sum, ball) => sum + ball.runs, 0);
    assert.equal((await call("/matches/demo/leaderboard")).data.leaderboard?.[0]?.points, pointsFor(0, bucketOf(runs)));

    assert.equal((await call("/matches/demo/chat", { text: "abuse" })).status, 422);
    for (let i = 0; i < 4; i++) assert.equal((await call("/matches/demo/chat", { text: "hi" })).status, 201);
    assert.equal((await call("/matches/demo/chat", { text: "hi" })).status, 429);

    assert.equal((await call("/push/subscribe", {
      endpoint: "https://fcm.googleapis.com/fcm/send/test-token",
      keys: { p256dh: "not-valid!", auth: "bad!" },
    })).status, 400);

    for (const query of ["since=1e2", "since=", "since=0x10"]) {
      assert.equal((await call(`/matches/demo/balls?${query}`)).status, 400);
    }

    const slashSignup = await call("/auth/signup/", { email: "slash@b.co", password: "password1", name: "Slash" });
    assert.notEqual(slashSignup.status, 401);
    assert.notEqual(slashSignup.data.error, "Wrong email or password");

    for (let i = 0; i < 10; i++) {
      const path = i < 5 ? "/auth/login/" : "/auth/LOGIN";
      assert.equal((await call(path, { email: "limit@b.co", password: "wrong-password" })).status, 401);
    }
    assert.equal((await call("/auth/login/", { email: "limit@b.co", password: "wrong-password" })).status, 429);
    assert.equal((await call("/auth/LOGIN", { email: "limit@b.co", password: "wrong-password" })).status, 429);
  } finally {
    if (socket && socket.readyState !== WebSocket.CLOSED) {
      socket.on("error", () => {});
      socket.terminate();
    }
    await Promise.all([closeServer(server), closeServer(llm)]);
  }
});
