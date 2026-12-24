# VibeBridge — Security Audit & Threat Model

**Role:** Security Engineer, reporting to CEO · **Scope:** `~/workspace/vibebridge` as built 24 Dec 2026
(auth/tokens, API routes, uploads, Socket.IO server, risk engine, billing webhook, headers/CORS,
rate limiting, secrets, privacy/minors safety) · **Method:** full code read with file:line evidence.
No code was changed for this audit.

**Overall verdict:** The skeleton has genuinely good bones — room-membership authorization on every
socket event, recipient checks on friend responses, timing-safe token/password comparison, generic
"Chat ended" wording that never leaks risk scores, and Stripe signature verification. But it is
**not production-safe for an 18+ stranger-chat product with photo sharing and video** until the
Critical/High items below are fixed. The three existential risks are: (1) a forgeable session
secret fallback, (2) no rate limiting or ban-evasion resistance anywhere, and (3) minors-safety
that is reactive text matching only, with no age assurance, no image/video moderation, and no
CSAM detection/reporting pipeline.

---

## 1. Threat model

### Assets
| Asset | Why it matters |
|---|---|
| User accounts, emails, password hashes | Credential stuffing, identity takeover |
| Session tokens (30-day, bearer) | Full account/actor impersonation |
| Chat messages (incl. "ephemeral" stranger chats, persisted) | Privacy breach, blackmail, legal discovery |
| Shared photos (public URLs, EXIF intact) | Doxxing (GPS), NCII, CSAM liability |
| Live video streams + peer IP addresses | Recording, IP-based doxxing/stalking |
| Age/gender/city/online-presence profile data | Targeting of vulnerable users |
| Risk scores & moderation events | Evasion if leaked; defamation/privacy if breached |
| Stripe entitlements & webhook trust | Free Pro, revenue loss |
| TURN relay bandwidth, S3 storage, server compute | Cost-exhaustion / abuse-as-infrastructure |
| Platform legal standing (18+ claim) | Minors on platform = regulatory + criminal exposure |

### Actors
- **Anonymous guest** (by design, zero friction) — also the attacker's default identity.
- **Registered user / Pro user.**
- **Malicious stranger**: predator seeking minors, spammer/scammer, harasser, NCII distributor.
- **Ban evader**: blocked actor minting fresh guest sessions.
- **Credential stuffer / brute forcer** against sign-in.
- **Resource abuser**: TURN/S3/compute cost exhaustion, socket flooding.
- **External web attacker**: CSRF/CORS abuse from a victim's browser, XSS payload planter.
- **Curious insider / DB reader**: messages and photos readable at rest.

### Trust boundaries
Browser ↔ Next.js API routes · Browser ↔ Socket.IO (cookie or bearer token) · Browser ↔ S3
(presigned PUT) · Browser ↔ Browser (WebRTC media, IP exposure) · Stripe → webhook ·
App ↔ Postgres/Redis · App ↔ coturn.

### STRIDE summary
| Threat | Where | Current state |
|---|---|---|
| **S**poofing | Session tokens, guest identity | 🔴 Default-secret fallback allows forging any actor; guest identity is free and unlimited |
| **T**ampering | Chat payloads, webhook events, uploads | 🟠 Webhook trusts `actorId` metadata, no idempotency/payment-status check; uploads trust declared content-type |
| **R**epudiation | Reports, moderation actions | 🟡 Moderation events logged, but no admin/audit trail, no evidence preservation workflow |
| **I**nformation disclosure | Photos, presence, IPs, health endpoint | 🔴 Public photo URLs + EXIF; WebRTC peer IPs; city/age/online exposed; `/api/health` leaks infra mode |
| **D**enial of service | Sockets, uploads, scrypt, queue matching | 🔴 No rate limits, no connection caps, whole-file buffering, O(n²) matching |
| **E**levation of privilege | Demo billing/signup flags, report brigading | 🟠 `ALLOW_DEMO_BILLING=true` in `.env.example`; 10 reports from anyone = victim blocked |

