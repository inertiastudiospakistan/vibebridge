# VibeBridge — Production Architecture

Software Architect audit of the current codebase (`server.ts`,
`src/server/socketServer.ts`, `src/lib/store.ts`, `src/lib/db.ts`,
`src/lib/redis.ts`, `prisma/schema.prisma`, `src/app/api/**`) and the target
production architecture. Companion to the requirements/design docs in this
folder. Status: current build is a correct, tested single-instance MVP;
this document is the path from MVP to production without a rewrite.

## 1. Current architecture (as built)

One Node process serves everything: Next.js (UI + REST route handlers) and
Socket.IO share one HTTP server (`server.ts`, 26 lines). Matching queue,
rooms, socket registry and per-socket state are in-process `Map`/`Array`
structures in `src/server/socketServer.ts` (448 lines). Persistence goes
through a `Store` interface (`src/lib/store.ts`) with two implementations:
`MemoryStore` (zero-config dev) and `PrismaStore` (PostgreSQL). Redis
(`src/lib/redis.ts`) mirrors risk scores and queue presence behind a small
KV interface with an in-memory fallback. Photos go to S3/R2 via presigned
PUT, or `public/uploads` locally. Video is browser WebRTC P2P; the server
only relays signaling. Stripe Checkout + webhook drive the Pro entitlement,
with a demo toggle when keys are absent.

Strengths to keep: single event-name contract (`src/lib/events.ts`) shared
by client and server; risk scoring fully server-side and never serialized
to clients; guest→account upgrade preserves `actorId`; sanitizers clamp
ages to 18+ at every entry point; the whole thing boots with zero env vars
for local testing.

## 2. Target production architecture

Phase 1 (launch): one hardened instance behind a TLS reverse proxy.
Phase 2 (growth): N stateless-ish app instances + Redis adapter + shared
queue/presence. Phase 3 (scale): split matcher and moderation workers out;
app instances only terminate sockets and HTTP.

```
                         ┌────────────────────────────┐
   Browser (Next.js UI)  │  CDN (static assets,       │
   ── HTTPS / WSS ─────► │  uploaded photos via S3)   │
                         └─────────────┬──────────────┘
                                       │
                         ┌─────────────▼──────────────┐
                         │ Load balancer (TLS, sticky │
                         │ sessions for Socket.IO)    │
                         └──────┬──────────────┬──────┘
                                │              │
                    ┌───────────▼───┐   ┌──────▼────────┐
                    │ App instance  │   │ App instance  │  Next.js +
                    │ (server.ts)   │   │ (server.ts)   │  Socket.IO
                    └──────┬────────┘   └──────┬────────┘
                           │  Redis adapter    │
                    ┌──────▼───────────────────▼──────┐
                    │ Redis: pub/sub adapter, queue,  │
                    │ presence, rate limits, risk     │
                    └──┬───────────────┬──────────────┘
                       │               │
              ┌────────▼───────┐  ┌────▼─────────────────┐
              │ Matcher worker │  │ Moderation worker    │
              │ (queue → rooms)│  │ (risk, reports queue)│
              └────────┬───────┘  └────┬─────────────────┘
                       │               │
                    ┌──▼───────────────▼──┐     ┌────────────────┐
                    │ PostgreSQL (Prisma) │     │ S3 / R2 + CDN  │
                    │ + PgBouncer         │     │ (photos)       │
                    └─────────────────────┘     └────────────────┘
   Browser ◄── WebRTC P2P media ──► Browser     ┌────────────────┐
   Browser ◄── TURN relay (coturn cluster) ───► │ Stripe webhooks│
                                                └────────────────┘
```

Component responsibilities:

- **App instance** — HTTP/API, socket termination, chat relay, call
  signaling relay, presign, auth. No authoritative in-process state in
  Phase 2+ (queue/rooms/presence move to Redis).
- **Matcher worker** — sole owner of queue→room transitions; eliminates
  match races by construction (single consumer, or partitioned by region
  with one consumer per partition).
- **Moderation worker** — consumes report/risk events, applies score
  changes, writes `ModerationEvent`, drives step-up/block decisions.
- **Redis** — Socket.IO adapter pub/sub, waiting queue (sorted sets),
  presence (hash with heartbeat TTL), rate-limit counters, risk cache.
- **PostgreSQL** — system of record: actors, friendships, conversations,
  messages (friend threads), moderation, subscriptions.
- **S3/R2 + CDN** — photos; presigned PUT, CDN GET, lifecycle expiry for
  ephemeral-match photos.
