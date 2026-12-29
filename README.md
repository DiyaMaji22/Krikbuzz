# Krikbuzz Live

Real-time cricket match centre with 15 simultaneous live T20 matches, replay-safe WebSockets, over predictions, moderated fan chat, voice input (Ask + Chat), grounded AI stats Q&A, offline PWA support, and a Three.js solar-system UI with two swappable themes (**Obsidian** & **Silver**).

- **Live link:** https://13.201.130.186.sslip.io
- **Architecture doc:** [ARCHITECTURE.md](ARCHITECTURE.md)
- **Verified live 50-client WSS test (`20s`):** `{ balls: 5, missed: 0, maxSpreadMs: 9 }` *(9 ms spread vs 1,000 ms requirement)*

## Screenshots

| Silver theme — live arena & AI commentary toggle | Obsidian theme — monochrome 3D solar system |
|---|---|
| ![Silver live arena with cherry-red 3D cricket ball, emerald Earth planet, and AI live toggle](docs/screenshots/arena-silver.png) | ![Obsidian live arena with black moon and boundary flash](docs/screenshots/arena-obsidian.png) |

| 15 live matches — searchable checkbox selector | 3D championship trophy loading transition |
|---|---|
| ![Searchable checkbox selector showing 15 live T20 matches](docs/screenshots/match-selector.png) | ![Champagne-gold 3D trophy loading screen with red cricket ball](docs/screenshots/trophy-loader.png) |

### Innings summary, predictions, leaderboard, Ask AI & voice-enabled Fan chat

![Innings summary banner, over predictions, leaderboard, Ask the match with voice, and Fan chat live voice dictation](docs/screenshots/chat-voice-ask.png)

```mermaid
flowchart LR
  Sim["15-Match Simulator"] --> DB[("SQLite WAL")] --> Hub["WebSocket Hub (/ws)"] --> Fans["React 19 + Three.js UI"]
  Sim -. "when AI toggle ON" .-> LLM["OpenAI-compatible LLM"] --> Hub
  Fans --> API["Express 5 REST API"] --> DB
  API --> LLM
  API --> Push["Web Push"]
  Hub <-.-> Redis[("Redis Pub/Sub")]
```

## Stack

- **Frontend:** React 19, Vite 8, Tailwind CSS v4 (swappable themes via `data-theme`), Radix UI, Framer Motion, Lucide, Three.js, PWA Service Worker
- **Backend:** Express 5, Node.js `>=22.13` built-in `node:sqlite` (WAL), `ws`, Redis pub/sub (`redis`), `web-push`
- **AI:** Any OpenAI-compatible `/chat/completions` endpoint (verified on Groq `qwen/qwen3.8-27b`); degrades to deterministic local rules when unconfigured
- **Infra:** Native Ubuntu + Nginx + Certbot + `systemd` (`scripts/setup-ec2.sh`), Ansible playbook (`deploy/playbook.yml`), Dockerfile, and 2-instance Redis `docker-compose.yml`

## Setup

### Local development

```bash
cp .env.example .env   # set JWT_SECRET (32+ chars); LLM_*, REDIS_URL, VAPID_* are optional
npm install
npm run build
npm start
```

Open `http://localhost:3000`. Checks:

```bash
npm run typecheck
npm test               # builds backend + frontend, runs all 9 tests
npm run load -- wss://13.201.130.186.sslip.io 50 30
```

### EC2 deployment (no Docker — Nginx + systemd + Certbot)

```bash
git clone https://github.com/DiyaMaji22/Krikbuzz.git ~/krikbuzz
cd ~/krikbuzz
bash scripts/setup-ec2.sh   # installs Node 22, cleans/creates .env, builds, starts systemd & Nginx
sudo certbot --nginx -d <YOUR_IP>.sslip.io --agree-tos --redirect -m you@example.com
```

Rerunning `bash scripts/setup-ec2.sh` preserves an existing Certbot TLS config automatically. An Ansible wrapper is also included at `deploy/playbook.yml` (`deploy/inventory.ini.example`).

### Docker / two-instance Redis pub/sub demo (G1)

```bash
docker build -t krikbuzz . && docker run -p 3000:3000 --env-file .env -e DB_PATH=/data/krikbuzz.db -v krikbuzz:/data krikbuzz
```

```bash
docker compose up --build
```

Starts `redis`, `app1` (`http://localhost:3000`, `SIMULATOR=on`), and `app2` (`http://localhost:3001`, `SIMULATOR=off`) sharing `krikbuzz-data:/data`, `JWT_SECRET`, and Redis pub/sub (`REDIS_URL=redis://redis:6379`).

