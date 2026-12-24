# VibeBridge — QA / Performance / SRE Plan

Owner: QA/Performance/SRE Lead. Scope: test strategy, performance budget,
observability, CI/CD, release and rollback for the production rebuild.
Audited state (24 Dec 2026): 27 Vitest tests in 4 files, `verify:live`
16-check script, no CI, no Dockerfile, no coverage tooling, no lint config,
console-only logging, single-process in-memory queue/rooms.

## 1. Current state (evidence)

| Area | State |
|---|---|
| Unit tests | `tests/riskEngine.test.ts` (10), `tests/matchmaking.test.ts` (6), `tests/contracts.test.ts` (8: events, tokens, uploads, sanitizers) |
| Integration | `tests/socket.integration.test.ts` (3): match/chat/photo/call-signaling/friend/skip, severe-risk generic end, block prevents pairing — real Socket.IO server on ephemeral port, MemoryStore |
| Live smoke | `scripts/verify-live.mjs` — 16 checks against a running server (health, session, presign+upload, billing demo, signup-in-place, socket flows) |
| Scripts | `dev` (tsx watch), `build` (prisma generate + next build), `start` (tsx server.ts), `test`, `typecheck`, `verify:live`, `db:*`. No `lint`, `test:coverage`, `test:e2e`, `load` |
| Bundle | `/` First Load JS ≈126 kB (23.3 kB page) at last build — healthy, no budget enforced |
| Health | `GET /api/health` reports configured modes only; it does **not** probe Postgres/Redis/S3/Stripe, and returns `ok:true` even if dependencies are down |
| Logging | 7 `console.*` calls total (`server.ts`, `src/lib/db.ts`, `src/lib/redis.ts`); no request IDs, no structured logs, no error tracking, socket handler errors largely uncaught |
| Deploy | `docker-compose.yml` provides Postgres/Redis/coturn only — no app image, no healthchecks, hardcoded dev passwords, `coturn:latest`, `network_mode: host`. No CI (`.github/` absent), no migrations folder (`db:push` only) |
| Runtime | `start` runs TypeScript via `tsx` in production; no graceful shutdown (no SIGTERM/SIGINT handler in `server.ts`), no compression config, no security/cache headers in `next.config.ts`, wildcard image `remotePatterns` (`**` http+https) |

## 2. Test strategy

### 2.1 Pyramid and targets

- **Unit (Vitest, node)** — pure logic: riskEngine, matchmaking, tokens,
  uploads, sanitizers, event contract. Target ≥90% line coverage on
  `src/lib/**` (excluding `store.ts` Prisma half, covered by integration).
- **Integration (Vitest + real socket server + test Postgres/Redis)** —
  socket flows, REST routes, PrismaStore against a disposable database
  (testcontainers or CI service containers), Redis KV behaviour.
  Target ≥80% on `src/server/**` and `src/app/api/**`.
- **E2E (Playwright, two browser contexts)** — the money flows a user
  actually touches; fake media devices for WebRTC
  (`--use-fake-device-for-media-stream`). Run on every PR (chromium),
  nightly on webkit/firefox.
- **Load/soak (k6 + socket.io-client harness)** — queue/match/chat at
  100 / 1k / 5k concurrent sockets; 1-hour soak for memory/room leaks.
  Weekly + before any release that touches `socketServer.ts`/`matchmaking.ts`.
- **Contract** — keep `tests/contracts.test.ts`; add zod-style payload
  validation tests so malformed socket payloads are rejected, not crashed on.

### 2.2 Coverage gaps to close (in priority order)

1. **API routes have zero tests** — session, optional-signup (signup/signin/
   demo/duplicate/wrong-password), presign (tier limits, S3 mode), local
   upload (traversal, oversize), friends, billing checkout (demo vs Stripe),
   webhook (signature valid/invalid, subscription deleted → FREE).
2. **PrismaStore untested** — only MemoryStore is exercised; the two
   implementations can silently diverge (e.g. friend-request summaries,
   conversation reuse, block symmetry). Add a shared store contract suite
   run against both implementations.
