# VibeBridge — Admin Panel & Moderation Platform Specification

| Field | Value |
|---|---|
| Owner | Admin Platform Engineer, reporting to CEO |
| Status | Draft for CEO approval — gates Waterfall Phase 1 exit for PG-16/17 (docs/01) |
| Baseline | v1: **no admin surface at all.** `Report` and `ModerationEvent` rows are written by `src/server/socketServer.ts` and never readable by anyone (docs/01 PG-16/17, FR-23/34; docs/03 C3, docs/09 findings). Queue/rooms are in-process Maps — no live view is even possible today. |
| Boss's order | "Admin should be able to manage everything, including which features are in paid vs free, moderator views, can see chat and media being shared, live." |
| Method | Waterfall, page by page. This spec is the contract; implementation follows §14 order, each page accepted against §13 before the next starts. |

> **The one-sentence design:** one internal console at `/admin`, separate staff identity, six roles with least-privilege permissions, live operational + moderation views fed by a dedicated admin socket namespace, a feature-flag/entitlement editor that changes Free vs Pro **without a deploy**, and an append-only audit log that records every admin action **including every time a human looks at a user's chat or media** — because live viewing power without a paper trail is a liability, not a feature.

> **Non-negotiable guardrail (read first):** "can see chat and media being shared, live" is implemented as *moderation access under break-glass rules* (§7.4), not a surveillance toy. Every live-room view requires a stated reason, is time-boxed, is audit-logged before the first byte is streamed, and is visible to super-admins in real time. Media is blurred by default; unblurring is a separate logged action. Suspected CSAM follows the legal pipeline in §7.6 — never download, never forward, never view beyond the minimum needed to confirm and report. This protects users, moderators, and the company (docs/03 C3, docs/09 §9).

---

## 1. Principles

