# VibeBridge — Production Product Requirements Document (PRD)

| Field | Value |
|---|---|
| Owner | Product Manager / Planner, reporting to CEO |
| Status | Draft for CEO approval — gates Waterfall Phase 1 exit |
| Baseline | v1 at `~/workspace/vibebridge` (Next.js 15 + Socket.IO + Prisma/Postgres + Redis + S3 + WebRTC + Stripe; 27/27 tests, typecheck, build, 16/16 live checks passing per v1 handoff) |
| Method | Waterfall, page by page: Requirements → Architecture/Design → Implementation → Verification → Release/Operations. No phase starts until the previous phase's exit criteria are signed off. |

> **Honest v1 verdict (PM assessment):** v1 is a working, well-tested *prototype* of the core loop. It is **not** production-level. It has one page, in-process queue/rooms (single instance only), self-declared age with no gate or verification, no rate limiting/abuse controls beyond risk scoring, no admin/moderation tooling, no account lifecycle (password reset, deletion, export), no legal pages, no observability, no CI/CD, no load testing, and fallbacks (in-memory store, local uploads, demo billing) that must never silently run in production. This PRD specifies the rebuild that closes those gaps. Where v1 already satisfies a requirement, it says so; everything else is new work.

---

## 1. Vision

**One line:** The fastest safe way for two adults to meet as strangers and keep the good ones as friends — no signup wall, no feed, no followers.

**Problem:** Random-chat products (Omegle clones) are fast but unsafe, disposable, and hostile: no persistence, weak moderation, underage exposure, and no path from stranger to friend. Social apps are the opposite: signup walls, feeds, and algorithmic noise before any human contact.

**Product promise:**
1. **Instant** — chatting with a matched adult in under 10 seconds from landing, no account.
2. **Controlled** — age/gender/location filters with Smart Widen; skip/block/report in one tap.
3. **Persistent when earned** — mutual friend acceptance converts an ephemeral match into a saved thread; optional account keeps friends across devices.
4. **Safe by design, quiet by default** — server-side anti-underage/abuse risk scoring that never exposes scores, never nags normal users, and terminates severe signals generically.
5. **Honest monetisation** — Pro sells speed/precision/capacity, never safety. Safety features are free for everyone, forever.

**Success metrics (launch targets, first 90 days):**
- Time-to-first-match p50 ≤ 10s, p95 ≤ 45s at ≥200 concurrent queue users.
- Match → ≥5 exchanged messages rate ≥ 35%.
- Match → mutual friend rate ≥ 4%.
- Report rate < 2% of matches; severe-risk terminations 100% actioned (match ended + session flagged).
- D7 retention of registered users ≥ 15%; Pro conversion ≥ 1.5% of weekly actives.
- Zero confirmed underage accounts left active after detection; median moderation queue clearance < 4h.

**Non-goals for v2:** group chat, feeds/profiles/discovery, dating positioning, native apps, crypto, ads, AI companions. See §10.

## 2. Personas

| ID | Persona | Needs | Fears / constraints |
|---|---|---|---|
| P1 | **Instant Guest** (18–35, mobile-first, low patience) | Chat now, no signup, skip freely | Signup walls, slow matching, creeps, being recorded/screenshotted |
| P2 | **Filter User** (wants women/men/nearby/specific age) | Filters that actually bind; honest widening | Fake profiles, filter bypass, queue starvation |
| P3 | **Friend Keeper** (found someone good) | Save the thread, return tomorrow, cross-device | Losing the person on browser reset; guest data loss |
| P4 | **Pro Subscriber** | Priority matching, exact filters, bigger photos | Paying for nothing; billing traps, hard cancellation |
| P5 | **Safety-Conscious User** (often female-presenting) | One-tap block/report, blurred photos, no exact location | Harassment, unsolicited explicit media, doxxing, stalking across matches |
| P6 | **Moderator / Trust & Safety** (internal) | Report queue, evidence, ban tools, audit trail | Acting blind; legal exposure; CSAM handling duties |
| P7 | **Operator / CEO** | Health, cost, abuse and revenue visibility | Silent fallbacks, runaway TURN/bandwidth cost, payment disputes |