3. **Socket edge cases** — disconnect mid-call, skip during incoming call,
   duplicate `queue:join`, friend:open history + offline friend message,
   typing/read relays, report flow, restricted-risk media/friend refusal,
   step-up gate on queue join, malformed/oversized payloads, second tab
   same actor.
4. **WebRTC client** — `useWebRTC` state machine (invite/accept/decline/
   ICE-before-remote-description/switch camera/permission denied) has no
   tests; cover with Playwright fake-media E2E + unit tests around a
   mocked `RTCPeerConnection`.
5. **UI components** — no component tests (Header/Sidebar/ChatStage/Modals);
   add Testing Library tests for button states (Request Sent, Friends ✓,
   queue widened note, blurred photo reveal) or cover via E2E only — decide
   once, don't do both thinly.
6. **Risk engine adversarial set** — expand corpus: obfuscations
   (`f0urteen`, unicode homoglyphs, zero-width chars), false positives
   ("14 cats", sports scores, "class of 2014"), non-English disclosures.
   Track precision/recall on a labelled fixture file; severe-severity
   false positives are release-blocking.
7. **Billing/webhook idempotency** — replayed Stripe events, out-of-order
   subscription updates.
8. **Accessibility/responsive** — keyboard-only chat flow, mobile sidebar
   collapse, colour-contrast check on muted text `#94A3B8` on `#131A26`.

### 2.3 Test data and environments

- Factories for actors/profiles/filters; no shared mutable store between
  tests (fresh `MemoryStore` per file already — keep, extend to per-test
  where state leaks).
- CI service containers: Postgres 16 + Redis 7 (match `docker-compose.yml`
  versions); S3 via localstack/minio or mocked presigner; Stripe via
  stripe-mock or recorded webhook fixtures with test signing secret.
- Seed script for staging with synthetic users/friends/history — never
  production data in lower environments.

## 3. Performance budget and bottlenecks

### 3.1 Budgets (enforce in CI)

| Metric | Budget |
|---|---|
| `/` First Load JS | ≤150 kB (now ≈126 kB) |
| LCP (mid Android, 4G) | ≤2.5 s |
| Time to interactive / socket connected | ≤3 s |
| `queue:join` → `match:found` p95 (partner available) | ≤500 ms |
| `chat:send` → partner `chat:message` p95 | ≤250 ms |
| Call invite → ringing p95 | ≤1 s |
| API p95 (session/friends/presign) | ≤300 ms |
| Server RSS at 1k concurrent sockets | ≤512 MB, no growth over 1 h soak |
| Matchmaking tick CPU at 5k queued | ≤50 ms per `tryMatch` sweep |

### 3.2 Known bottlenecks (file-level)

1. **O(n²) matchmaking** — `tryMatch` in `src/server/socketServer.ts:127`
   iterates `orderSeekers(queue)` and `findMatch` scans the whole queue per
   seeker (`src/lib/matchmaking.ts:67`), plus `queue.some(...)` per seeker
   and `queueWaiting` emit to **every** queued user every sweep. Runs on
   every join/skip and every 4 s (`setInterval`, line 164). Fine <500
   queued; at 5k it is 25M compatibility checks per sweep. Fix: bucket queue
   by (gender, country) / age band, only re-scan seekers whose widen stage
   changed, throttle `queueWaiting` to changed positions, guard against
   overlapping `tryMatch` runs (currently re-entrant — two joins can race
   the same pair; removal happens before awaits, which saves correctness,
   but sweeps still duplicate work).
2. **Per-message DB round-trips** — `chat:send` awaits `store.addMessage`;
   Prisma `addMessage` (`src/lib/store.ts:384`) does `getActor` (2 queries:
   user then session) + message create + conversation update = up to 4
   queries per message, serially, before either client sees it. Same
   pattern in `setTier`/`setRisk`/`updateProfile` (getActor first) and
   `listFriends`/`listFriendRequests` (N+1 `getActor` per row, lines
   349/371). Fix: cache actor kind/profile in socket state (already held),
   pass it into store methods, batch friend lookups with `findMany`,
   consider write-behind for ephemeral messages (persist async, emit first)
   with durability trade-off documented.