---

## 2. Findings

Severity: **Critical** = fix before any public deployment · **High** = fix before launch ·
**Medium** = fix in first hardening sprint · **Low** = backlog.

### CRITICAL

**C1. Forgeable session tokens when `SESSION_SECRET` is unset.**
`src/lib/tokens.ts:10-12` falls back to the hardcoded string
`"vibebridge-dev-secret-change-in-production"`. Anyone who has seen the source (it ships in the
zip/repo) can HMAC-sign a token for any `sub` — including a registered user's actorId — and fully
impersonate them via API (`src/lib/auth.ts:81-83`) and socket (`src/server/socketServer.ts:172-174`).
Production must fail closed: refuse to boot without a strong `SESSION_SECRET` (≥32 random bytes),
and support key rotation (`kid`).

**C2. No rate limiting anywhere.**
Zero throttling on: sign-in (`src/app/api/auth/optional-signup/route.ts:47-55`, online password
brute force + credential stuffing), anonymous session minting (`src/app/api/session/route.ts:11-13`),
socket connections and every socket event, friend requests, reports, uploads presigning, and
checkout creation. Combined with synchronous scrypt (`src/lib/tokens.ts:44,51`, event-loop blocking),
a modest botnet can brute-force accounts and CPU-DoS the single Node process. Add per-IP +
per-actor token buckets (Redis-backed) on auth, session creation, socket connect, and per-event
classes (chat/typing/ICE/report/friend), plus CAPTCHA/step-up after failed sign-ins.

**C3. Minors safety is reactive text matching only — no age assurance, no media moderation, no CSAM pipeline.**
Age is self-declared and merely clamped to ≥18 (`src/lib/types.ts` `clampAge`/`sanitizeProfile`);
there is no DOB check, no age-verification vendor, no liveness/selfie check. The risk engine
(`src/lib/riskEngine.ts:84-105`) only scores chat text after it is sent; it cannot see photos or
video, is evadable by paraphrase/other languages, and a severe hit ends the chat but triggers **no**
human review, evidence preservation, or NCMEC CyberTipline reporting workflow. For an 18+ stranger
platform with photo + video, this is the top legal/safety exposure. Minimum production bar:
age-assurance gate proportionate to jurisdiction, image hash-matching (e.g. PhotoDNA/NCMEC hash
sharing) + nudity/CSAM classifier on every upload **before** delivery, a trained human review queue
with evidence retention, and a documented law-enforcement reporting runbook. Also: the "step-up"
state at score ≥70 (`src/lib/riskEngine.ts:134`) has **no step-up flow behind it** — it is a
permanent lockout with a misleading "verify your account" message
(`src/server/socketServer.ts:210-212`).

**C4. Ban evasion is free and instant.**
A blocked actor discards their token and gets a brand-new anonymous actor with risk score 0:
`GET /api/session` mints on demand (`src/app/api/session/route.ts:11-13`) and the socket layer
auto-creates an anon actor for any missing/invalid token (`src/server/socketServer.ts:173-174`).
Blocks and risk scores bind only to the disposable actorId. Production needs layered identity
signals (IP reputation/velocity, device fingerprinting with privacy review, phone/email verification
for escalations like photo/video/friend features) and risk inheritance across linked signals.

### HIGH

**H1. TURN credentials are static, long-lived, and handed to unauthenticated callers.**
`GET /api/ice` has no auth at all (`src/app/api/ice/route.ts:4-6`); the same static
`TURN_USERNAME`/`TURN_CREDENTIAL` (`src/lib/turnConfig.ts:122-128`) is also sent to every guest in
the session payload (`src/app/api/session/route.ts:19`) and on match/session-ready
(`src/server/socketServer.ts:150,195`). Anyone can harvest them and use your coturn as a free
open relay (bandwidth bill, abuse attributed to your IPs). Fix: coturn ephemeral credentials
(HMAC `timestamp:actorId`, TTL minutes), issued only to authenticated actors in an active call,
plus per-user relay quotas. Same issue in `docker-compose.yml` (static coturn user/password committed).