## Environment variables (`.env.example`)

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `PORT` | no | `3000` | HTTP/WebSocket listen port |
| `DB_PATH` | no | `krikbuzz.db` | SQLite WAL file path |
| `JWT_SECRET` | **yes** | — | 32+ char secret for HS256 bearer tokens |
| `ADMIN_EMAIL` | no | — | Seeds an `admin` account on boot if set with `ADMIN_PASSWORD` |
| `ADMIN_PASSWORD` | no | — | Password for seeded `admin` account |
| `TRUST_PROXY` | no | `0` | Set to `1` behind Nginx so per-IP rate limits use real client IP |
| `LLM_URL` | no | — | Full OpenAI-compatible `/chat/completions` URL (e.g. Groq) |
| `LLM_API_KEY` | no | — | Bearer API key for the LLM provider |
| `LLM_MODEL` | no | — | Active chat model ID (e.g. `qwen/qwen3.8-27b`) |
| `LLM_COMMENTARY` | no | `off` | Set `on` to start with AI ball commentary enabled (otherwise toggled in UI) |
| `REDIS_URL` | no | — | Redis URL for multi-instance WebSocket pub/sub (G1) |
| `SIMULATOR` | no | `on` | Set `off` on secondary instances in multi-instance deployments |
| `VAPID_PUBLIC_KEY` | no | — | Generated via `npx web-push generate-vapid-keys` |
| `VAPID_PRIVATE_KEY` | no | — | Paired private VAPID key |
| `VAPID_SUBJECT` | no | `mailto:admin@example.com` | Contact URI for Web Push |

## Test logins

- **Fan account:** Sign up directly in the UI (**Sign in → Sign up**) or via `POST /api/auth/signup` with any valid email and 8+ character password. Every new signup gets role `fan`.
- **Admin account:** Automatically seeded on server boot when `ADMIN_EMAIL` and `ADMIN_PASSWORD` are set in `.env` (see `.env.example`: `admin@example.com` / `change-me-now` for local testing). Production credentials are never committed to git.
- **Admin-only action:** `POST /api/matches/:id/simulate` requires an `admin` bearer token (`403` for fans).

## Feature status

| Requirement | Status | Implementation |
|---|---|---|
| **M1** Auth & roles (`fan` / `admin`) | Done | Async `scrypt` password hashing + dummy verify, HS256 JWT bearer tokens, server-side role enforcement, per-IP rate limits (`TRUST_PROXY=1`) |
| **M2** Live feed & accurate scorecard | Done | 15 simultaneous live T20 matches (`demo` always first for contract tests), sequenced balls in SQLite, legal-ball overs, runs, wickets, run rate, target/chase status |
| **M3** Realtime & reconnect replay | Done | Native `ws` at `/ws?matchId=<id>&since=<seq>`, synchronous replay-before-live registration, 50-client WSS test: `0` missed, `9 ms` max spread |
| **M4** Over predictions & leaderboard | Done | Buckets `0-5`, `6-10`, `11+`, locked when over starts, composite PK prevents duplicates, scored `10` exact / `3` adjacent, live leaderboard |
| **M5** Fan chat, rate limit & moderation | Done | Realtime per-match chat, `5 messages / 10s` sliding window, normalized local + LLM moderation (`422` blocked, `503` fail-closed when configured LLM fails) |
| **M6** Grounded AI commentary & Q&A | Done | Non-blocking commentary rejecting digits/number words + intent-only `/ask` backed by SQLite templates; **AI off / AI live** toggle (defaults OFF, 5-min auto-off) preserves free-tier quota |
| **M7** Product quality & accessibility | Done | Responsive mobile-first UI + collapsible mobile nav drawer, loading/empty/error states, keyboard & ARIA basics, `?match=<id>` URL persistence |
| **G1** Multi-instance Redis pub/sub | Done | `hub.ts` `pSubscribe("krikbuzz:*")` + `docker-compose.yml` (`redis`, `app1`, `app2`) with per-socket dedup by `replayedSeq` |
| **G2** AI innings summary (3 highlights) | Done | `summaries` table + headline + 3 SQL-computed highlights when innings ends |
| **Bonus** Web Push for wickets | Done | `POST /api/push/subscribe`, known-host allowlist, VAPID length validation |
| **Bonus** Offline PWA scorecard | Done | `web/public/sw.js` (`krikbuzz-v19`), `manifest.json`, offline cached shell & `/api/matches` |
| **Bonus** Voice input | Done | Shared `useVoiceInput` Web Speech hook (`en-IN`) for **both** Ask the match (auto-submit + `speechSynthesis` reply) and Fan chat (live interim dictation, review before sending) |
| **Extras** Multi-match & 3D UI | Done | Searchable checkbox selector across 15 live matches, multi-match switcher bar, procedural Three.js solar system (Obsidian black moon, Silver crystal-blue + cherry-red ball + emerald Earth/cricket-pitch globe + burnt-orange accents), champagne-gold 3D trophy loading screen |

## Required API & WebSocket contract