## 3. Page Inventory

v1 has exactly one page (`/`) plus four modals and nine API routes. Production requires the pages below. **Page-by-page waterfall:** each page is specified, designed, built, and accepted individually against §8 before the next page starts (shared platform work in Phase 2 excepted).

### 3.1 User-facing pages

| # | Page / Route | Purpose | Entry | Exit | v1 status |
|---|---|---|---|---|---|
| PG-01 | `/` Landing + Workspace | Age gate → instant chat workspace (header, sidebar, chat/video stage) | Direct, search, referral | Match, modal, legal page | Exists (no age gate) |
| PG-02 | Age Gate (blocking overlay on `/`) | 18+ attestation + DOB entry before any queue/chat; remembered 30d | First visit / expired attestation | Pass → workspace; fail → PG-13 | **Missing** (sidebar text only) |
| PG-03 | Filters modal | Age range, gender, country, city, Smart Widen | Header/sidebar | Done → workspace | Exists |
| PG-04 | Friends drawer | Requests (accept/decline), friend list, presence, open thread | Header badge/button | Open thread / close | Exists |
| PG-05 | Go Pro modal + `/pro` | Free vs Pro, pricing, checkout, manage/cancel | Header, upsell points | Stripe Checkout / close | Modal exists; no `/pro`, no manage/cancel |
| PG-06 | Account modal + `/account` | Signup/signin/demo; profile, email, password, sessions, delete/export | Header, Add Friend prompt | Signed in / close | Modal exists; no account page/lifecycle |
| PG-07 | `/auth/forgot` + `/auth/reset/[token]` | Password reset via email | Signin modal | Reset → signin | **Missing** |
| PG-08 | `/auth/verify/[token]` | Email verification | Email link | Verified → workspace | **Missing** |
| PG-09 | Video call stage (in-workspace) | 1:1 WebRTC, PiP, mute/camera/switch/end, incoming banner | Video Call button | End/decline/skip | Exists (signaling verified; media unverified on real devices) |
| PG-10 | Photo lightbox | Full-screen view; blurred-until-tap for non-friends | Photo tap | Close | Exists |
| PG-11 | `/safety` | Safety centre: block/report how-to, photo/video guidance, resources | Footer, report flow | Workspace | **Missing** |
| PG-12 | `/terms`, `/privacy`, `/community-guidelines`, `/cookies` | Legal + policy, versioned, dated | Footer, signup, age gate | Back | **Missing** |
| PG-13 | `/not-available` | Under-18 / region-blocked / banned landing, no chat access | Age gate fail, geo/ban | Leave | **Missing** |
| PG-14 | `/status` (public) | Service status | Footer | — | **Missing** |
| PG-15 | 404 / 500 / offline states | Recoverable errors, socket reconnect banner | Any failure | Retry / workspace | Partial (generic notices only) |

### 3.2 Internal pages

| # | Page / Route | Purpose | Entry | Exit | v1 status |
|---|---|---|---|---|---|
| PG-16 | `/admin` Moderation console | Report queue, user/session lookup, risk history, ban/unban, evidence view, audit log | Staff auth + role | — | **Missing** (reports/risk written, never readable) |
| PG-17 | `/admin/metrics` | Queue depth, match latency, reports, revenue, TURN usage | Staff auth | — | **Missing** |

### 3.3 API / realtime surface (contract pages)

