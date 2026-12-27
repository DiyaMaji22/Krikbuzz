# Krikbuzz Live — Architecture

## System diagram

```mermaid
flowchart LR
  Fans["Fans (React 19 + Three.js + PWA)"]
  Proxy["Nginx Reverse Proxy (:80 / :443, TLS + WS Upgrade)"]
  API["Express 5 REST API (:3000)"]
  Hub["WebSocket Hub (/ws, match rooms)"]
  Sim["15-Match Simulator (2.5s tick)"]
  DB[("SQLite WAL (node:sqlite)")]
  Redis[("Redis Pub/Sub (optional G1)")]
  LLM["OpenAI-compatible LLM (Groq qwen/qwen3.8-27b)"]
  Push["Web Push (VAPID)"]

  Fans -- "HTTPS / WSS" --> Proxy
  Proxy --> API
  Proxy --> Hub
  Sim -- "BEGIN IMMEDIATE" --> DB
  Sim -- "ball / summary" --> Hub
  Sim -. "only when AI toggle ON + viewers" .-> LLM
  API --> DB
  API -- "moderation / intent" --> LLM
  API --> Push
  Hub --> DB
  Hub <-. "pSubscribe krikbuzz:*" .-> Redis
  Hub -- "fan-out" --> Fans
```

- **Single origin:** Express serves the compiled Vite frontend (`public/`), REST API (`/api/*`), and native WebSocket hub (`/ws`).
- **Reverse proxy:** Nginx terminates Let's Encrypt TLS on `:443`, upgrades `/ws` (`proxy_http_version 1.1`, `proxy_buffering off`, `proxy_read_timeout 86400`), and passes `X-Forwarded-For` with `TRUST_PROXY=1`.
- **Multi-instance scaling (G1):** `app1` runs `SIMULATOR=on`; `app2` runs `SIMULATOR=off`. Both share SQLite/Redis (`krikbuzz:*` pattern subscription) so deliveries broadcast on `app1` reach sockets connected to `app2`.

## Reconnect & replay flow

```mermaid
sequenceDiagram
  participant C as Client
  participant H as WebSocket Hub
  participant D as SQLite (balls / chat / summaries)

  C->>H: Connect /ws?matchId=demo&since=42
  H->>D: ballsSince("demo", 42) + last 20 chat + latest summary
  H-->>C: Send missed balls (seq > 42) in order
  H->>H: Register socket with replayedSeq = maxSeq (same sync tick)
  H-->>C: Live ball (seq 45)
  Note over H,C: Redis duplicates with type="ball" && seq <= replayedSeq are dropped per socket
```

Because SQLite replay and room registration run synchronously inside one Node event-loop tick, no live delivery can slip between replay and live subscription.

## Data model (SQLite WAL)

Configured with `PRAGMA journal_mode=WAL;` and `PRAGMA busy_timeout = 5000;` in [`src/db.ts`](src/db.ts) and [`src/push.ts`](src/push.ts).

```mermaid
erDiagram
  users ||--o{ predictions : submits
  users {
    INTEGER id PK
    TEXT email UK
    TEXT name
    TEXT hash "scrypt hash"
    TEXT role "fan | admin"
  }
  balls {
    INTEGER seq PK "AUTOINCREMENT"
    TEXT matchId
    INT cycle
    INT innings
    INT overNo
    INT ballNo
    TEXT batter
    TEXT bowler
    INT batterRuns
    INT runs
    TEXT extra "wide | noball | null"
    INT wicket "0 | 1"
    INT totalRuns
    INT totalWickets
    INT totalLegal
    INT target "nullable"
    TEXT commentary "nullable"
  }
  predictions {
    INT userId PK
    TEXT matchId PK
    INT cycle PK
    INT innings PK
    INT overNo PK
    INT bucket "0 (0-5) | 1 (6-10) | 2 (11+)"
    INT points "nullable until settled"
  }
  summaries {
    TEXT matchId PK
    TEXT data "JSON headline + 3 highlights"
  }
  chat {
    INTEGER id PK
    TEXT matchId
    TEXT name
    TEXT text
  }
  subscriptions {
    TEXT endpoint PK
    TEXT data "JSON endpoint + p256dh + auth"
  }
```

**Indexes & retention:**
- `ballsByOver` on `balls(matchId, cycle, innings, overNo)` — fast over settlement & scorecard queries.
- `predictionsByOver` on `predictions(matchId, cycle, innings, overNo)` — fast lock/settle lookups.
- **Composite primary key** on `predictions(userId, matchId, cycle, innings, overNo)` guarantees at most one prediction per fan per over at the database level.
- **Pruning:** Only `balls` is pruned on innings 2 completion (keeps ~12 match cycles for replay). `users`, `predictions`, `chat`, `summaries`, and `subscriptions` are retained.
- **Transactions:** Ball inserts, over settlement, and cycle cleanup execute atomically inside `BEGIN IMMEDIATE` / `COMMIT` transactions.