- **coturn cluster** — TURN relay with short-lived REST credentials.
- **Stripe** — Checkout + webhooks; webhook handler idempotent by event id.

## 3. Architecture Decision Records

### ADR-1: Custom server (Next.js + Socket.IO on one HTTP server)
Decision: keep. Socket.IO needs a long-lived HTTP server; Next route
handlers cannot host it. One process keeps deployment trivial and latency
low. Consequences: cannot deploy to serverless/edge; `tsx` currently runs
TypeScript in production (`package.json` start script) — compile to JS
(`tsc`/`esbuild`) for prod, keep `tsx watch` for dev only. Next standalone
output + custom server must be packaged together in the Docker image.

### ADR-2: Store abstraction with Memory/Prisma implementations
Decision: keep the interface, harden the contract. It bought zero-config
dev and fast integration tests. Risks today: the two implementations can
drift semantically (e.g. Memory `listMessages` order, Prisma race
conditions below), and production silently falling back to MemoryStore
loses all data on restart. Rule: **in production, missing `DATABASE_URL`
is a boot failure, not a fallback** (same for Redis, S3, Stripe demo mode,
and `SESSION_SECRET`). Fallbacks are a dev feature, gated by
`NODE_ENV !== "production"` explicitly, not by env absence.

### ADR-3: Single-process matching now, Redis adapter path later
Decision: matching state lives in-process for Phase 1; the migration path
is (a) `@socket.io/redis-adapter` + sticky sessions so emits reach any
instance, (b) move queue/presence/room registry to Redis, (c) extract the
matcher into one worker. Do not add a second app instance before (a)+(b):
today two instances would each run their own queue — users on different
instances could never match, and `emitToActor` would silently miss.

### ADR-4: HMAC token auth (cookie + Bearer), guest-first
Decision: keep the shape (signed token, `sub` = actorId, HttpOnly cookie),
fix the lifecycle. Today: 30-day token, no revocation, `kind`/`email`
claims go stale after upgrade, token also in `localStorage` (XSS-readable),
and socket auth silently mints a new anonymous actor on an invalid token
(masking bugs and splitting identity). Target: short-lived access token
(1h) + rotating refresh in HttpOnly cookie only; token version claim
checked against actor row for revocation (block/logout/password change);
socket handshake rejects invalid tokens instead of minting identity —
anonymous issuance happens only via `GET /api/session`.

### ADR-5: Polymorphic actorId (guest and user share one id space)
Decision: keep — it makes guest→friend→account upgrade seamless. Cost:
`actorId` columns have no FK integrity, and the schema carries parallel
nullable FK columns (`fromUserId`/`fromSessionId`, etc.) that are only
half-populated (`Friendship.userAId/userBId` and `Block.blockerUserId/
blockedUserId` are never written by `PrismaStore`). Target: introduce a
single `Actor` table that `User` and `AnonymousSession` extend (1:1), so
every `actorId` is a real FK; delete the parallel columns.

### ADR-6: P2P WebRTC + coturn, no SFU
Decision: keep for 1:1. Media never touches app servers; TURN bandwidth
is the only media cost. Static `TURN_USERNAME/TURN_CREDENTIAL` must become
short-lived coturn REST credentials minted per session (today anyone can
extract them from `/api/ice` — unauthenticated — and abuse the relay).

## 4. Scaling limits and the exact path past them

Current single-process ceilings (order-of-magnitude, one 2-vCPU instance):

- **Concurrent sockets:** ~5–10k (Node + Socket.IO, mostly idle). Memory
  per socket + per-socket state maps are the limit, not CPU.
- **Matching:** `tryMatch()` is O(queue²) per run (`orderSeekers` +
  `findMatch` scan per seeker), runs on every join/skip and every 4s, and
  then broadcasts `queue:waiting` to every waiter — O(n) emits per run.
  Fine to ~1k waiting; at 10k waiting it becomes the hot loop. Path:
  bucket queue by (gender, country) in Redis sorted sets, match within
  buckets, widen by merging buckets; notify position only on change,
  throttled.
- **Chat throughput:** every message does risk scoring + a DB insert +
  (on flags) risk write + moderation insert, all awaited before relay.
  Path: relay first, persist async via queue for stranger chat; keep
  synchronous persist only for friend threads. Add `clientMsgId`
  idempotency so retries don't duplicate.
- **DB connections:** Prisma default pool per instance; N instances × pool
  exhausts Postgres. Path: PgBouncer (transaction mode) before instance #2.