| # | Surface | Purpose | v1 status |
|---|---|---|---|
| API-01 | `GET/PATCH /api/session` | Guest session issue/profile | Exists |
| API-02 | `POST /api/auth/optional-signup` | Signup/signin/demo, guest upgrade in place | Exists (no verify/reset/lockout) |
| API-03 | `GET/POST /api/friends` | Friends + requests (REST mirror) | Exists |
| API-04 | `POST /api/uploads/presign`, `PUT /api/uploads/local` | Photo upload | Exists (local = dev only) |
| API-05 | `POST/DELETE /api/billing/checkout`, `POST /api/billing/webhook` | Stripe Pro | Exists (no portal/cancel/refund handling) |
| API-06 | `GET /api/health`, `GET /api/ice` | Health/modes, ICE servers | Exists (health must split liveness/readiness; ICE must be short-lived TURN creds) |
| API-07 | Socket.IO events (`src/lib/events.ts`, 35 events) | Queue/match/chat/friends/call/report/block/presence | Exists, single contract file — keep |
| API-08 | New: `/api/account/*` (password, email, delete, export, sessions), `/api/admin/*`, `/api/safety/report` (categorised) | Lifecycle + moderation | **Missing** |

## 4. Functional Requirements

Priority: **M**ust (launch-blocking), **S**hould, **C**ould. "v1" column: ✅ done, ◐ partial, ❌ missing.

### 4.1 Access, identity, age assurance
| ID | Requirement | Pri | v1 |
|---|---|---|---|
| FR-01 | Guest session issued on load (HttpOnly cookie; no token in localStorage in production) and Start Chat works with zero signup | M | ◐ (token also in localStorage — XSS-exfiltratable) |
| FR-02 | Blocking 18+ age gate with date-of-birth entry before queue/chat/video/photo; attestation stored server-side with timestamp + policy version; under-18 DOB → PG-13, session flagged, no retry loop | M | ❌ |
| FR-03 | Optional email/password account; guest upgrade preserves actorId, friends, history, tier | M | ✅ |
| FR-04 | Email verification, password reset, change password/email, sign-out everywhere, session list/revoke | M | ❌ |
| FR-05 | Account deletion (self-serve, grace period, cascade/anonymise) + data export (JSON) | M | ❌ |
| FR-06 | Login throttling/lockout, breached-password check, generic auth errors (no account enumeration) | M | ❌ |
| FR-07 | Step-up verification path when risk engine requires it (re-attest DOB / verify email / captcha) with generic UX copy | M | ◐ (server flag exists, no user path — user just stuck) |

### 4.2 Matching
| ID | Requirement | Pri | v1 |
|---|---|---|---|
| FR-08 | Mutual filter matching: age range, gender, country, city; blocked pairs never match; no self-match; no immediate re-match with just-skipped partner (cooldown) | M | ◐ (no re-match cooldown) |
| FR-09 | Smart Widen stages with honest UI note; widening never crosses 18+ floor or block list | M | ✅ |
| FR-10 | Skip ends room+call both sides, re-queues with same prefs; stop-search; queue position + wait estimate | M | ◐ (position only) |
| FR-11 | Pro priority in queue ordering; filter precision scoring | S | ✅ |
| FR-12 | Queue/rooms survive multi-instance deployment (Redis-backed presence/queue, Socket.IO adapter, sticky or adapter-based rooms) | M | ❌ (in-process arrays/Maps — single instance ceiling) |
| FR-13 | Presence accuracy across tabs/devices; one active match per actor enforced server-side | M | ◐ |

### 4.3 Chat, photos, video
| ID | Requirement | Pri | v1 |
|---|---|---|---|
| FR-14 | Text chat with typing, timestamps, delivered/read; message length + rate limits; reconnect resumes room/history | M | ◐ (no resume after socket drop — room dies) |
| FR-15 | Photo share: type/size validation (5MB Free/15MB Pro), presigned S3, blur-until-tap for non-friends, lightbox, EXIF stripping, malware/content scan hook | M | ◐ (no EXIF strip/scan) |
| FR-16 | 1:1 WebRTC video: invite/accept/decline/end, mute, camera toggle, switch camera, PiP, ICE restart on network change, call timeout + busy state | M | ◐ (no timeout/busy/ICE-restart; media untested on real devices) |
| FR-17 | Short-lived TURN credentials per session (coturn REST auth), never static creds to client | M | ❌ (static env creds) |
| FR-18 | Friend request/accept/decline, persistent thread + history pagination, unread counts, unfriend | M | ◐ (no pagination/unread/unfriend) |
| FR-19 | Categorised report (underage, harassment, explicit media, spam, other) with optional evidence snapshot; block with block-list management + unblock | M | ◐ (free-text reason, no unblock UI) |