## AI guardrail pipeline

1. **Grounded Q&A (`POST /api/matches/:id/ask`):**
   - The LLM (`temperature: 0`, `maxTokens: 16`) only classifies the question into one of 8 fixed intents: `top_scorer`, `top_wicket_taker`, `score`, `last_over`, `run_rate`, `partnership`, `player`, `unknown`.
   - Every number comes exclusively from SQLite via deterministic templates in [`src/stats.ts`](src/stats.ts). `unknown`, out-of-scope, or ambiguous/missing players return `"I can't answer that from the current innings data."`
2. **Non-blocking commentary & innings summary:**
   - The ball event is stored and broadcast before `commentate(ball)` runs; commentary updates arrive asynchronously as `"type": "commentary"`.
   - Any LLM line containing digits or number words (`hundred`, `fifty`, `century`) is rejected in favor of deterministic `fallbackLine(ball)`.
   - **Quota protection:** AI commentary and AI innings headlines default **OFF** (`GET`/`POST /api/commentary/ai`). When toggled ON in the UI, a 5-minute auto-off timer (`AI_COMMENTARY_TTL_MS`) prevents forgotten tabs from exhausting free-tier daily quotas.
3. **Chat moderation (`POST /api/matches/:id/chat`):**
   - First runs normalized local profanity/obfuscation filtering (invisible chars, leetspeak, repeated chars, inline separators, Hinglish abuse).
   - If an LLM is configured, clean-looking messages are verified at `temperature: 0` (`ALLOW` / `BLOCK`). Unmoderated text fails closed with HTTP `503` if the configured LLM errors/times out; blocked text returns HTTP `422`.
   - When no LLM key is configured, both moderation and intent classification degrade cleanly to local deterministic rules (`mode: "rules"`).
4. **Separate cooldowns:** `"commentary"` and `"api"` rate-limit cooldowns are isolated in [`src/llm.ts`](src/llm.ts), honoring clamped `Retry-After` headers (`1–300s`).

## What breaks first at 100,000 fans

1. **Single-process sockets & fan-out CPU:** OS file descriptors, TLS termination, and serializing/broadcasting JSON to 100k WebSockets overwhelm one Node instance.
   - *Fix:* Run a fleet of stateless WebSocket hub pods behind an L4/L7 load balancer, sharded by match room via Redis pub/sub or NATS/Kafka.
2. **SQLite write/replay bottleneck:** Concurrent predictions, chat writes, and mass-reconnect `ballsSince` queries contend on a single writer lock and local disk.
   - *Fix:* Move persistent writes to Postgres (connection pooled) and serve hot `ballsSince` replay windows from Redis sorted sets or an in-memory ring buffer per node.
3. **Per-instance rate limiters & AI toggle state:** In-memory sliding windows and `aiCommentaryUntil` don't sync across multiple hosts.
   - *Fix:* Back rate limiters and feature flags with Redis (`INCR` + `PEXPIRE` / Lua scripts).
4. **LLM rate limits & latency:** Free/low-tier LLM APIs saturate immediately under chat bursts.
   - *Fix:* Batch/cache commentary once per ball globally, queue moderation workers with strict timeouts, and use a dedicated low-latency paid tier or local moderation classifier.

## Key trade-offs

| Decision | Benefit | Trade-off |
|---|---|---|
| Built-in `node:sqlite` (WAL) | Zero external DB or native C++ build on EC2 | Single-host writes; swap to Postgres beyond one node |
| Native `ws` instead of Socket.IO | Minimal overhead (9 ms max spread for 50 WSS clients on `t3.small`) | Manual room/replay logic instead of built-in Socket.IO helpers |
| Express + static Vite bundle on one origin | Simple single-service deploy, zero CORS issues | Static assets aren't CDN-cached unless fronted by a CDN |
| AI commentary toggle defaults OFF (5-min TTL) | Protects free-tier Groq 100 RPD quota for Ask/Chat & judges | Commentary falls back to deterministic lines until clicked ON |
| Fail-closed moderation when LLM configured | Abuse never slips through during LLM outages | Returns `503` if configured provider rate-limits or goes down |
| Procedural Three.js scenes (no external GLBs) | Zero CDN/asset dependency, strict CSP (`default-src 'self'`) | Larger initial JS chunk (~1.16 MB before gzip, 328 kB gzipped) |