3. **`getActor` double query** — `src/lib/store.ts:246` tries User then
   AnonymousSession sequentially on every call; anon-heavy traffic pays 2
   round-trips everywhere (socket auth, queue join, friend flows). Fix:
   prefix-aware lookup (`anon_`/`user_` ids already encode kind — but
   upgraded guests keep `anon_` ids as users, so encode kind in token and
   trust it, or add a unified Actor table in the rebuild).
4. **Single-process state** — queue, rooms, `socketsByActor` are in-memory
   maps in `socketServer.ts`; Redis only mirrors presence/risk. No
   horizontal scaling, deploy = everyone disconnects. Fix for production:
   Socket.IO Redis adapter + sticky sessions as step 1; externalised
   matchmaking service only if queue >10k.
5. **No payload limits / rate limits** — Socket.IO default
   `maxHttpBufferSize` (1 MB) not tightened; typing events unthrottled
   (client throttles, server trusts); no per-IP connection or API rate
   limit. Abuse = CPU/bandwidth, not just moderation. Fix: 64 KB buffer,
   server-side token buckets per actor/IP for chat/typing/queue-join,
   connection cap per IP.
6. **Production runs through `tsx`** — `start` script transpiles TS at
   boot; slower cold start, larger attack surface, no compiled artifact to
   promote between environments. Fix: compile `server.ts`+`src/server` to
   `dist/` (tsc/esbuild) in `build`, `start` runs plain `node`.
7. **Next config** — no `compress` (default on, but custom server should
   verify), no cache/security headers, wildcard image hosts enable
   open-proxy image optimisation abuse. Fix: explicit headers
   (CSP, HSTS, X-Content-Type-Options), restrict `remotePatterns` to the
   S3/R2 domain, `poweredByHeader: false`.
8. **Bundle** — socket.io-client in the main page chunk; modals/friends
   drawer eagerly imported in `src/app/page.tsx`. Fix: `next/dynamic` for
   modals, keep budget check (`@next/bundle-analyzer` or size-limit) in CI.
9. **Presence fan-out** — connect/disconnect loops all friends and emits
   per friend; fine at small friend counts, add pagination/cap before
   social graph grows.

## 4. Observability plan

### 4.1 Logging

- Structured JSON logs (pino) with `ts, level, service, env, requestId,
  actorId (hashed), roomId, event, durationMs`. **Never log** message text,
  image URLs with signatures, tokens, emails, or risk scores/reasons —
  moderation detail stays in `ModerationEvent` rows with restricted access.
- Log socket lifecycle at info (connect/disconnect/match/skip/call
  outcomes), handler errors at error with stack + event name; wrap every
  socket handler in a try/catch + timing wrapper (today an async handler
  rejection is an unhandled rejection).
- Request logging for API routes with status + latency; redact
  Authorization/cookie headers.

### 4.2 Metrics (Prometheus `/metrics`, internal only)

- RED per API route and per socket event (rate, errors, duration p50/p95/p99).
- Business: queue depth, time-to-match histogram, matches/min, skip rate,
  call invite→accept rate, messages/min, photo uploads, friend conversion,
  Pro conversion.
- Safety (aggregate only, no per-user exposure): risk assessments by
  severity bucket, restricted/blocked counts, reports/min.
- Saturation: event-loop lag, RSS/heap, socket count, DB pool wait,
  Redis latency, TURN relay bandwidth (coturn exporter/logs).
- Alert on: error rate >2% 5 min, p95 chat latency >500 ms, queue depth
  growth with zero matches (matchmaking stall), event-loop lag >200 ms,
  health/readiness failures, Stripe webhook failures, disk/TURN saturation.

### 4.3 Health and readiness

- Split endpoints: `/api/health/live` (process up, no deps — liveness) and
  `/api/health/ready` (Postgres `SELECT 1`, Redis `PING`, config sanity:
  SESSION_SECRET set and not default, demo billing off in prod, TURN
  configured if video advertised — readiness, 503 when failing).
- Current `/api/health` becomes the ready variant; stop returning
  `ok:true` unconditionally and stop advertising internal modes publicly
  (move mode detail behind auth or drop it).
- Error tracking (Sentry or equivalent) for client + server with release
  tagging; uptime check on `/` + socket handshake from outside.

### 4.4 Tracing