### 4.4 Safety & moderation
| ID | Requirement | Pri | v1 |
|---|---|---|---|
| FR-20 | Silent risk scoring (normalisation: spaced digits, number words, leetspeak, `14yo`/`u18`); thresholds restrict media/friend escalation, require step-up, block; scores never sent to client | M | ✅ |
| FR-21 | Severe underage/harm signal: immediate match termination, generic "Chat ended", session blocked + moderation event | M | ✅ |
| FR-22 | Image safety: hash-matching hook (e.g. PhotoDNA/CSAM vendor) + nudity classifier for stranger photos; quarantine + moderator review; legal reporting workflow | M | ❌ |
| FR-23 | Moderation console (PG-16): report queue, actor lookup, risk/report history, ban/unban/shadow-restrict, evidence access with audit log | M | ❌ |
| FR-24 | Ban evasion resistance: device/IP signals (privacy-reviewed), velocity limits on new guests, captcha on abuse signals | M | ❌ |
| FR-25 | Rate limits everywhere: auth, session creation, queue joins, skips, messages, uploads, friend requests, reports | M | ❌ (behaviour scoring only) |
| FR-26 | Retention policy enforced by jobs: ephemeral messages, guest sessions, uploads, moderation evidence — defined TTLs, legal hold override | M | ❌ (kept forever) |

### 4.5 Billing
| ID | Requirement | Pri | v1 |
|---|---|---|---|
| FR-27 | Stripe Checkout + webhook entitlement; customer portal for cancel/update card; dunning/past-due grace; refund/chargeback handling revokes Pro | M | ◐ (checkout+webhook only) |
| FR-28 | Demo billing impossible in production (fail-closed: no Stripe keys = no Pro sales, loud operator alert, never silent demo) | M | ◐ (env-gated; must harden + alert) |
| FR-29 | Pricing page with terms, renewal/cancel clarity, tax handling (Stripe Tax), receipts | M | ❌ |

### 4.6 Platform & operations
| ID | Requirement | Pri | v1 |
|---|---|---|---|
| FR-30 | Fail-closed production config: missing DATABASE_URL/REDIS_URL/S3/Stripe/TURN/SESSION_SECRET = refuse to boot (fallbacks dev-only, compile/env-gated) | M | ❌ (silent fallbacks) |
| FR-31 | Structured logging, error tracking, metrics/alerts (queue, match latency, socket errors, webhook failures, TURN bandwidth), uptime + readiness probes | M | ❌ (console.log) |
| FR-32 | CI/CD: typecheck, lint, unit+integration+e2e, build, migration check, preview deploy, rollback | M | ❌ |
| FR-33 | DB migrations (versioned, reversible) instead of `db push`; backups + restore drill | M | ❌ |
| FR-34 | Admin RBAC + audit log; secrets management; dependency + container scanning | M | ❌ |
| FR-35 | i18n-ready copy, RTL-safe layout; analytics events (privacy-respecting, consent-gated) | S | ❌ |
| FR-36 | PWA install + push notifications for friend messages/requests (opt-in) | C | ❌ |

## 5. Non-Functional Requirements

