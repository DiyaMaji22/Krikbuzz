import express, { ErrorRequestHandler } from "express";
import { createServer } from "node:http";
import { join } from "node:path";
import { DUMMY_HASH, hashPassword, hashPasswordAsync, issueToken, requireRole, User, verifyPasswordAsync } from "./auth";
import { Ball, ballsSince, db, lastBall, scoreAt, transaction } from "./db";
import { createHub } from "./hub";
import { classify, getAiCommentaryState, isAllowed, isLlmConfigured, setAiCommentaryEnabled } from "./llm";
import { DEFAULT_MATCH_ID, getMatch, MATCH_BY_ID, MATCHES, type MatchMeta } from "./matches";
import { leaderboard, nextOver, predictionsBy } from "./predictions";
import { notifyWicket, pushKey, subscribe } from "./push";
import { createRateLimiter } from "./rateLimit";
import { bucketLabels, MAX_LEGAL_BALLS } from "./scoring";
import { createSimulator } from "./sim";
import { answer, currentPlayers, latestSummary } from "./stats";

class HttpError extends Error { constructor(readonly status: number, message: string) { super(message); } }

function text(value: unknown, field: string, max: number): string {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new HttpError(400, `Invalid ${field}`);
  return value.trim();
}
function passwordField(value: unknown): string {
  if (typeof value !== "string" || value.length < 1 || value.length > 200) throw new HttpError(400, "Invalid password");
  return value;
}
function sequence(value: unknown): number {
  if (value === undefined) return 0;
  if (typeof value !== "string" || !/^\d+$/.test(value)) throw new HttpError(400, "Invalid since");
  const since = Number(value);
  if (!Number.isSafeInteger(since)) throw new HttpError(400, "Invalid since");
  return since;
}

const app = express();
app.disable("x-powered-by");
if (process.env.TRUST_PROXY === "1") app.set("trust proxy", 1);
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' ws: wss:; img-src 'self' data:; frame-ancestors 'none'",
  );
  next();
});
export const server = createServer(app);
const ballMessage = (type: "ball" | "commentary", ball: Ball, meta: MatchMeta, next = nextOver(meta.id)) =>
  ({ type, ...ball, score: scoreAt(ball, meta.teams), nextOver: next });
const simulating = process.env.SIMULATOR !== "off";
const { broadcast, close: closeHub, hasViewers } = createHub(server, (matchId) => {
  const meta = getMatch(matchId);
  if (!meta) return null;
  return {
    backlog: (since) => {
      const next = nextOver(matchId);
      const summary = latestSummary(matchId);
      return [
        ...ballsSince(matchId, sequence(since ?? undefined)).map((ball) => ballMessage("ball", ball, meta, next)),
        ...db.prepare("SELECT name,text FROM chat WHERE matchId=? ORDER BY id DESC LIMIT 20").all(matchId)
          .reverse().map((message) => ({ type: "chat", ...message })),
        ...(summary ? [summary] : []),
      ];
    },
    maxSeq: () => lastBall(matchId)?.seq ?? 0,
  };
});
const seeding = new Set<string>();
const seededMaxSeq = new Map<string, number>();
const simulators = new Map<string, () => Ball>();
for (const meta of MATCHES) {
  simulators.set(
    meta.id,
    createSimulator(
      meta.id,
      (event) => {
        const maxSeed = seededMaxSeq.get(meta.id) ?? 0;
        if (event.type === "summary") {
          if (!seeding.has(meta.id) && (lastBall(meta.id)?.seq ?? 0) > maxSeed) {
            broadcast(meta.id, event);
          }
          return;
        }
        if (seeding.has(meta.id) || event.ball.seq <= maxSeed) return;
        broadcast(meta.id, ballMessage(event.type, event.ball, meta));
        if (event.type === "ball" && event.ball.wicket) {
          notifyWicket(`${event.ball.batter} is out, bowled by ${event.ball.bowler}`);
        }
      },
      () => !seeding.has(meta.id) && hasViewers(meta.id),
      Math.random,
      meta.players,
      meta.teams,
    ),
  );
}
export const bowl = simulators.get(DEFAULT_MATCH_ID)!;

const signupLimit = createRateLimiter(10, 60_000);
const loginIpLimit = createRateLimiter(30, 60_000);
const loginLimit = createRateLimiter(10, 60_000);
const chatLimit = createRateLimiter(5, 10_000);
const askLimit = createRateLimiter(5, 10_000);
const aiToggleLimit = createRateLimiter(20, 60_000);