- OpenTelemetry on API routes + store calls; trace ID propagated into
  socket handler logs. Sample 5% baseline, 100% on errors.

## 5. CI/CD

### 5.1 Pipeline (GitHub Actions or equivalent)

1. **PR gate (≤10 min):** install (cache), lint (add ESLint flat config +
   `next lint` replacement), `typecheck`, unit+integration tests with
   coverage thresholds, `next build`, bundle-size budget, Playwright E2E
   (chromium, fake media), `prisma validate` + migration drift check,
   dependency audit (`npm audit --audit-level=high`) + secret scan.
2. **Main:** build immutable Docker image (multi-stage: deps → build →
   slim runtime, non-root user, compiled server, `HEALTHCHECK`), push with
   git-SHA tag, run `verify:live` against the image in CI, deploy to
   staging, smoke + E2E, manual approval → production.
3. **Migrations:** replace `db:push` with `prisma migrate deploy` in the
   release step; migrations reviewed like code, backward-compatible
   (expand → migrate → contract) so rollback never needs a down-migration.
4. **Config:** env validated at boot (fail fast listing missing/invalid
   vars); secrets from the platform secret store, never `.env` in image;
   `ALLOW_DEMO_BILLING` and default `SESSION_SECRET` hard-fail in prod.
5. **Supply chain:** lockfile committed (present), Dependabot/Renovate,
   pinned base images (no `:latest`, incl. coturn), SBOM on release.

### 5.2 Deployment topology

- App: container behind TLS-terminating LB; sticky sessions while queue/
  rooms are in-process; Redis adapter before >1 replica.
- Postgres: managed, PITR backups, connection pooling (PgBouncer/Prisma
  pool sizing), read replica only when metrics demand it.
- Redis: managed with persistence for risk/presence; eviction policy
  `noeviction` for risk keys or separate DBs.
- coturn: dedicated host/VM (host networking), TLS certs, ephemeral
  TURN credentials (time-limited, per-session) instead of static
  username/password; monitor relay bandwidth — video cost driver.
- S3/R2: private bucket + signed GET or CDN with signed URLs; lifecycle
  rule expiring ephemeral-match photos; AV/CSAM scanning hook on upload
  (safety/legal requirement, coordinate with Security lead).

## 6. Release checklist

- [ ] PR gate green: lint, typecheck, tests+coverage, build, bundle budget, E2E
- [ ] Migrations reviewed, backward-compatible, tested on staging snapshot
- [ ] Env diff reviewed; no demo billing / default secrets in prod config
- [ ] `verify:live` passes against staging image; manual two-browser check:
      match, chat, photo, video (real camera), friend, skip, block, Pro
- [ ] Load smoke if socket/matchmaking changed (1k sockets, budgets in §3.1)
- [ ] Dashboards/alerts updated for any new event/route; runbook entry added
- [ ] Changelog + version tag; image tagged with git SHA
- [ ] Rollback target identified (previous image + migration compatibility)
- [ ] Deploy in low-traffic window; watch error rate, time-to-match, chat
      p95, queue depth for 30 min; announce completion

## 7. Rollback

- **App:** redeploy previous image tag (immutable artifacts make this a
  config change, <5 min). In-process rooms/queue mean active chats drop on
  any deploy/rollback — client must auto-reconnect and re-queue gracefully;
  verify that behaviour in E2E before first prod release.
- **Database:** no down-migrations in anger; expand/contract keeps old code
  compatible with new schema. Restore-from-backup (PITR) is last resort
  with a named decision-maker and data-loss window stated.
- **Feature flags:** kill switches for video calls, photo upload, Pro
  checkout, and new matchmaking — flip flag before rolling back code.
- **Triggers:** error rate >5% for 5 min, matchmaking stall, chat p95
  >1 s sustained, any safety-system malfunction (risk engine errors must
  fail closed for media/friend escalation, never fail open silently).
- **Post-incident:** timeline, root cause, action items into the backlog;
  blameless review within 48 h.

## 8. Top fixes to implement now (summary for CEO)

See report-back list; ordered by risk-reduction per effort. Items 1–4 are
release-blocking for a public production launch; 5–8 are required before
scale marketing.