- **Hot rows / N+1:** `PrismaStore.getActor` = up to 2 queries (User then
  Session) and is called inside `addMessage`, `logModeration`,
  `requestSummary` (per request row), `listFriends` (per friend).
  Path: Actor table (ADR-5) + `include`/joins + a small actor cache in
  Redis with TTL.
- **Presence/friends fan-out:** connect/disconnect notifies all friends;
  fine at current friend counts, needs presence service + batched
  subscription at scale.

Migration sequence (each step independently shippable):
1. Fail-fast env validation + graceful shutdown + health/readiness split.
2. Redis adapter + sticky sessions; move presence to Redis hashes w/ TTL.
3. Queue + room registry to Redis; matcher becomes a worker (single
   consumer). App instances become interchangeable.
4. PgBouncer; Actor table migration; unique constraints (below).
5. Async persistence/moderation queues; S3 lifecycle + CDN; coturn REST creds.
6. Region partitioning of matcher only if queue latency demands it.

## 5. Data model review (`prisma/schema.prisma`)

Good: enums mirror TS types; unique `Friendship(actorAId, actorBId)` and
`Block(blockerId, blockedId)`; indexes on message timeline, moderation,
friend requests.

Fixes needed:

1. **Missing unique constraint:** `Conversation(kind, actorAId, actorBId)`
   is only indexed — concurrent `getOrCreateConversation` creates duplicate
   conversations and splits history. Add `@@unique` + upsert. Same race in
   `createFriendRequest` (check-then-create, no unique pending pair).
2. **No transactions:** `respondFriendRequest` (status update + friendship
   insert) and guest upgrade are multi-write without `$transaction`.
3. **Retention/privacy:** ephemeral stranger messages and photos are
   persisted forever. Define retention: stranger conversation messages
   purged after N days (keep moderation metadata), S3 lifecycle expiry,
   anonymous sessions expired by `lastSeenAt` (add index + cleanup job).
4. **Dead columns:** `Friendship.userAId/userBId`, `Block.*UserId`,
   `AnonymousSession.userId` never written — remove or populate (ADR-5).
5. **Missing indexes:** `AnonymousSession(lastSeenAt)`,
   `User(stripeCustomerId)`, `Message(senderActorId)`,
   `FriendRequest(fromActorId, status)`.
6. **Risk score duplication:** DB column + Redis key, but Redis is
   write-only (never read) — either read-through cache with DB as truth,
   or drop the Redis copy until the moderation worker owns it.
7. **Migrations:** no committed migrations; `db push` is not a production
   workflow. Commit `prisma migrate` history from day one of prod.
8. **Subscription linkage:** `customer.subscription.updated/deleted`
   webhook reads `actorId` from metadata that Checkout never sets on the
   subscription object — entitlement changes after purchase will not
   apply. Set `subscription_data.metadata.actorId` at checkout and store
   `stripeCustomerId` on the user for lookup fallback.

## 6. API / socket contract review

REST (`src/app/api/**`): consistent `{ error }` shape and status codes;
auth via cookie or Bearer. Gaps: no rate limiting on any route (signup,
presign, session issuance are abuse surfaces); no request validation
library (hand-rolled checks); `/api/health` is shallow (doesn't touch DB/
Redis) and leaks deployment mode — split `/healthz` (liveness) from
`/readyz` (dependency checks), drop mode details in prod; `/api/ice`
unauthenticated with static TURN credentials (ADR-6); local upload buffers
the whole file in memory and trusts `Content-Type` — check magic bytes,
stream to disk, and disable the route entirely when S3 is configured;
presign doesn't bind the returned `imageUrl` to the uploader, and
`chat:send` accepts any http(s) image URL (tracking/SSRF-ish hotlinking)
— restrict to own bucket/CDN prefix. Webhook: no event-id deduplication,
no idempotency key on checkout session creation.