1. **Separate identity.** Staff never authenticate as users. Admin accounts, sessions, cookies, and tokens are a different system from guest/user auth (`src/lib/tokens.ts` is not reused for staff). A compromised user token can never reach `/admin`.
2. **Least privilege by role.** Six roles (§3); every API route and socket event checks a named permission server-side. UI hiding is cosmetics, never the control.
3. **Everything audited, including reads.** Mutations *and* sensitive views (chat, media, user PII, risk history) write to `AdminAuditLog` (§11). If it isn't in the audit log, it didn't happen; if it happened and isn't logged, that's a sev-1 bug.
4. **Live means live, safely.** Admin feed is a separate Socket.IO namespace (`/admin`) with its own auth; admin observers never join user rooms, never appear in presence, never affect matchmaking state.
5. **Config, not deploys.** Feature flags, plan entitlements, pricing, rate-limit knobs, banned words, maintenance mode, and announcements are database rows with versioning + instant propagation (Redis pub/sub → all instances ≤5s). Rollback is one click to the previous version.
6. **Safety is never paywalled, and admin can't paywall it.** The entitlement editor hard-blocks moving safety features (block, report, blur, skip) behind Pro (docs/01 vision promise 5). Enforced in code, not policy.
7. **No leaks (docs/09 standard applies double here).** Admin payloads are allowlisted field-by-field; risk scores are visible *inside* admin (that's their job) and must never cross back to user clients; admin errors reveal nothing to unauthenticated callers; `/admin` returns 404, not 403, to non-staff.
8. **Scale-aware.** Admin queries run on the read replica (docs/06 §9), live aggregates come from Redis counters, never `COUNT(*)` over partitioned `Message` on the primary. Admin must never be the thing that makes production slow.

---

## 2. UI Page Inventory

All pages under `/admin`, Dusk Bridge design system (docs/08), desktop-first (moderation is desk work), usable at 1024px, read-only triage usable on tablet. Left nav grouped: **Operate / Moderate / Configure / Money / System**. Every page: role-gated nav (hidden if no permission), global search (actor ID, email, room ID, report ID — `Cmd+K`), environment banner (PROD in red, staging in amber — never confuse them), and a persistent "you are viewing live user data" indicator whenever a live view is open.

| # | Page / Route | Purpose | Roles |
|---|---|---|---|
| AD-01 | `/admin/login` | Staff sign-in + MFA (§4) | all staff |
| AD-02 | `/admin` Dashboard | Live metrics, alerts, queue health, revenue today (§5) | all except auditor (auditor: read) |
| AD-03 | `/admin/live` Live Rooms | Every active room, live state, observer entry (§7.1) | moderator+ |
| AD-04 | `/admin/live/[roomId]` Room Observer | Read-only live chat + media stream, actions (§7.2) | moderator+ (break-glass) |
| AD-05 | `/admin/moderation` Flagged Queue | Risk/report/media flags, prioritised work queue (§7.3) | moderator+ |
| AD-06 | `/admin/media` Media Review | Grid of shared media, blur-by-default, bulk actions (§7.5) | moderator+ |
| AD-07 | `/admin/reports` Reports | User reports workflow (§8) | moderator+, support (read) |
| AD-08 | `/admin/users` User Search | Search/filter actors | support+ |
| AD-09 | `/admin/users/[actorId]` User 360 | Profile, risk, history, actions (§6) | support+ (PII masked by role) |
| AD-10 | `/admin/features` Features & Plans | Feature-flag + Free/Pro entitlement editor (§9) | admin+ |
| AD-11 | `/admin/pricing` Pricing | PKR passes + international plans (§10.1) | admin+ (finance read) |
| AD-12 | `/admin/payments` Payments | Transactions, refunds, disputes (§10.2) | finance, admin+ |
| AD-13 | `/admin/system` System Controls | Maintenance, queue pause, announcements, rate limits, banned words (§10.3) | admin+ |
| AD-14 | `/admin/staff` Staff & Roles | Invite, role assignment, MFA reset, disable | super-admin |
| AD-15 | `/admin/audit` Audit Log | Searchable append-only trail, export | auditor, super-admin |
| AD-16 | `/admin/settings` My Settings | Own MFA, sessions, notification prefs | all staff |

---

## 3. Roles & RBAC

### 3.1 Roles

| Role | Who | Intent |
|---|---|---|
| `SUPER_ADMIN` | CEO / founder only (max 2 accounts) | Everything, incl. staff management, role changes, audit export, break-glass policy |
| `ADMIN` | Operations lead | Configure product (features/plans/pricing/system), user actions incl. ban, payments read |
| `MODERATOR` | Trust & Safety staff | Live rooms, flagged queue, media review, reports, warn/restrict/ban users |
| `SUPPORT` | Support agents | User lookup (masked PII), tier override (time-boxed), resend/verify help, read reports |
| `FINANCE` | Finance/bookkeeping | Payments, refunds (dual-control over threshold), pricing read, revenue reports |
| `AUDITOR` | Read-only oversight (external reviewer, investor diligence, internal QA) | Read dashboards + audit log; **no** live chat/media access, no mutations, PII masked |

### 3.2 Permission matrix (named permissions, checked server-side)

Permissions are strings `resource:action`, stored on the role, checked by middleware on every route/event. Deny by default.

| Permission | Super | Admin | Mod | Support | Finance | Auditor |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| `dashboard:read` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| `live:rooms:read` (list/metadata) | ✓ | ✓ | ✓ | — | — | — |
| `live:room:observe` (chat+media stream) | ✓ | ✓ | ✓ | — | — | — |
| `live:room:end` | ✓ | ✓ | ✓ | — | — | — |
| `media:review` / `media:unblur` / `media:remove` | ✓ | ✓ | ✓ | — | — | — |
| `reports:read` / `reports:action` | ✓ | ✓ | ✓ | read | — | — |
| `users:read` (masked) / `users:read:pii` (email/IP) | ✓ | ✓ | ✓ | masked | — | masked |
| `users:warn` / `users:restrict` | ✓ | ✓ | ✓ | — | — | — |
| `users:ban` / `users:unban` | ✓ | ✓ | ✓ | — | — | — |
| `users:tier:override` | ✓ | ✓ | — | ✓ (≤7d) | — | — |
| `users:risk:read` | ✓ | ✓ | ✓ | — | — | — |
| `features:read` / `features:write` | ✓ | ✓ | read | read | read | read |
| `pricing:read` / `pricing:write` | ✓ | ✓ | — | — | read | read |
| `payments:read` / `payments:refund` | ✓ | read | — | — | ✓ | — |
| `system:write` (maintenance/queue/announce/ratelimit/words) | ✓ | ✓ | — | — | — | — |
| `staff:manage` | ✓ | — | — | — | — | — |
| `audit:read` / `audit:export` | ✓ | — | own actions | own | own | ✓ |

Rules: role changes and staff invites are super-admin only and audit-logged; nobody can elevate themselves; refunds above a configurable threshold (default PKR 5,000 / USD 50) need a second finance/admin approval (dual control); ban of a paying Pro user notifies admin channel.

---

## 4. Admin Authentication

- **Separate staff accounts** (`AdminUser` table, §12): email + Argon2id password (async, never `scryptSync` on the event loop — docs/02 finding), invited by super-admin via expiring invite link; no self-signup, ever.
- **MFA mandatory** for `SUPER_ADMIN`/`ADMIN`/`MODERATOR`/`FINANCE`: TOTP (authenticator app) at enrollment, WebAuthn/passkey supported as second factor; recovery codes single-use, hashed at rest. Support/auditor: MFA strongly prompted, enforced after 7 days.
- **Sessions:** server-side sessions in Redis (`admin:session:{id}`), opaque ID in `HttpOnly; Secure; SameSite=Strict` cookie scoped to `/admin` path, 8h absolute / 30min idle timeout, instant revocation (disable staff → all sessions dead ≤5s), session list + "sign out everywhere" in AD-16. No tokens in localStorage (docs/09 leak #8 applies to staff first).
- **Step-up re-auth** (password + MFA) required for: role changes, pricing writes, feature writes affecting >1 plan, refunds over threshold, audit export, disabling MFA, and break-glass live viewing if last MFA >4h ago.
- **IP allowlist (optional, per-deployment):** `ADMIN_IP_ALLOWLIST` env (CIDR list); when set, `/admin` and `/api/admin/*` reject other IPs with 404 before auth. Recommended for production; VPN egress IP documented in runbook. Per-staff allowlist is a later refinement.
- **Brute-force defence:** per-account + per-IP rate limits (5 failures → 15min lockout, exponential), generic errors, alert to super-admin on lockout, CAPTCHA after 3 failures. All attempts audit-logged (success and failure).
- **CSRF:** SameSite=Strict cookie + per-session CSRF token header on every mutation. **Headers:** CSP `default-src 'self'`, HSTS, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` on all admin responses; admin pages `noindex`.
- **Break-glass super-admin:** one sealed emergency account (hardware key + printed recovery in CEO's possession), use triggers immediate alert to all super-admins. Tested quarterly.

---

## 5. Dashboard (AD-02) — Live Operations

Fed by `admin:metrics` socket ticks (2s) from Redis counters + 60s rollups; historical charts from replica rollup tables, never live scans.

- **Now:** users online (guests vs registered), in queue (by filter bucket: gender/country), active rooms (stranger vs friend), calls in progress, matches/min, median time-to-match (p50/p95), skip rate, messages/min, media/min.
- **Safety:** reports open (by category/severity, oldest age), flagged queue depth, severe-risk terminations today, bans today, media awaiting review, SLA breach warnings (report un-actioned >4h per docs/01 metric).
- **Money:** revenue today/MTD (PKR + USD split), Pro actives, new Pro today, refunds/chargebacks, checkout conversion, failed payments in dunning.
- **System:** instance count + socket count per instance, Redis/Postgres health, TURN relay bandwidth + estimated cost today, error rate, queue paused / maintenance banners if active.
- **Alerts strip:** threshold alerts (report spike, match latency p95 >45s, TURN cost anomaly, webhook failures, admin lockouts, break-glass views in progress) with acknowledge + link to the relevant page. Alerts also push to the ops channel (webhook env `OPS_ALERT_WEBHOOK_URL`).
- Every number drills through to its list page with the filter pre-applied. Numbers must match ground truth in staging (docs/01 PG-16/17 acceptance) — metric definitions documented in-page (tooltip = exact query/counter).

## 6. User Management (AD-08/09)

**Search:** by actor ID, email, alias, IP (hashed lookup), device signal, room ID, report ID; filters: tier, kind (guest/registered), country, risk band, banned/restricted, joined range, last-seen. Cursor pagination (docs/06 §9), replica reads.

**User 360 view:**
- Identity: actor ID, kind, alias, age/gender/country/city (as declared), email (masked `a•••@x.com` unless `users:read:pii`, unmask is audit-logged), account age, last seen, online now + current room link.
- **Risk panel** (`users:risk:read`): current score, score history graph, moderation events (kind/severity/delta — internal labels OK here, never user-facing), reports against/by, blocks given/received, prior bans/restrictions, ban-evasion signals (shared IP/device with banned actors — shown as signals, not verdicts).
- Activity: matches count, friends count, messages sent (count only by default; content requires break-glass §7.4), media sent (count + review link), payment history (finance/admin), tier + entitlement source (plan, override, expiry).
- **Actions** (each: confirm dialog with reason required, audit-logged, reversible where noted):
  - *Warn* — in-app generic notice to user (template picker, no risk-score mention).
  - *Restrict* — granular, time-boxed: no media, no video, no friend requests, no queue (shadow-restrict: can queue, matches only other restricted — use sparingly, super-admin visible).
  - *Ban / unban* — immediate: sockets disconnected, queue removed, rooms ended generically, token version bumped (revokes sessions); ban reason internal + generic user-facing copy; duration (24h/7d/30d/permanent).
  - *Tier override* — grant/revoke Pro with expiry + reason (support ≤7 days); writes entitlement override, never edits payment records.
  - *Force step-up* — require age re-attestation / email verification before next queue (FR-07 path).
  - *Reset risk score* — admin+ only, reason required, old score preserved in audit.
  - *Delete / export user data* — GDPR-style fulfilment for support tickets; deletion anonymises per retention policy (FR-05/26), legal-hold check first.

## 7. Live Moderation

### 7.1 Live Rooms list (AD-03)
Real-time table of every active room (stranger + friend + call state): room ID, kind, both actors (alias, age band, country, tier, risk band — band, not raw score, in list view), started, duration, message/media counts, call on/off, flags on either actor, report-in-room indicator. Filters: flagged only, call active, media shared, country, risk band, duration. Sort by risk/duration. Source: Redis room registry (multi-instance truth, docs/02 scaling path) — list updates via `admin:rooms` diff events, not polling. Metadata view needs `live:rooms:read` and is audit-logged at session level (entering the page), not per row.

### 7.2 Room Observer (AD-04) — live chat + media, read-only
- Opens only through break-glass (§7.4). Streams the room's messages/media **as they are sent** (server relays a copy to the admin namespace; observer is never a room member, users see nothing — no typing/presence/read-receipt side effects).
- Shows: full transcript (scrollback from room start, capped), media inline **blurred** (unblur per item = logged action), call state (audio/video on, duration — **never the media stream itself**; observing call content is out of scope and would need separate legal review), risk events as they fire, both actors' mini-profiles with one-click warn/restrict/ban/end-room.
- **Actions from observer:** end room (generic "Chat ended" both sides), remove media (tombstone + purge object + hash retained for evidence), warn/restrict/ban either actor, escalate to report case, extend viewing window (re-state reason).
- Observer auto-closes at window expiry, room end, or admin idle 10min. Multiple moderators may observe one room; each is logged; super-admin dashboard shows who is observing what, live.

### 7.3 Flagged Queue (AD-05) — the moderator work queue
Unified, prioritised inbox merging: severe risk events, user reports, classifier/hash media flags, rapid-behaviour flags, ban-evasion signals. Priority score = severity × recency × repeat-offender; SLA timers per severity (severe: 15min, high: 4h, normal: 24h). Claim/assign (no two mods on one case), keyboard-first triage (`j/k` navigate, `a` action menu, `e` escalate), bulk dismiss for spam waves with sampling safeguard, disposition required to close (action taken / no violation / duplicate / escalated-legal). Queue depth + SLA state feeds dashboard alerts.

### 7.4 Break-glass rules for viewing chats/media (legal/privacy guardrails)
1. Reason required before access: pick from {active report, flagged queue case, severe risk event, legal request, QA sampling (super-admin only)} + optional case/report ID link. No reason → no stream.
2. Time-boxed: 15min window, extendable with re-stated reason; hard cap 2h/room/day/mod without super-admin approval.
3. Audit-before-access: `AdminAuditLog` row (who, room/actors, reason, case link, timestamp, IP) is written and confirmed **before** the first message is relayed; failure to write = no access (fail closed).
4. Media blurred by default everywhere in admin; unblur is per-item, logged, and watermarked with the moderator's ID overlay on the rendered image (leak deterrence).
5. No export/download of chat transcripts or media from observer view. Evidence preservation goes through the legal-hold flow (§8) which packages, hashes, and logs — separate permission (`reports:action` + super-admin approval for bulk).
6. Access is purpose-bound: viewing friend-thread history (not live) requires a linked report/case; random browsing of user history is a dismissible offence, stated in staff onboarding and enforced by audit review (weekly super-admin review of view logs, anomaly alerts: >50 views/day, off-hours viewing, viewing without disposition).
7. Users are told in the privacy policy, in plain language, that trained moderators may review reported/flagged conversations and media for safety. No covert-surveillance positioning, ever.

### 7.5 Media Review grid (AD-06)
All media shared in a window (default: flagged + stranger-room media), newest first, **blurred thumbnails**, metadata chips (sender risk band, room kind, classifier scores, hash-match status). Click → detail (still blurred; unblur logged) with sender/room context and actions: approve, remove (+warn/ban sender), quarantine (block delivery retroactively + purge CDN), escalate-legal. Bulk select with per-item audit entries. Classifier/hash pipeline status shown (docs/01 FR-22); hash-matched suspected CSAM never renders — placeholder + legal workflow only (§7.6).

### 7.6 Suspected CSAM / illegal content pipeline (hard rules)
Hash-match or moderator suspicion → media quarantined instantly, account banned + evidence preserved under legal hold, case escalated to super-admin + designated legal reporter, NCMEC CyberTipline report (US nexus) / local authority per jurisdiction runbook (docs/03 C3, docs/11 compliance). Moderators never download, copy, or forward the material; viewing is minimum-necessary for confirmation only; staff wellbeing protocol (rotation, opt-out, support) is part of the runbook, not an afterthought.

## 8. Reports & Risk Queue Workflow (AD-07)

- Report intake is categorised (underage, harassment, explicit media, spam/scam, other — FR-19) with evidence snapshot (room transcript window + media IDs captured at report time, retained under moderation TTL, legal-hold aware).
- States: `OPEN → TRIAGED → ACTIONED | DISMISSED | ESCALATED`, with assignee, SLA clock, internal notes (never user-visible), linked risk events and prior cases for both actors.
- Anti-brigading (docs/09): report weight by reporter history; mass-report anomalies flagged, not auto-actioned; **no automatic ban from report count alone** (v1's 10-reports-blocks-victim behaviour is removed).
- Reporter feedback: generic outcome notice ("We reviewed your report and took action / no violation found") — no details, no risk info.
- Risk queue: actors crossing thresholds (≥40 restrict, ≥70 step-up, ≥100 block) appear for human review; moderator can confirm, adjust, or clear with reason; threshold values themselves are system knobs (§10.3), changes audit-logged and versioned.

---

## 9. Feature Flags & Plan Entitlements Editor (AD-10) — Free vs Pro, Live

The boss's core ask: **admin decides what is free and what is paid, changes apply live, no deploy.**

### 9.1 Model
Three layers, resolved in this order at runtime (server-side, cached in Redis, ≤5s propagation):
1. **Feature flag** (global): feature on/off for everyone (kill switch), optional % rollout by actor hash, optional schedule (start/end).
2. **Plan entitlement** (per plan: `FREE`, `PRO`, future plans): feature on/off + numeric limits per plan.
3. **Actor override** (per user, from §6 tier override / support grants): time-boxed exceptions.

Resolution result is computed server-side per actor and sent to the client as a capability map in `session:ready` (client hides/disables UI) — **and enforced server-side on every gated action** (client map is UX, server check is truth; a tampered client gains nothing).

### 9.2 Feature catalogue (initial registry — code-registered, admin-configured)
Features must exist in code to be toggled; admin cannot invent features, only configure registered ones. Registry entry: key, name, description, type (`boolean` | `limit` | `enum`), default per plan, safety-locked flag.

| Feature key | Type | Free default | Pro default | Notes |
|---|---|---|---|---|
| `chat.text` | bool | ✓ | ✓ | Core; disabling = maintenance-grade action |
| `chat.photo` + `chat.photo.max_mb` | bool+limit | ✓ 5MB | ✓ 15MB | Enforced at presign (docs/09 upload fixes) |
| `chat.voice_note` + `chat.voice_note.max_sec` | bool+limit | ✓ 60s | ✓ 300s | WhatsApp-grade set (docs/07) |
| `chat.document` + `chat.document.max_mb` | bool+limit | ✗ | ✓ 25MB | |
| `chat.location` | bool | friends-only | friends-only | Safety-gated, never stranger (docs/07) |
| `call.video` / `call.audio` | bool | ✓ | ✓ | Kill switch for abuse waves / TURN cost |
| `call.hd` | bool | ✗ | ✓ | Bitrate ceiling per plan |
| `match.filters.basic` | bool | ✓ | ✓ | Age/gender/country |
| `match.filters.precision` | bool | ✗ | ✓ | Exact age range + city priority |
| `match.priority_boost` | limit (weight) | 0 | 25 | Queue ordering weight (docs/06 matcher) |
| `match.smart_widen` | bool | ✓ | ✓ | |
| `friends.max` | limit | 50 | 500 | |
| `history.retention_days` | limit | 30 | 365 | Friend-thread history |
| `chat.disappearing` | bool | ✗ | ✓ | Friend threads |
| `profile.badge_pro` | bool | ✗ | ✓ | Cosmetic |
| `safety.block` / `safety.report` / `safety.blur_media` / `match.skip` | bool | ✓ | ✓ | **Safety-locked: editor refuses to gate or disable** |

### 9.3 Editor UX & safety rails
- Matrix view: rows = features, columns = plans, cells = toggle/limit input; diff preview before save ("Pro photo limit 15→25MB, affects ~N actives"); save requires reason + step-up auth (§4); every save = new `EntitlementVersion` (immutable) with one-click rollback to any prior version.
- Guardrails: safety-locked features uneditable; turning off a core feature (`chat.text`, `call.video`) requires typing the feature key to confirm + shows blast radius; % rollout + schedule for risky changes; changes propagate via Redis pub/sub, instances ack version, dashboard shows propagation state; in-flight rooms keep the entitlements they started with (no mid-chat feature yank except kill switches, which end gracefully with generic copy).
- Audit: who, when, diff, reason, version IDs — in `AdminAuditLog` + version history page. Entitlement reads are cached; a Redis outage falls back to last-known version in memory, never to "everything free" or "everything Pro".

## 10. Pricing, Payments, System Controls

### 10.1 Pricing editor (AD-11)
- Plans/passes catalogue: PKR prepaid passes (Rs 199/7d, 399/30d, 999/90d per docs/11) + international subscription (docs/10 provider strategy: Safepay/PayFast Pakistan lane, international lane per pre-clearance). Fields: name, plan tier granted, price + currency, duration/interval, trial days, active window, sort order, tax-inclusive flag, provider price IDs per gateway.
- Price changes never mutate existing purchases: new price = new catalogue version; existing subscribers keep their price until renewal policy says otherwise (shown explicitly in editor). Preview of exactly what the Go Pro sheet will render (PKR + USD, Urdu/English copy fields).
- Promo codes: %/fixed, expiry, max redemptions, plan restriction — finance-visible, admin-created, audit-logged.

### 10.2 Payments view (AD-12)
- Transactions ledger (provider, actor, amount, currency, method — JazzCash/Easypaisa/Raast/card/wallet, status, entitlement granted), search by actor/transaction/provider ID, cursor pagination, replica reads.
- Actions: refund (full/partial, reason, dual-control over threshold, entitlement revoke policy picker), dispute/chargeback queue with evidence deadline countdown, manual entitlement grant link (to §6 override), dunning state view, failed-webhook replay (idempotent, docs/10 dedupe).
- Reconciliation status: last run, drift count, link to provider dashboard; revenue reports export (CSV, audit-logged, PII-minimal).

### 10.3 System controls (AD-13)
- **Maintenance mode:** banner + optional full block of new queue joins (existing rooms finish), scheduled windows, message in EN/Urdu/Roman Urdu.
- **Queue pause:** stop new matches (abuse wave / incident) without killing live rooms; auto-resume timer.
- **Announcements:** in-app banner targeting all / guests / Pro / country, with schedule + dismiss rules.
- **Rate-limit knobs:** per-action limits (auth, session mint, queue join, skip, message, upload, friend request, report) — values versioned like entitlements, applied live (docs/03/09 rate-limit fixes become tunable, not hardcoded).
- **Risk thresholds:** restrict/step-up/block cut-offs + behaviour limits, versioned, with warning that lowering block threshold mass-bans (blast-radius preview: actors currently in band).
- **Banned words / patterns:** add/remove risk-engine terms with severity, test-box (paste text → see assessment, admin-only), versioned; changes never retroactively punish.
- **Country/region controls:** block or age-gate-strict list per jurisdiction (legal), applied at session + queue.
- Every control: reason + audit + version + rollback, same rails as §9.3.

## 11. Audit Log (AD-15)

- **Append-only** `AdminAuditLog`: id (time-ordered), timestamp, admin ID + role, action, target type/ID, reason, case link, before/after diff (for config/user actions), IP, user-agent, session ID, result. No update/delete path in code; DB role for the app has `INSERT, SELECT` only on this table; monthly partition + archival to WORM/object-lock storage (docs/06 partitioning), retention ≥24 months (legal to confirm, docs/11 PECA retention).
- **Logged events include:** login/logout/lockout/MFA changes; every mutation (ban, restrict, warn, tier override, refund, feature/pricing/system change, staff/role change); **every sensitive read** (live room observe start/stop, media unblur, PII unmask, risk history view, audit export, user data export); break-glass reasons; failed permission attempts.
- **Review tooling:** filter by admin/action/target/date; "views without disposition" report; per-admin activity summary; anomaly alerts to super-admin (view spikes, off-hours, bulk unblurs); export (CSV/JSON) is itself logged + step-up auth.
- Moderators see their own actions; only auditor + super-admin see everyone's. Audit log is the evidence that §7.4 guardrails are real — if review isn't happening weekly, the feature shouldn't be live.

## 12. Data Model Additions (Prisma, on docs/06 Actor schema)

```prisma
model AdminUser {
  id           String   @id // time-ordered
  email        String   @unique // citext
  passwordHash String   // Argon2id
  role         AdminRole
  mfaSecretEnc String?  // encrypted at rest (KMS/env key), never returned by API
  mfaEnabled   Boolean  @default(false)
  disabledAt   DateTime?
  lastLoginAt  DateTime?
  createdById  String?
  createdAt    DateTime @default(now())
  auditLogs    AdminAuditLog[]
}
enum AdminRole { SUPER_ADMIN ADMIN MODERATOR SUPPORT FINANCE AUDITOR }

model AdminAuditLog {           // append-only, partitioned monthly
  id         String   @id
  adminId    String
  admin      AdminUser @relation(fields: [adminId], references: [id])
  action     String   // e.g. live.observe.start, user.ban, features.update
  targetType String?  // actor | room | media | report | config | staff
  targetId   String?
  reason     String?
  caseId     String?  // report/flag link for break-glass
  diff       Json?    // before/after for config + user actions
  ip         String
  userAgent  String
  createdAt  DateTime @default(now())
  @@index([adminId, createdAt(sort: Desc)])
  @@index([targetType, targetId, createdAt(sort: Desc)])
  @@index([action, createdAt(sort: Desc)])
}

model FeatureFlag {             // global kill switch + rollout
  key         String  @id       // registered in code, e.g. call.video
  enabled     Boolean @default(true)
  rolloutPct  Int     @default(100)
  startsAt    DateTime?
  endsAt      DateTime?
  updatedById String
  updatedAt   DateTime @updatedAt
}

model PlanEntitlement {         // current matrix; history in EntitlementVersion
  plan       String             // FREE | PRO | future
  featureKey String
  enabled    Boolean
  limitValue Int?               // MB, seconds, count, weight — per registry type
  @@id([plan, featureKey])
}

model EntitlementVersion {      // immutable snapshot per save, rollback source
  id          String   @id
  version     Int      @unique
  snapshot    Json     // full flag+entitlement matrix
  reason      String
  createdById String
  createdAt   DateTime @default(now())
}

model PricePlan {               // catalogue (docs/10/11)
  id            String  @id
  code          String  @unique // pro_pk_30d, pro_intl_monthly
  name          String
  tierGranted   String  // PRO
  currency      String  // PKR | USD
  amountMinor   Int     // paisa/cents — never floats
  durationDays  Int?    // prepaid pass
  interval      String? // month | year (subscription)
  trialDays     Int     @default(0)
  providerIds   Json    // { safepay: "...", payfast: "...", stripe: "..." }
  active        Boolean @default(true)
  sortOrder     Int     @default(0)
  version       Int     @default(1)
  createdAt     DateTime @default(now())
  updatedAt     DateTime @updatedAt
}

model SystemConfig {            // versioned knobs: maintenance, queue pause,
  key         String  @id       // announcements, rate limits, risk thresholds,
  value       Json              // banned words, region controls
  version     Int
  updatedById String
  updatedAt   DateTime @updatedAt
}

model ModerationCase {          // unifies reports + flags into work queue
  id          String   @id
  source      String   // REPORT | RISK | CLASSIFIER | HASH | EVASION
  category    String   // underage | harassment | explicit_media | spam | other
  severity    Int      // 1..4
  status      String   // OPEN | TRIAGED | ACTIONED | DISMISSED | ESCALATED
  reporterId  String?
  targetActorId String
  roomId      String?
  evidence    Json?    // snapshot refs (message/media IDs), legal-hold aware
  assigneeId  String?
  disposition String?
  slaDueAt    DateTime
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  @@index([status, severity, createdAt])
  @@index([targetActorId, createdAt(sort: Desc)])
  @@index([assigneeId, status])
}
```
Plus (from docs/06/10, referenced not duplicated): unified `Actor` (+ `restrictedUntil`, `restrictionFlags Json`, `tokenVersion`), `ProcessedWebhookEvent`/billing event dedupe, provider-neutral `Subscription` + `Invoice` mirror, `Message` partitioned with `type/replyToId/editedAt/deletedAt`, media/attachment table with `quarantinedAt`, `removedAt`, classifier scores, hash-match status. Admin reads hit the replica; audit + config writes hit primary.

## 13. API Routes & Socket Events

### 13.1 REST (`/api/admin/*`, staff session + permission middleware on every route)
```
POST   /api/admin/auth/login | /logout | /mfa/verify | /mfa/enroll
GET    /api/admin/metrics/summary | /metrics/timeseries?metric=&range=
GET    /api/admin/live/rooms?filter=&cursor=
POST   /api/admin/live/rooms/:roomId/observe        {reason, caseId} -> {observeToken, expiresAt}
POST   /api/admin/live/rooms/:roomId/end            {reason}
GET    /api/admin/moderation/queue?status=&severity=&cursor=
POST   /api/admin/moderation/cases/:id/claim|assign|disposition|escalate
GET    /api/admin/media?filter=&cursor=             (blurred thumbs + metadata)
POST   /api/admin/media/:id/unblur | /remove | /quarantine | /approve
GET    /api/admin/reports?status=&category=&cursor=
GET    /api/admin/users?query=&filters=&cursor=
GET    /api/admin/users/:actorId                    (masked per role)
POST   /api/admin/users/:actorId/warn|restrict|ban|unban|tier-override|force-stepup|reset-risk
POST   /api/admin/users/:actorId/export | /delete   (legal-hold checked)
GET    /api/admin/features                          (registry + matrix + version)
PUT    /api/admin/features                          {diff, reason} -> new version
POST   /api/admin/features/rollback                 {version, reason}
GET    /api/admin/pricing | PUT /api/admin/pricing/:code | POST /api/admin/promos
GET    /api/admin/payments?cursor= | POST /api/admin/payments/:id/refund
GET    /api/admin/payments/disputes | POST /api/admin/payments/webhooks/:id/replay
GET    /api/admin/system | PUT /api/admin/system/:key {value, reason}
GET    /api/admin/staff | POST /api/admin/staff/invite | PATCH /api/admin/staff/:id
GET    /api/admin/audit?admin=&action=&target=&range=&cursor= | GET /api/admin/audit/export
```
All list endpoints: cursor pagination, allowlisted response fields, replica reads. All mutations: CSRF token, reason required where §6–§10 say so, audit row in the same transaction as the change (config/user actions) or before access (observe/unblur/unmask).

### 13.2 Socket namespace `/admin` (staff-session auth in handshake, permission per event)
```
server -> admin:  admin:metrics        (2s tick: online/queue/rooms/matches/reports/revenue)
                  admin:rooms          (diff: room started/ended/flagged/call state)
                  admin:queue:flag     (new flagged case, severity)
                  admin:alert          (threshold/break-glass/lockout alerts)
                  admin:observe:message|media|risk|ended   (only to the observing admin's socket, only within break-glass window)
                  admin:config:version (entitlement/system version changed — admin UIs refresh)
server -> app:    config:version       (internal Redis pub/sub -> instances reload flags/entitlements/knobs ≤5s; capability map re-sent on next session:ready / pushed as entitlements:updated)
```
Admin sockets never join user rooms; observe relay is a server-side copy with its own authorisation check per message batch (window expiry enforced mid-stream). Admin namespace has separate rate limits and payload caps; a compromised moderator socket cannot emit user events.

## 14. Acceptance Criteria & Build Order

**Acceptance (each page, CEO/PM sign-off per docs/01 waterfall):**
- RBAC: every route/event denied for roles without permission (automated matrix test); non-staff get 404 on `/admin*`; MFA enforced for privileged roles; IP allowlist works when set.
- Live: room appears in AD-03 ≤2s after match; observer sees message ≤1s after send; users see zero observer side-effects; window expiry cuts stream; audit row exists before first relayed message (test asserts ordering).
- No-leaks: admin payload allowlist test; risk score absent from every user-facing payload (docs/09 checklist re-run); media blurred by default in every admin view; unblur/unmask/observe each produce audit rows.
- Features/plans: toggle Pro photo limit in AD-10 → new presign enforces it ≤5s on all instances, no deploy; rollback restores; safety-locked features refuse edits; server enforces even with tampered client capability map.
- Pricing/payments: PKR pass price change renders in Go Pro sheet; existing purchases unaffected; refund dual-control triggers over threshold; webhook replay is idempotent.
- System: maintenance mode blocks new queue joins, live rooms finish; queue pause/resume; banned-word addition flags new messages only; rate-limit knob change applies live.
- Audit: every action in §11 produces a row; audit table rejects UPDATE/DELETE at DB-role level; weekly review report generates.
- Performance: dashboard tick ≤2s at 10k concurrent (docs/06 launch target); admin list p95 ≤500ms on replica; admin load never degrades user p95 (load test with admin observers active).

**Build order (waterfall within admin):**
1. Staff auth + RBAC + audit log foundation (nothing else ships without it)
2. Dashboard metrics + live rooms metadata (read-only)
3. Reports/flagged queue + user 360 + warn/restrict/ban
4. Break-glass observer + media review (guardrails §7.4/7.6 first, UI second)
5. Feature/entitlement editor + capability enforcement
6. Pricing + payments view
7. System controls
8. Staff management + audit review tooling + anomaly alerts

**Open decisions for CEO:** moderator staffing/coverage hours (SLA realism), whether support gets tier-override at all, refund dual-control threshold, audit retention period with legal, IP allowlist on/off at launch, QA-sampling break-glass (recommend: off until T&S lead hired).
