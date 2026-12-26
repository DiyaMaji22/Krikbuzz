# Krikbuzz Live

Real-time cricket scoreboard, ball-by-ball commentary, over predictions, moderated fan chat, and grounded stats Q&A.

```mermaid
flowchart LR
  Sim[Simulator] --> DB[(SQLite)] --> Hub[WebSocket Hub] --> Fans[Fans / React 19 UI]
  Sim --> LLM[OpenAI-compatible LLM] --> Hub
  Fans --> API[Express 5 REST API] --> DB
  API --> LLM
  API --> Push[Web Push]
  Hub <-.-> Redis[(Redis Pub/Sub)]
```

## Stack

- **Frontend:** React 19, Vite, Tailwind CSS v4 (swappable themes), Radix UI, Framer Motion
- **Backend:** Express 5, Node.js `node:sqlite` (WAL), `ws`, Redis pub/sub, `web-push`
- **AI:** Any OpenAI-compatible chat completions endpoint (optional; degrades cleanly when unconfigured)

## Quick start

```bash
cp .env.example .env   # set JWT_SECRET (32+ chars); LLM_* and VAPID_* are optional
npm install && npm run build && npm start
```

Checks:

```bash
npm run typecheck
npm test
```

Single-container run:

```bash
docker build -t krikbuzz . && docker run -p 3000:3000 --env-file .env -e DB_PATH=/data/krikbuzz.db -v krikbuzz:/data krikbuzz
```

On a host, mount a persistent volume at `/data` writable by the `node` user.

## Two-instance Redis demo

```bash
docker compose up --build
```

Starts `redis`, `app1` (`http://localhost:3000`, `SIMULATOR=on`), and `app2` (`http://localhost:3001`, `SIMULATOR=off`) sharing `krikbuzz-data:/data`, `JWT_SECRET`, and Redis pub/sub (`REDIS_URL=redis://redis:6379`). Events produced on `app1` fan out live to WebSocket clients connected to `app2`.

Requires `JWT_SECRET` in `.env` or your environment. `LLM_*`, `ADMIN_*`, and `VAPID_*` are forwarded if set.

## API & WebSocket contract

The single active match ID is `demo` (unknown `:id` values return `404`). Routes accepting `fan` also allow `admin`.

| Route | Auth | Notes |
|---|---|---|
| `GET /api/health` | none | `{ status: "ok" }` |
| `GET /api/matches` | none | Live match list (`demo`), latest `seq`, score, `nextOver` |
| `GET /api/matches/:id/balls?since=` | none | Ball replay after `seq` (`since` must be a non-negative integer) |
| `GET /api/matches/:id/leaderboard` | none | Top prediction scores |
| `GET /api/push/key` | none | Public VAPID key or `null` |
| `POST /api/auth/signup` | none | Creates a `fan` user; returns JWT + profile |
| `POST /api/auth/login` | none | Authenticates user; returns JWT + profile |
| `POST /api/matches/:id/predictions` | fan / admin | Predict next over's runs bucket (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/predictions/me` | fan / admin | Current user's predictions (`Cache-Control: no-store`) |
| `POST /api/matches/:id/chat` | fan / admin | Fail-closed LLM moderation; returns `503` if LLM keys are blank/unavailable, `422` if blocked |
| `POST /api/matches/:id/ask` | fan / admin | LLM intent classifier + SQL answer; returns `503` if LLM keys are blank/unavailable |
| `POST /api/push/subscribe` | fan / admin | Registers a Web Push subscription (known push hosts only) |
| `POST /api/matches/:id/simulate` | admin | Bowls one ball immediately (`409` when `SIMULATOR=off`) |
| `WS /ws?matchId=demo&since=<seq>` | none | Live stream + replay (outside `/api`); emits `ball`, `commentary`, `chat`, `summary` |

## Walkthrough talking points

- **How reconnecting fans catch up without missing a ball:** On WebSocket connect, replay (`ballsSince(matchId, since)`) and client registration (`replayedSeq`) execute in a single synchronous Node tick, so no live delivery can interleave or be skipped. When Redis is enabled, async pub/sub duplicates are dropped per socket whenever `type === "ball"` and `seq <= replayedSeq`.
- **How AI stats avoid hallucination:** In `/api/matches/:id/ask`, the LLM (`temperature: 0`) only classifies the question into one of 8 intents (`top_scorer`, `top_wicket_taker`, `score`, `last_over`, `run_rate`, `partnership`, `player`, `unknown`). Every number is queried from SQLite and inserted into a fixed template; `unknown` and unrecognized/ambiguous players are refused. Commentary and headlines reject any LLM line containing digits or number words (`hundred`, `fifty`, `century`), falling back to deterministic templates.
- **What breaks first at 100k fans:** A single Node process hits socket/file-descriptor limits, JSON fan-out CPU, outbound bandwidth, and mass-reconnect replay spikes against SQLite. Fix: horizontally scaled WebSocket hubs behind a load balancer, Redis pub/sub (already wired), a shared cached replay buffer, Postgres instead of SQLite for multi-host writes, and shared Redis rate limiting.

## Design trade-offs

- **Simulator cadence:** `demo` bowls one ball every 2.5s when `SIMULATOR` is not `off`.
- **Bounded ball history:** Only the `balls` table is pruned (keeping roughly 12 match cycles after each innings 2 completes); `chat`, `predictions`, `users`, `summaries`, and `subscriptions` are not cycle-pruned.
- **LLM quota & isolation:** When nobody is connected, both `commentate()` and `summarize()` use deterministic templates without calling the LLM. With `REDIS_URL` set, `hasViewers()` assumes viewers may be attached to another instance. Background commentary and interactive API calls (`chat` moderation, `/ask`) keep separate rate-limit cooldowns so a commentary `429` never takes moderation or `/ask` offline.
- **Fail-closed moderation:** Unmoderated chat messages are never broadcast.
- **Per-instance rate limits:** In-memory sliding windows are per server instance; multi-host production deployments should move them to Redis.
- **Web Push:** Generate keys with `npx web-push generate-vapid-keys`; requires HTTPS or `localhost`.
- **Load test:** `npm run load -- wss://your-host 50 30`.