The default contract match ID is `demo` (14 additional live T20 matches are also listed in `GET /api/matches`; unknown `:id` values return `404`). Routes accepting `fan` also allow `admin`.

| Route | Auth | Notes |
|---|---|---|
| `GET /api/health` | none | `{ "status": "ok" }` |
| `POST /api/auth/signup` | none | `{ email, password, name }` → `{ token, user }` (creates `fan`) |
| `POST /api/auth/login` | none | `{ email, password }` → `{ token, user }` |
| `GET /api/matches` | none | Lists all 15 live matches (`demo` first) with latest `seq`, `score`, `nextOver` |
| `GET /api/matches/:id/balls?since=<seq>` | none | `{ "balls": [...] }` every ball after `seq` |
| `WS /ws?matchId=<id>&since=<seq>` | none | Replay + live stream; emits `ball` (increasing integer `seq`), `commentary`, `chat`, `summary` |
| `POST /api/matches/:id/predictions` | fan / admin | `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`) |
| `GET /api/matches/:id/leaderboard` | none | Top prediction scores |
| `POST /api/matches/:id/chat` | fan / admin | `{ text }` — rate limit 5/10s; `422` if abusive; `mode: "llm" \| "rules"` |
| `POST /api/matches/:id/ask` | fan / admin | `{ question }` → `{ answer, mode }`; grounded SQL answers & refusals |
| `POST /api/matches/:id/simulate` | admin | Bowls one ball immediately (`409` when `SIMULATOR=off`) |

Additional routes:

| Route | Auth | Notes |
|---|---|---|
| `GET /api/commentary/ai` | none | `{ enabled, available, expiresAt }` — current AI commentary toggle state |
| `POST /api/commentary/ai` | none | `{ enabled: boolean }` — toggles live AI commentary (5-min auto-off when ON) |
| `GET /api/matches/:id/predictions/me` | fan / admin | Current user's predictions (`Cache-Control: no-store`) |
| `GET /api/push/key` | none | Public VAPID key or `null` |
| `POST /api/push/subscribe` | fan / admin | Registers a Web Push subscription (known push hosts only) |

## AI usage log

### Runtime LLM integration
- **Provider / model:** Groq OpenAI-compatible API (`qwen/qwen3.8-27b`, ~160 ms latency on `max_tokens: 40`). Benchmarked against `llama-3.1-8b-instant` (`404`, retired), `openai/gpt-oss-20b` (empty `content` at 40 tokens due to reasoning output), and `allam-2-7b` (false-positive chat block).
- **Tasks delegated to LLM:**
  1. One-line delivery commentary (`commentate()` — rejects digits/number words; toggled off by default with 5-min auto-off to protect the 100 RPD free-tier quota).
  2. Innings summary headline (`summarize()` — only runs with viewers + AI toggle ON; 3 highlights always computed from SQLite).
  3. Chat moderation (`isAllowed()` — runs after local obfuscation/profanity checks; `temperature: 0`, `ALLOW`/`BLOCK`).
  4. Intent classification (`classify()` — `temperature: 0`, maps questions into 8 fixed intents; zero numbers generated by LLM).
- **Fallbacks:** When `LLM_*` vars are blank, Ask and moderation run deterministic local rules (`mode: "rules"`). When `LLM_*` vars are set and fail, Ask and chat moderation fail closed (`503`) while commentary safely falls back to `fallbackLine(ball)`.

### Development assistance
- Built iteratively with AI coding assistance (Antigravity / Gemini) for codebase auditing, security hardening, React/Tailwind/Three.js UI engineering, Playwright visual verification, unit/contract testing, EC2 deployment automation (`scripts/setup-ec2.sh`, `deploy/playbook.yml`), and documentation. All changes were reviewed, built (`tsc` + `vite build`), tested (`npm test`, 9/9 passing), and verified live against EC2 (`npm run load`).

## Walkthrough talking points

- **Reconnecting fan replay:** See sequence diagram in [ARCHITECTURE.md](ARCHITECTURE.md#reconnect--replay-flow) — synchronous SQLite replay + `replayedSeq` registration eliminates missed/duplicate balls even across Redis pub/sub.
- **Preventing hallucinated stats:** Intent-only LLM classification + SQLite template formatting + digit/number-word rejection on commentary/headlines.
- **100,000-fan bottleneck:** See [ARCHITECTURE.md](ARCHITECTURE.md#what-breaks-first-at-100000-fans) — socket/fan-out limits, SQLite writer contention, per-instance rate limiters, and LLM quota limits.

## License

Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE) — personal, educational, and other noncommercial use, modification, and redistribution are permitted with attribution, while commercial use requires prior permission from the author. See [NOTICE](NOTICE) for required attribution.

Required Notice: Copyright (c) 2026 Diya Maji (https://github.com/DiyaMaji22/Krikbuzz)

