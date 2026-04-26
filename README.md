# Sentinel — Service Health Monitor

A real-time dashboard that pings your API endpoints every 60 seconds, visualises
status and latency with UptimeRobot-style charts, logs every check to MongoDB,
and fires Discord alerts the moment something goes down.

---

## Screenshots

Dashboard shows live status cards, each with:
- Colour-coded status badge (UP / DOWN / DEGRADED)
- Latency, HTTP code, 24h uptime %, 7d uptime %
- Response-time bar chart (last 60 checks, bars coloured by status)
- Check-history timeline strip (last 90 checks, hover for details)

---

## Architecture

```
┌──────────────────────────────────────────────────────────────┐
│                         Browser                              │
│  React + Vite (port 5173)  —  auto-refresh every 15s        │
│                                                              │
│  ┌─────────────┐  ┌──────────────────────────┐  ┌────────┐  │
│  │ SummaryBar  │  │ EndpointCard             │  │  Add   │  │
│  │ totals +    │  │  stats grid              │  │ Modal  │  │
│  │ last update │  │  MonitorChart            │  └────────┘  │
│  └─────────────┘  │  ├─ response-time bars   │              │
│                   │  └─ uptime timeline strip │              │
│                   └──────────────────────────┘              │
└──────────────────────────┬───────────────────────────────────┘
                           │  GET /api/endpoints  (15s)
                           │  GET /api/logs/:id   (15s)
                           ▼
┌──────────────────────────────────────────────────────────────┐
│               Express Server  (port 3001)                    │
│                                                              │
│  REST Routes                   Polling Engine                │
│  ┌──────────────────────┐      ┌──────────────────────────┐  │
│  │ GET  /api/endpoints  │      │ node-cron  (60s tick)    │  │
│  │ POST /api/endpoints  │      │ Promise.allSettled()     │  │
│  │ DEL  /api/endpoints/ │      │ — all endpoints pinged   │  │
│  │      :id             │      │   concurrently           │  │
│  │ GET  /api/logs/:id   │      │ Circuit breaker          │  │
│  │ GET  /api/logs/:id/  │      │ — 3 failures → DEGRADED  │  │
│  │      uptime          │      │ Writes every ping        │  │
│  │ GET  /health         │      └────────────┬─────────────┘  │
│  └──────────────────────┘                   │                │
│                                             │                │
│                              ┌──────────────▼─────────────┐  │
│                              │  Discord Webhook alerter   │  │
│                              │  DOWN alert  + recovery    │  │
│                              │  deduped — one per incident│  │
│                              └────────────────────────────┘  │
└──────────────────────────────────────┬───────────────────────┘
                                       │
                                       ▼
                           ┌───────────────────────┐
                           │   MongoDB Atlas        │
                           │  ┌─────────────────┐  │
                           │  │   endpoints      │  │
                           │  │   check_logs     │  │
                           │  │  (TTL: 30 days)  │  │
                           │  └─────────────────┘  │
                           └───────────────────────┘
```

---

## Tech choices

### Why Node.js over Python?

Node's non-blocking event loop is a natural fit for concurrent I/O. When Sentinel
pings 100 endpoints simultaneously via `Promise.allSettled()`, all 100 HTTP
requests are in-flight at once — the single thread never blocks waiting for a
response. A synchronous Python approach would require threads or `asyncio`; Node
gives you that concurrency model out of the box with no extra plumbing.

### Why MongoDB over SQL (Postgres/MySQL)?

| Factor | MongoDB | SQL |
|---|---|---|
| Schema flexibility | Endpoint configs can grow (tags, auth headers, thresholds) without migrations | Schema changes require ALTER TABLE |
| Write pattern | Time-series appends — no JOINs needed | JOINs are the main value-add; irrelevant here |
| Atlas free tier | 512 MB, generous for check-log storage | Comparable free tiers exist |
| Trade-off | No referential integrity | Foreign keys enforce consistency |

The main trade-off accepted: if an endpoint is deleted and a race condition
leaves orphaned `CheckLog` documents, MongoDB won't complain. The DELETE route
manually removes child logs to compensate.

---

## Scaling to 5 000+ endpoints

The current `node-cron` approach runs everything in one process. At scale, swap it
for a **message queue** (BullMQ backed by Redis, or AWS SQS):

```
┌─────────────────────────────────────────────────────┐
│  Scheduler process                                  │
│  On startup: for each endpoint, enqueue a           │
│  "ping" job with delay = next check time            │
└──────────────────┬──────────────────────────────────┘
                   │  SQS / BullMQ
                   ▼
┌─────────────────────────────────────────────────────┐
│  Worker pool (auto-scaled Lambda / k8s pods)        │
│  1. Consume job → ping endpoint                     │
│  2. Write result to DB                              │
│  3. Re-enqueue next job for same endpoint           │
│     (self-scheduling — no central clock)            │
└─────────────────────────────────────────────────────┘
```