| ID | Requirement | Target |
|---|---|---|
| NFR-01 Performance | Landing LCP (4G, mid Android) | ≤ 2.5s; JS ≤ 200KB gzip initial |
| NFR-02 Performance | Queue join → match (≥200 concurrent, compatible filters) | p50 ≤ 10s, p95 ≤ 45s |
| NFR-03 Performance | Chat message send → partner render | p95 ≤ 500ms same-region |
| NFR-04 Scalability | Concurrent sockets per instance / total | ≥2,000/instance; horizontal scale via Redis adapter, load-tested to 10k concurrent |
| NFR-05 Availability | Monthly uptime; graceful drain on deploy (no dropped active chats without notice) | ≥ 99.9% |
| NFR-06 Security | OWASP ASVS L2; CSP, HSTS, secure cookies, CSRF on cookie-auth mutations, CORS allowlist (never `origin: true` with credentials) | Verified by scan + pen test before launch |
| NFR-07 Security | Passwords scrypt/argon2id; tokens short-lived + rotating refresh; TURN creds ≤1h TTL | — |
| NFR-08 Privacy | GDPR/UK-GDPR + CCPA: lawful basis, consent, export/delete, DPA with Stripe/S3/TURN vendors, data minimisation (approx location only, never exact) | Legal sign-off |
| NFR-09 Safety compliance | Age-assurance + CSAM duties per launch jurisdictions (e.g. UK Online Safety Act, US 2258A reporting); documented T&S policy | Legal sign-off before public launch |
| NFR-10 Accessibility | WCAG 2.2 AA: keyboard flow, focus states, contrast, screen-reader labels, reduced motion | Audit pass |
| NFR-11 Compatibility | Latest Chrome/Edge/Firefox/Safari, iOS Safari + Android Chrome; WebRTC fallback messaging where unsupported | Device matrix tested |
| NFR-12 Reliability | Webhook idempotency, upload orphan cleanup, queue state recovery after instance loss | Chaos/restart test |
| NFR-13 Cost | TURN bandwidth + S3 + egress budgeted per 1k matches; alerts at 80% | Dashboard (PG-17) |
| NFR-14 Test quality | Unit+integration coverage on risk/matchmaking/auth/billing ≥80%; e2e on golden flows; contract tests on socket events | CI gate |

## 6. Waterfall Phase Plan (exit criteria are gates, CEO signs each)

**Phase 0 — Requirements (this PRD).** Exit: CEO approves scope/priorities; legal flags jurisdictions; page inventory frozen for v2.

**Phase 1 — Architecture & Design.** System design (multi-instance realtime, data model v2, threat model, age-assurance design, moderation design), UX design per page (PG-01→PG-17 in order), API/socket contract v2. Exit: architecture + threat model reviewed; every page has approved wireframe + acceptance criteria (§8); NFR budgets assigned owners.

**Phase 2 — Platform foundation.** Fail-closed config, CI/CD, migrations, Redis adapter/queue, auth lifecycle, rate limiting, logging/metrics, staging environment. Exit: staging deploys from CI; load test 10k sockets; security scan clean of criticals.

**Phase 3 — Page-by-page build.** Order: PG-02 age gate → PG-01 workspace → PG-03/04 filters/friends → PG-09/10 video/photo hardening → PG-06/07/08 account → PG-05/29 billing → PG-19/23 safety+admin → PG-11/12/13/14 legal/safety/status → PG-16/17 admin/metrics. Each page: build → §8 acceptance → CEO/PM sign-off → next page. Exit: all Must FRs implemented; e2e golden flows green.

**Phase 4 — Verification.** Full regression, pen test, accessibility audit, device/WebRTC matrix, moderation game-day, billing sandbox end-to-end, restore drill. Exit: zero launch-blocking defects; legal sign-off (NFR-08/09).

**Phase 5 — Release & Operations.** Canary → public launch, on-call rota, T&S staffing, status page, incident + CSAM-reporting runbooks. Exit: 7 days at SLO; post-launch review scheduled.

## 7. Risks