app.use(express.json({ limit: "4kb" }), express.static(join(process.cwd(), "public")));
app.use("/api/auth", (_req, res, next) => { res.setHeader("Cache-Control", "no-store"); next(); });
app.get("/api/health", (_req, res) => { res.json({ status: "ok" }); });
app.get("/api/commentary/ai", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json(getAiCommentaryState());
});
app.post("/api/commentary/ai", (req, res) => {
  if (!aiToggleLimit(req.ip ?? "")) throw new HttpError(429, "Too many toggles, wait a moment");
  if (typeof req.body?.enabled !== "boolean") throw new HttpError(400, "enabled must be a boolean");
  res.json(setAiCommentaryEnabled(req.body.enabled));
});

const findUser = (email: string) =>
  db.prepare("SELECT id,email,name,role,hash FROM users WHERE email=?").get(email) as unknown as (User & { hash: string }) | undefined;

app.post("/api/auth/signup", async (req, res) => {
  if (!signupLimit(req.ip ?? "")) throw new HttpError(429, "Too many attempts, wait a minute");
  const body = req.body ?? {};
  const email = text(body.email, "email", 200).toLowerCase();
  const password = passwordField(body.password);
  if (!/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
    throw new HttpError(400, "Use a valid email and 8+ character password");
  }
  const name = text(body.name, "name", 40);
  const hash = await hashPasswordAsync(password);
  const result = db.prepare("INSERT OR IGNORE INTO users(email,name,hash,role) VALUES(?,?,?,'fan')")
    .run(email, name, hash);
  if (!result.changes) throw new HttpError(409, "Email already registered");
  const user = findUser(email);
  if (!user) throw new Error("User was not stored");
  const { hash: _hash, ...profile } = user;
  res.json({ token: issueToken(user.id), user: profile });
});

app.post("/api/auth/login", async (req, res) => {
  const ip = req.ip ?? "";
  if (!loginIpLimit(ip)) throw new HttpError(429, "Too many attempts, wait a minute");
  const body = req.body ?? {};
  const email = text(body.email, "email", 200).toLowerCase();
  const password = passwordField(body.password);
  if (!loginLimit(`${ip}:${email}`)) throw new HttpError(429, "Too many attempts, wait a minute");
  const user = findUser(email);
  const valid = await verifyPasswordAsync(password, user?.hash ?? DUMMY_HASH);
  if (!user || !valid) throw new HttpError(401, "Wrong email or password");
  const { hash: _hash, ...profile } = user;
  res.json({ token: issueToken(user.id), user: profile });
});

app.get("/api/matches", (_req, res) => {
  res.json({
    matches: MATCHES.map((meta) => {
      const ball = lastBall(meta.id);
      return {
        id: meta.id,
        title: meta.title,
        teams: meta.teams,
        venue: meta.venue,
        category: meta.category,
        status: "live",
        lastSeq: ball?.seq ?? 0,
        score: ball ? scoreAt(ball, meta.teams) : null,
        nextOver: nextOver(meta.id),
      };
    }),
  });
});
app.param("id", (_req, res, next, id) => {
  const meta = MATCH_BY_ID.get(id);
  if (!meta) return next(new HttpError(404, "Match not found"));
  res.locals.matchId = meta.id;
  res.locals.match = meta;
  next();
});
app.get("/api/matches/:id/balls", (req, res) => {
  res.json({ balls: ballsSince(res.locals.matchId as string, sequence(req.query.since)) });
});
app.get("/api/matches/:id/leaderboard", (_req, res) => {
  res.json({ leaderboard: leaderboard(res.locals.matchId as string) });
});

const fan = requireRole("fan", "admin");

app.post("/api/matches/:id/predictions", fan, (req, res) => {
  const { innings, over, bucket } = req.body ?? {};
  const index = bucketLabels.indexOf(bucket);
  if (![1, 2].includes(innings) || !Number.isInteger(over) || over < 1 || over > MAX_LEGAL_BALLS / 6 || index < 0) {
    throw new HttpError(400, "Invalid prediction");
  }
  const userId = (res.locals.user as User).id;
  const matchId = res.locals.matchId as string;
  transaction(() => {
    const next = nextOver(matchId);
    if (!next || innings !== next.innings || over !== next.over) {
      throw new HttpError(409, "Predictions are open for the next over only");
    }
    const result = db.prepare("INSERT OR IGNORE INTO predictions(userId,matchId,cycle,innings,overNo,bucket) VALUES(?,?,?,?,?,?)")
      .run(userId, matchId, next.cycle, innings, over, index);
    if (!result.changes) throw new HttpError(409, "You already predicted this over");
  });
  res.status(201).json({ innings, over, bucket });
});