**H2. Photo pipeline: no content verification, EXIF/GPS intact, public permanent URLs.**
Presign trusts the client-declared `contentType`/`size` (`src/app/api/uploads/presign/route.ts:14-17`);
local upload trusts the `Content-Type` header and never inspects magic bytes or decodes the image
(`src/app/api/uploads/local/route.ts:16-26`). Nothing strips EXIF (GPS coordinates in shared photos =
doxxing), re-encodes, scans for malware/CSAM, or expires. Files land in world-readable
`/public/uploads` (local) or a public S3 URL (`presign/route.ts:38-40`) with no authorization check
on read, forever. Fix: server-side decode + re-encode (strips EXIF/polyglots), magic-byte validation,
hash/classifier scan pre-delivery, private bucket + short-lived signed GETs bound to conversation
participants, retention/deletion policy.

**H3. Arbitrary external image URLs in chat = tracking pixels, IP leak, hotlinked abuse content.**
`isSafeImageUrl` accepts any `http(s)` URL (`src/lib/uploads.ts:160-169`), so a stranger can send
`https://attacker.example/pixel.png` and harvest the victim's IP/user-agent when it renders, or
hotlink illegal content the platform never scanned. Fix: only accept imageUrls the server issued
(own upload IDs), never client-supplied URLs.

**H4. Report/friend/block endpoints accept arbitrary targets — brigading and spam.**
`report:submit` takes any `targetActorId`, not just the current partner, and adds +10 risk each time
with no dedupe or rate limit (`src/server/socketServer.ts:411-420`): ten reports (one attacker, ten
guest sessions) permanently block any victim. `friend:request` likewise targets anyone
(`socketServer.ts:322-338`), and the REST friend endpoint (`src/app/api/friends/route.ts:24-37`)
doesn't even apply the risk-restriction check the socket path has. Fix: reports only against a
recent match partner, one counted report per reporter/target pair, weight by reporter trust,
rate-limit all three, apply identical checks on REST and socket paths.

**H5. 30-day bearer token in `localStorage`, no revocation, no rotation on privilege change.**
The token is stored in `localStorage` (`src/app/page.tsx:77-83,255`), defeating the HttpOnly cookie —
any XSS (or malicious browser extension) exfiltrates a 30-day full-access token
(`src/lib/tokens.ts:18`). There is no logout/revocation list, and upgrading guest→account or signing
in does not invalidate previously issued tokens (actor lookup is by `sub` only,
`src/lib/auth.ts:83`; `src/server/socketServer.ts:173`). Fix: cookie-only auth (HttpOnly, Secure,
SameSite), short-lived access + rotating refresh, server-side session records with revocation,
rotate on signup/signin/password change.

**H6. Socket CORS reflects any origin with credentials when env is unset.**
`cors: { origin: process.env.NEXT_PUBLIC_APP_URL || true, credentials: true }`
(`src/server/socketServer.ts:40-43`) — with the env var missing (the zero-config path), any website
can open credentialed socket connections in a victim's browser. Fix: explicit origin allowlist,
fail closed in production. Related: cookie-authenticated POST routes have no CSRF token/origin check
(SameSite=Lax in `src/lib/auth.ts:90-98` mitigates classic form CSRF, but defense-in-depth wants an
Origin check on state-changing routes, especially billing and account creation).

**H7. Webhook entitlement logic is incomplete.**
`checkout.session.completed` grants Pro without checking `payment_status` (async/unpaid sessions)
and trusts `client_reference_id`/`metadata.actorId` (`src/app/api/billing/webhook/route.ts:36-51`).
`customer.subscription.updated/deleted` read `metadata.actorId` (`webhook/route.ts:53-62`), but
checkout never sets `subscription_data.metadata` (`src/app/api/billing/checkout/route.ts:19-27`), so
real subscription events likely carry no actorId and **downgrades silently never apply** — cancelled
users keep Pro forever. No event-id idempotency/dedupe either. Fix: set subscription metadata at
checkout, verify `payment_status === "paid"`, dedupe by event id, reconcile entitlements from
Stripe as source of truth, handle `invoice.payment_failed`.