| # | Risk | Impact | Mitigation (owner) |
|---|---|---|---|
| R1 | Underage users / CSAM exposure — existential legal + moral risk | Critical | FR-02/20/21/22/23/24, legal review, hash-matching, trained moderation, reporting workflow (PM+Legal+T&S) |
| R2 | Harassment / unsolicited explicit media drives churn + press harm | High | Blur-by-default, block/report one tap, image classifier, repeat-offender bans (T&S) |
| R3 | Single-instance ceiling: queue/rooms in-process | High | FR-12 Redis adapter before any marketing (Architect) |
| R4 | Silent dev fallbacks reach production (memory DB, local uploads, demo Pro) | High | FR-28/30 fail-closed boot + alerts (Platform) |
| R5 | TURN bandwidth cost blowout / abuse as open relay | High | FR-17 short-lived creds, quotas, cost alerts NFR-13 (Platform) |
| R6 | Token in localStorage → XSS session theft | High | FR-01 HttpOnly-only + CSP (Security) |
| R7 | Payment disputes / entitlement drift | Medium | FR-27 portal, webhook idempotency, reconciliation job (Billing) |
| R8 | Cold-start queue: no users = no matches = churn | High | Launch geography/timeboxing, Smart Widen honesty, wait-time UX (PM/CEO) |
| R9 | App-store / payment-processor policy on random chat | Medium | Web-first, clear T&S policy, processor pre-clearance (CEO) |
| R10 | Privacy breach (messages/photos/location) | Critical | Minimisation, retention TTLs, encryption at rest, pen test (Security) |

## 8. Acceptance Criteria (per page, abbreviated — full checklists in Phase 1 design)

- **PG-01 Workspace:** guest reaches Start Chat ≤3 taps post-age-gate; match/chat/skip/block/report work keyboard-only; reconnect banner + resume; LCP budget met.
- **PG-02 Age gate:** no socket queue/chat possible pre-attestation (server-enforced, not just UI); under-18 DOB → PG-13 + flag; attestation persisted with version.
- **PG-03 Filters:** filters bind mutually; widening stages + copy honest; 18 floor unbreakable.
- **PG-04 Friends:** request/accept/decline/unfriend, unread badges, history pagination, presence correct across tabs.
- **PG-05 Pro:** checkout → entitlement ≤30s via webhook; cancel via portal keeps Pro to period end; past-due grace; no demo path in prod.
- **PG-06/07/08 Account:** verify/reset/change/delete/export all self-serve; enumeration-safe; guest upgrade preserves data.
- **PG-09 Video:** real-device matrix (iOS/Android/desktop) call success ≥95% on broadband; timeout/busy/ICE-restart handled; TURN creds short-lived.
- **PG-10 Photo:** EXIF stripped (verified), scan hook quarantines flagged images, blur default for strangers.
- **PG-11/12/13/14:** legal copy approved + versioned; safety centre reachable in ≤2 taps from chat; banned/underage see no chat surface.
- **PG-16/17 Admin:** report → action (ban/restrict/dismiss) with audit entry; metrics match ground truth in staging; RBAC enforced.

## 9. v1 Gap Summary (what the rebuild must not re-ship)

Single page, no age gate, token in localStorage, CORS `origin: true` fallback, in-process queue/rooms, no rate limits, no moderation console (reports/risk are write-only), no image scanning/EXIF strip, static TURN creds, no account lifecycle, no legal/safety pages, no observability/CI/migrations/backups, silent production fallbacks, WebRTC media unverified on real devices, real Postgres/Redis/S3/Stripe/TURN never live-tested. v1's strengths to keep: single socket-event contract, shared types/sanitizers, silent risk engine design, guest-upgrade-in-place, Smart Widen, test suite + live-verify script.

## 10. Out of Scope (v2)

Native iOS/Android apps, group/video rooms, feeds/profiles/followers, dating features, gifts/tipping, ads, AI chat companions, end-to-end encrypted messaging (transport TLS + at-rest encryption only — revisit post-launch; note moderation/evidence trade-off), multi-language launch (i18n-ready only), crypto payments.

## 11. Decisions Needed From CEO

1. Launch jurisdictions (drives age-assurance + CSAM/legal duties, NFR-09).
2. Age assurance level: DOB attestation only vs. vendor verification for step-up (FR-07).
3. Pro price point + trial policy (FR-29).
4. Moderation staffing model at launch (in-house vs vendor) for PG-16 SLAs.
5. Launch geography/timebox to solve cold-start queue (R8).