Benefits:
- Workers scale **horizontally** — add pods to handle more endpoints
- A slow endpoint blocks only one worker slot, not the whole tick
- Dead-letter queue captures broken endpoints for ops inspection
- BullMQ example: `queue.add('ping', { endpointId }, { delay: intervalMs })`

---

## Project structure

```
sentinel/
├── client/                     # React + Vite frontend
│   ├── index.html
│   ├── vite.config.js          # proxies /api → localhost:3001
│   └── src/
│       ├── main.jsx
│       ├── App.jsx             # root — 15s polling loop
│       ├── index.css
│       └── components/
│           ├── SummaryBar.jsx  # header totals
│           ├── EndpointCard.jsx
│           ├── MonitorChart.jsx # response-time bars + timeline strip
│           ├── AddEndpointModal.jsx
│           └── Twemoji.jsx     # renders emoji as Twitter SVGs
│
├── server/                     # Node.js + Express backend
│   ├── index.js                # app entry point
│   ├── db.js                   # MongoDB Atlas connection
│   ├── poller.js               # cron engine + circuit breaker
│   ├── discord.js              # webhook alerting
│   ├── models/
│   │   ├── Endpoint.js
│   │   └── CheckLog.js         # 30-day TTL index
│   └── routes/
│       ├── endpoints.js
│       └── logs.js
│
├── .env.example
└── README.md
```

---

## Setup

### Prerequisites
- Node.js 18+
- A [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) free-tier cluster
- (Optional) A Discord webhook URL

### 1. Install dependencies

```bash
cd server && npm install
cd ../client && npm install
```

### 2. Configure environment

```bash
cp .env.example server/.env
```

Edit `server/.env`:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>.mongodb.net/sentinel?retryWrites=true&w=majority
DISCORD_WEBHOOK_URL=https://discord.com/api/webhooks/<id>/<token>
PORT=3001
POLL_INTERVAL_SECONDS=60
```

> **Windows / home-router DNS note:** Some routers block Node.js SRV record
> lookups required by the `mongodb+srv://` scheme. `db.js` already works around
> this by calling `dns.setServers(['8.8.8.8', '1.1.1.1'])` before connecting.
> No action needed — just be aware if you see `querySrv ECONNREFUSED`.

### 3. MongoDB Atlas — allow network access

In the Atlas dashboard go to **Security → Network Access → Add IP Address**.
For development, "Allow Access from Anywhere" (`0.0.0.0/0`) is the fastest option.

### 4. Run in development

**Terminal 1 — backend:**
```bash
cd server
npm run dev        # nodemon, restarts on file changes
# → http://localhost:3001
```

**Terminal 2 — frontend:**
```bash
cd client
npm run dev
# → http://localhost:5173
```

### 5. Production build

```bash
cd client && npm run build   # outputs to client/dist/
# Serve dist/ with nginx or any static host
# Set VITE_API_URL or update vite.config.js proxy target for prod server
```

---

## Environment variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `MONGODB_URI` | Yes | — | MongoDB Atlas connection string |
| `DISCORD_WEBHOOK_URL` | No | — | Discord webhook for down/recovery alerts |
| `PORT` | No | `3001` | Express server port |
| `POLL_INTERVAL_SECONDS` | No | `60` | How often to ping endpoints (seconds) |

---

## API reference

| Method | Path | Body / Params | Description |
|---|---|---|---|
| `GET` | `/api/endpoints` | — | All endpoints with live status + latency |
| `POST` | `/api/endpoints` | `{ name, url }` | Add a new monitored endpoint |
| `DELETE` | `/api/endpoints/:id` | — | Remove endpoint and all its logs |
| `GET` | `/api/logs/:id` | — | Last 200 check logs (newest first) |
| `GET` | `/api/logs/:id/uptime` | — | 7-day uptime percentage |
| `GET` | `/health` | — | Server liveness check |

---

## Key design decisions

| Decision | Choice | Reason |
|---|---|---|
| Concurrent polling | `Promise.allSettled()` | One slow/failing endpoint never blocks others |
| Circuit breaker | 3 failures → DEGRADED | Avoids false-positive DOWN on transient errors |
| DB writes | Every ping | Keeps charts current; Atlas free tier handles ~11k writes/day for 8 endpoints |
| Alert dedup | In-memory `alertState` Map | One Discord message per incident, not one per failed ping |
| Emoji rendering | Twemoji SVGs via CDN | Consistent across Windows / Mac / Linux |
| DNS | Override to `8.8.8.8` | Home routers often block SRV lookups that `mongodb+srv://` requires |
| Chart refresh | 15s frontend poll | Charts update within ~75s of a new ping completing |