Socket (`src/server/socketServer.ts`): event names are a clean shared
contract; room membership is checked before relay. Gaps: payloads are
type-asserted, not validated (add zod schemas per event + max payload
size); async handlers have no try/catch wrapper — a store rejection is an
unhandled rejection and the client hangs with no error event (add a
handler wrapper + ack-based error contract); no per-socket rate limits
(chat/typing/queue-join/skip beyond risk scoring); `relayCall` spreads
client payload into the relay (field spoofing — whitelist `sdp`/
`candidate`); report/block emit duplicate `match:ended`; no server-side
call state machine (invite/accept/end can arrive in any order, from
either party, repeatedly); multi-tab semantics are broken — one tab
disconnecting ends the room and broadcasts `presence: offline` even if
another tab is connected (presence must be refcounted per actor, room
teardown only when the actor's last socket leaves or explicitly skips);
`friend:open` pulls an online friend into a room without their action —
acceptable UX choice, but must not yank them out of a stranger match
(today it only joins if they have no room; keep and document that).

Auth/session specifics are in ADR-4. Password hashing uses
`crypto.scryptSync` — synchronous, blocks the event loop ~50–100ms per
login/signup; switch to async `crypto.scrypt` (or argon2) before launch,
it is a trivial DoS lever today.

## 7. Failure modes

| Failure | Today | Target |
|---|---|---|
| Process restart | Queue/rooms/presence lost; memory mode loses all data; clients reconnect to fresh state, matches silently dead | Redis-backed queue/presence; clients re-join queue automatically; `match:ended` on stale room |
| Postgres down | Store calls reject inside socket handlers → unhandled rejections, hung clients | Handler wrapper + error acks; readiness probe fails; chat relay degrades to ephemeral-only with banner |
| Redis down | `enableOfflineQueue:false` + maxRetries 2 → kv writes fail, mostly swallowed (`.catch`) — risk/queue mirror silently stale | Redis is load-bearing in Phase 2: fail readiness, shed load, alert |
| Stripe webhook replay/duplicate | Re-applies tier changes; no dedupe | Store processed event ids, idempotent handlers |
| TURN down / no TURN | Calls fail for symmetric-NAT users; only generic error | coturn cluster + health checks; surface "call couldn't connect" distinctly |
| Abusive client | No rate limits; scryptSync blocking; queue/chat spam only risk-scored | Per-IP + per-actor rate limits (Redis), async hashing, payload caps |
| Deploy | No graceful shutdown — sockets dropped mid-chat | SIGTERM drain: stop queue joins, notify, close after grace |
| Bad env in prod | Silent fallbacks (memory store, demo billing, default session secret) | Fail-fast boot validation (ADR-2) |
| Clock/token issues | 30-day token, no revocation | Short access + refresh rotation + token version (ADR-4) |

## 8. Observability & ops (currently absent)

Structured JSON logs with request/socket correlation ids (replace
`console.log`), metrics (queue depth, match latency, sockets per instance,
risk actions, call success rate), error tracking, and dashboards/alerts on
match latency + webhook failures. None of this exists today; it is a
launch blocker for operating, not for building.

## 9. Top 8 fixes to implement now (prioritized)

1. **Fail-fast production config** — boot validation; no memory/demo/
   default-secret fallbacks when `NODE_ENV=production`.
   `server.ts`, `src/lib/db.ts`, `src/lib/redis.ts`, `src/lib/tokens.ts`,
   `src/app/api/billing/checkout/route.ts`.
2. **Socket handler safety net** — validation (zod) + try/catch wrapper +
   error acks + per-socket rate limits; whitelist signaling payloads.
   `src/server/socketServer.ts`, `src/lib/events.ts`.
3. **Data integrity** — `@@unique` on Conversation + pending FriendRequest,
   `$transaction` for respond/upgrade, committed migrations.
   `prisma/schema.prisma`, `src/lib/store.ts`.
4. **Auth lifecycle** — async scrypt, short access token + refresh
   rotation + revocation, reject invalid socket tokens, drop localStorage
   token. `src/lib/tokens.ts`, `src/lib/auth.ts`, `src/server/socketServer.ts`.
5. **Stripe correctness** — `subscription_data.metadata`, webhook event
   dedupe, checkout idempotency key. `src/app/api/billing/**`.
6. **Presence/multi-tab correctness** — refcount sockets per actor; room
   teardown and offline presence only on last socket.
   `src/server/socketServer.ts`.
7. **Upload/ICE hardening** — magic-byte check, own-CDN-only image URLs,
   authenticated short-lived TURN credentials, disable local upload route
   in S3 mode. `src/app/api/uploads/**`, `src/app/api/ice/route.ts`,
   `src/lib/turnConfig.ts`, `src/lib/uploads.ts`.
8. **Ops baseline** — graceful shutdown, `/healthz` + `/readyz`,
   structured logging, compiled JS in prod (drop `tsx`).
   `server.ts`, `src/app/api/health/route.ts`, `package.json`.

After these: Redis adapter + shared queue/presence + matcher worker
(Section 4 sequence) is the scale path; nothing in the current design
blocks it.