app.post("/api/matches/:id/chat", fan, async (req, res) => {
  const user = res.locals.user as User;
  const matchId = res.locals.matchId as string;
  const message = text(req.body?.text, "message", 300);
  if (!chatLimit(String(user.id))) throw new HttpError(429, "Wait a few seconds before sending more");
  // Fail closed: unmoderated text is never published
  const allowed = await isAllowed(message).catch((error: unknown) => {
    console.error("moderation:", error);
    throw new HttpError(503, "Chat moderation is unavailable, try again");
  });
  if (!allowed) throw new HttpError(422, "Message blocked by moderation");
  db.prepare("INSERT INTO chat(matchId,name,text) VALUES(?,?,?)").run(matchId, user.name, message);
  broadcast(matchId, { type: "chat", name: user.name, text: message });
  res.status(201).json({ ok: true, mode: isLlmConfigured() ? "llm" : "rules" });
});

app.post("/api/matches/:id/ask", fan, async (req, res) => {
  const meta = res.locals.match as MatchMeta;
  const question = text(req.body?.question, "question", 200);
  if (!askLimit(String((res.locals.user as User).id))) throw new HttpError(429, "Wait a few seconds before asking again");
  const intent = await classify(question, currentPlayers(meta.id)).catch((error: unknown) => {
    console.error("ask:", error);
    throw new HttpError(503, "Ask is unavailable, try again");
  });
  res.json({ answer: answer(meta.id, intent, question, meta.teams), mode: isLlmConfigured() ? "llm" : "rules" });
});

app.get("/api/matches/:id/predictions/me", fan, (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({ predictions: predictionsBy((res.locals.user as User).id, res.locals.matchId as string) });
});
app.get("/api/push/key", (_req, res) => { res.json({ key: pushKey }); });
app.post("/api/push/subscribe", fan, (req, res) => {
  if (!subscribe(req.body ?? {})) throw new HttpError(400, "Invalid subscription");
  res.status(201).json({ ok: true });
});
app.post("/api/matches/:id/simulate", requireRole("admin"), (_req, res) => {
  if (!simulating) throw new HttpError(409, "Simulator runs on the primary instance");
  res.json({ ball: simulators.get(res.locals.matchId as string)!() });
});

const onError: ErrorRequestHandler = (error: Error & { status?: number }, _req, res, _next) => {
  const status = error.status ?? 500;
  if (status === 500) console.error(error);
  res.status(status).json({ error: status === 500 ? "Something went wrong" : error.message });
};
app.use(onError);

if (require.main === module) {
  const { ADMIN_EMAIL, ADMIN_PASSWORD, PORT } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) {
    db.prepare("INSERT OR IGNORE INTO users(email,name,hash,role) VALUES(?,'Admin',?,'admin')")
      .run(ADMIN_EMAIL.trim().toLowerCase(), hashPassword(ADMIN_PASSWORD));
  }
  if (simulating) {
    for (const meta of MATCHES) {
      if (meta.seedBalls <= 0 || lastBall(meta.id)) continue;
      seeding.add(meta.id);
      let last: Ball | undefined;
      try {
        const bowlMatch = simulators.get(meta.id)!;
        for (let i = 0; i < meta.seedBalls; i++) last = bowlMatch();
      } catch (error) {
        console.error(`seed ${meta.id}:`, error);
      } finally {
        if (last) seededMaxSeq.set(meta.id, last.seq);
        seeding.delete(meta.id);
      }
    }
  }
  const otherMatches = MATCHES.filter((m) => m.id !== DEFAULT_MATCH_ID);
  let idleCursor = 0;
  const tick = () => {
    const toTick = new Set<string>([DEFAULT_MATCH_ID]);
    const idle: string[] = [];
    for (const meta of otherMatches) {
      if (hasViewers(meta.id)) toTick.add(meta.id);
      else idle.push(meta.id);
    }
    if (idle.length > 0) {
      const count = Math.min(3, idle.length);
      for (let i = 0; i < count; i++) toTick.add(idle[(idleCursor + i) % idle.length]);
      idleCursor = (idleCursor + count) % idle.length;
    }
    for (const matchId of toTick) {
      try {
        simulators.get(matchId)!();
      } catch (error) {
        console.error(`simulator ${matchId}:`, error);
      }
    }
  };
  const timer = simulating ? setInterval(tick, 2500) : undefined;
  let shuttingDown = false;
  const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const force = setTimeout(() => process.exit(1), 5000).unref();
    if (timer) clearInterval(timer);
    try {
      await closeHub();
      await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
      db.close();
      clearTimeout(force);
      process.exit(0);
    } catch (error) {
      console.error("shutdown:", error);
      process.exit(1);
    }
  };
  process.on("SIGTERM", () => { void shutdown(); });
  process.on("SIGINT", () => { void shutdown(); });
  server.listen(Number(PORT ?? 3000));
}