**H8. "Ephemeral" stranger chats are persisted forever; no deletion, export, or retention.**
Ephemeral conversations and messages are written to the same store as friend threads
(`src/server/socketServer.ts:136,300-303`) with no TTL, purge job, account-deletion, or data-export
path anywhere in `src/lib/store.ts`/`prisma/schema.prisma`. This contradicts the product's
"Ephemeral Match" promise and creates GDPR/CCPA + breach-impact liability. Fix: short retention for
stranger chats (e.g. 24–72h, longer only if reported, under legal hold), account deletion +
export endpoints, documented retention schedule.

**H9. Socket-layer DoS surface.**
No `maxHttpBufferSize` cap, no per-event rate limits, no per-IP/per-actor connection caps
(`src/server/socketServer.ts:40-43,182-187`); `chat:typing` and WebRTC ICE relay are unthrottled
flood vectors (`socketServer.ts:309-313,391-409`), `relayCall` forwards arbitrary client payload
objects (`socketServer.ts:394`), `queue:join` does a DB write per call (`socketServer.ts:216`),
and matching is O(n²) over the queue on a 4s timer (`socketServer.ts:127-162`). Fix: payload size
caps + schema validation per event, event-class rate limits, connection caps, queue data structure
that doesn't rescan everyone.

**H10. Local upload route is a production footgun + memory DoS.**
`PUT /api/uploads/local` stays enabled in production whenever S3 env is absent, writes into the
public web root, and buffers the entire body via `request.arrayBuffer()` before checking size
(`src/app/api/uploads/local/route.ts:20-26`) — a multi-GB body is fully buffered in memory first.
Fix: disable outside dev (or behind explicit flag), enforce `Content-Length` before reading, stream
with a hard byte cap.

### MEDIUM

**M1. No security headers.** `next.config.ts` sets no CSP, HSTS, `X-Content-Type-Options`,
`Referrer-Policy`, or frame protection; `images.remotePatterns` allows any http/https host
(`next.config.ts:3`). Add a strict CSP (also the main XSS backstop for H5), HSTS, nosniff,
`frame-ancestors 'none'`.

**M2. WebRTC leaks peer IP addresses to strangers.** Direct peer connections expose host/srflx
candidates — a stranger learns the victim's public IP (and possibly LAN IPs). For a stranger-chat
product, offer/force TURN-relay-only mode (`iceTransportPolicy: "relay"`) at least until users
become friends, and warn about recording/screenshots (no technical prevention exists).

**M3. Account system gaps.** No email verification, no password reset, no breached-password check,
8-char minimum only (`optional-signup/route.ts:43-45`), account enumeration via 409 on signup
(`route.ts:59-62`), sign-in timing oracle (no dummy-hash verify when user is absent, `route.ts:48-51`),
no password length cap (scrypt CPU DoS with a megabyte password), demo account password uses
`Math.random()` (`route.ts:27`). `.env.example` ships `ALLOW_DEMO_BILLING=true`, inviting copy-paste
into production where it enables demo signup + free Pro (`route.ts:20`, `checkout/route.ts:31`).

**M4. Presence/profile exposure.** Partner view exposes exact self-declared age, gender, city and
live online status (`src/server/socketServer.ts:52-63`); friends get real-time presence pushes
(`socketServer.ts:198-202,439-443`). Consider age bands instead of exact age, region instead of
city for strangers, and presence opt-out/invisible mode.

**M5. Risk score never decays and has no appeal path.** Scores only increase
(`src/server/socketServer.ts:92-103`); false positives (e.g. "my kid is 14" in innocent context,
non-English text the normalizer mangles) permanently restrict the actor, and C4 means determined
abusers just reset while honest users accumulate. Add decay, human review/appeal, and multilingual
evaluation with measured false-positive rates before enforcing hard blocks.

**M6. Secrets & infra defaults.** Redis/Postgres connection strings have no TLS requirement;
`docker-compose.yml` publishes Postgres/Redis ports with default passwords and a static coturn
credential; `/api/health` discloses which backends are real vs fallback
(`src/app/api/health/route.ts:6-14`) — useful recon for attackers. Add a boot-time config audit
that refuses production start with demo flags, default secrets, or memory fallbacks.

**M7. Presign doesn't check risk restrictions.** A risk-restricted actor can't *send* an image
(`socketServer.ts:295-298`) but can still presign and upload unlimited photos to your storage
(`presign/route.ts:10-17` has no risk/blocked check, no quota). Apply the same checks + per-actor
storage quotas at presign time.

### LOW

**L1.** `parseCookie` doesn't guard malformed percent-encoding — `decodeURIComponent` can throw
inside socket auth middleware (`src/server/socketServer.ts:30-37`); caught by the try/catch, but
returns a generic auth error rather than clean rejection.
**L2.** Health/session responses include server time and ICE config to guests — minor fingerprinting.
**L3.** Password hashing is scrypt with default cost parameters and no parameter versioning
(`src/lib/tokens.ts:42-46`) — record params for future upgrades; consider Argon2id.
**L4.** No structured security logging/alerting (auth failures, risk escalations, webhook failures
are silent) — you cannot detect an attack in progress.

### What is already done well (keep)
- Room-membership authorization on chat/typing/read/call events; recipient-only friend responses;
  friendship check before opening friend threads (`socketServer.ts:261-265,340-344,356-361`).
- Timing-safe token and password comparison; scrypt with per-password salt; 96-bit random IDs.
- Risk scores never serialized to clients; generic "Chat ended" for skip/report/block/risk alike.
- Stripe webhook signature verification when configured; presigned PUT binds content-type+length, 5-min expiry.
- React rendering (no `dangerouslySetInnerHTML` anywhere) — alias/city/message XSS is escaped.
- Upload filename regex + `path.basename` prevents path traversal in local mode.

---

## 3. Remediation plan

**Phase 0 — before any public URL (days):** C1 fail-closed secret + boot config audit (M6);
H6 CORS allowlist; H1 auth-gate `/api/ice` (ephemeral TURN creds next); H10 disable local uploads
in prod; remove `ALLOW_DEMO_BILLING=true` from `.env.example`; M1 security headers.
**Phase 1 — launch blockers (1–3 weeks):** C2 rate limiting (auth/session/socket/events);
H3 server-issued image IDs only; H2 upload decode/re-encode/EXIF-strip + private signed GETs;
H4 report/friend anti-brigading; H5 cookie-only sessions + revocation; H7 webhook correctness;
H9 socket caps/validation; M7 presign checks/quotas.
**Phase 2 — trust & safety platform (parallel track, starts now):** C3 age assurance decision +
vendor, image hash/classifier scanning pre-delivery, human review queue, NCMEC reporting runbook,
evidence preservation; C4 ban-evasion signals; H8 retention/deletion/export; M2 relay-only WebRTC
for strangers; M5 risk decay + appeals + multilingual evaluation.
**Phase 3 — maturity:** security logging/alerting (L4), dependency scanning + SBOM, pen test,
bug-bounty/responsible-disclosure page, tabletop incident exercise, SOC 2-aligned controls if B2B.

**Acceptance tests for the rebuild:** forged-token boot refusal; sign-in lockout after N failures;
guest cannot fetch TURN creds; external imageUrl rejected; EXIF-stripped re-encode verified;
10-report brigade does not block victim; cancelled Stripe subscription downgrades within one
webhook; stranger chat rows purged after retention window; socket flood shed without process death.
