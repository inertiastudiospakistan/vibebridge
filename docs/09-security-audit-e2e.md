# VibeBridge — End-to-End Security Audit (NO LEAKS)

**Role:** End-to-End Security Auditor, reporting to CEO · **Date:** 24 Dec 2026
**Scope:** whole codebase `~/workspace/vibebridge`, the shipped zip, every client-bound payload.
**Method:** read `docs/03-security.md` first, then verified each area with commands (grep scans,
zip listing, payload enumeration from source, `npm audit` attempt). No code was edited.

**Verdict in one line:** No real secrets are committed and risk scores genuinely never reach
clients — but there are **4 leak paths that break "no leaks" in production today**: a forgeable
default session secret, static TURN credentials served to unauthenticated callers, arbitrary
external image URLs that harvest partner IPs, and public photo URLs with EXIF/GPS intact.
Plus a 30-day token in `localStorage` and an infra-revealing health endpoint.

---

## 1. Secrets scan — evidence

Commands run: pattern grep for `sk_live|sk_test|AKIA…|BEGIN…|api_key=|secret="…"|password="…"|Bearer …`
over `src server.ts prisma scripts docker-compose.yml .env.example package.json`;
`unzip -l ../your_files/vibebridge.zip`; `ls -la .env*`.

| Check | Result |
|---|---|
| Real API keys / private keys in source | **None found.** Only hit: `scripts/verify-live.mjs:61` test password `"password123"` for a throwaway verify account — harmless, but remove/rotate pattern in prod scripts. |
| `.env` files | Only `.env.example` exists. No `.env`/`.env.local` in tree or zip. `.gitignore` covers `.env`, `.env.local`, `node_modules/`, `.next/`, `public/uploads/*`, `*.log`. |
| Zip contents | Zip contains `.env.example`, source, `public/uploads/.gitkeep` only — no uploaded photos, no `.next`, no keys. Clean. |
| **Hardcoded fallback secret** | 🔴 `src/lib/tokens.ts:11` — `SESSION_SECRET || "vibebridge-dev-secret-change-in-production"`. Ships in zip/source; anyone can forge any actor's token if prod env is missing. **This is the #1 leak: total identity leak.** |
| Hardcoded TURN credential | 🔴 `docker-compose.yml:25` static coturn user/password (also in comment line 5). Committed credential = public credential. |
| Default DB creds | 🟠 `docker-compose.yml` / `.env.example` ship `postgres:postgres` examples — fine as examples, dangerous if copied to prod (ports published). |
| Demo flag shipped on | 🟠 `.env.example:31` `ALLOW_DEMO_BILLING=true`; README instructs running it. Copy-paste into prod = free Pro + demo accounts. |
| Client bundle env | Only `NEXT_PUBLIC_APP_URL` is public (socket CORS `socketServer.ts:42`, checkout redirect). No secret is `NEXT_PUBLIC_*`. No `.map` source maps found in `.next`. |

## 2. Data-leak audit — every field sent to clients

Enumerated from all `socket.emit`/`emitToActor` sites (`socketServer.ts`, 30 call sites) and all
`NextResponse.json` sites (38 across 9 routes).

**Clean (verified):**
- `publicActor()` (`src/lib/auth.ts:36-44`) returns only `actorId, kind, email(own), profile, tier`
  — `riskScore`/`blocked` explicitly excluded. Grep of client code: zero `riskScore` references.
- `partnerView()` (`socketServer.ts:52-63`): `actorId, alias, age, gender, country, city, tier, online`
  — no email, no IP, no risk. (Age/city exactness is a privacy *choice* to revisit, see §9.)
- `friendsState`: friends' `actorId/alias/country/city/online` + own requests only.
- Errors are generic strings everywhere (`"Chat ended"`, `"That image could not be sent."`);
  no stack traces, no `error.message` from server internals in any API/socket payload.
- Logs: only 7 `console.*` sites, all boot/mode messages; **no message text, tokens, or emails logged.**
  (Redis error message logged at `src/lib/redis.ts:67` — could include host in connection errors; minor.)
- No raw SQL (`queryRaw`/`executeRaw` grep: none), no `child_process`, no SSRF fetch of user URLs server-side.

**Leaks found:**
| # | Leak | Evidence | Severity |
|---|---|---|---|
| L1 | Static TURN username+credential to **unauthenticated** callers, and to every guest in session/match payloads | `src/app/api/ice/route.ts:5` (no auth), `session/route.ts:19`, `socketServer.ts:150,189-196,373,383` via `getIceServers()` `turnConfig.ts` | 🔴 Critical — free open relay on your bill, abuse from your IPs |
| L2 | Infra mode disclosure: database/queue/uploads/billing real-vs-fallback + server time, unauthenticated | `src/app/api/health/route.ts:6-14` | 🟠 High recon value: tells attacker demo billing/memory mode is live |
| L3 | Own email embedded in token payload (base64, readable by anyone holding token; token also in localStorage) | `auth.ts:22`, `tokens.ts:18-24`, `page.tsx:77-83,255` | 🟠 Medium — email + 30-day bearer together |
| L4 | Queue position + widen stage broadcast each sweep | `socketServer.ts:157-160` | 🟡 Low — reveals queue size/activity timing to queued guests |
| L5 | Presence: real-time online/offline pushes to all friends; exact age+city to strangers | `socketServer.ts:200,441`, `partnerView` | 🟡 Medium privacy — stalking/targeting signal |
| L6 | Presign response reveals storage mode (`s3` vs `local`) | `presign/route.ts:40,44-48` | 🟡 Low recon |
| L7 | Account enumeration: 409 "email already has an account" | `optional-signup/route.ts:61` | 🟡 Medium |
| L8 | `relayCall` spreads arbitrary client payload to partner | `socketServer.ts:394` | 🟠 Medium — field spoofing / payload smuggling into partner client |

## 3. Auth / session

- 🔴 Forgery via default secret (above). Token = HMAC-SHA256, timing-safe verify (`tokens.ts:28-40`) — sound *if* secret is real.
- 🟠 30-day expiry, **no revocation, no logout, no rotation** on signup/signin/upgrade; `sub`-only lookup (`auth.ts`, socket auth `socketServer.ts:168-180`).
- 🟠 Token duplicated into `localStorage` (`page.tsx:77,83,206,255,270,290,309,332`) defeating HttpOnly cookie; any XSS/extension = 30-day impersonation.
- 🟠 Socket auth silently mints a **new anonymous actor** on missing/invalid token (`socketServer.ts:174`) — ban evasion + identity reset, score 0.
- Cookie flags: HttpOnly ✓, SameSite=Lax ✓, Secure only in production (`auth.ts:25-33`) — acceptable, but no `__Host-` prefix, path `/`.
- Fixation: guest→account keeps same actorId by design (friends carry over) — but old guest tokens remain valid after upgrade; rotate on privilege change.
- Passwords: scrypt+salt, timing-safe (`tokens.ts:42-55`); sync scrypt blocks event loop; no length cap (CPU DoS), 8-char min, no breached-password check, sign-in timing oracle (no dummy verify), demo password via `Math.random()` (`optional-signup/route.ts:27`).

## 4. Injection / XSS / CSRF / SSRF / traversal

- XSS: **no** `dangerouslySetInnerHTML`/`innerHTML`/`eval` anywhere (grep: NONE); React escapes alias/city/message. Residual risk = external image URL (below) + no CSP backstop (`next.config.ts` has no headers at all; `images.remotePatterns` allows any http/https host).
- SQLi: none — Prisma parameterized, no raw queries.
- CSRF: SameSite=Lax mitigates classic form CSRF; **no Origin check** on state-changing POSTs (billing, signup, presign, friends). Socket CORS reflects any origin with credentials when `NEXT_PUBLIC_APP_URL` unset (`socketServer.ts:42`) 🔴.
- SSRF: server never fetches user URLs. But 🟠 **client-side SSRF-by-proxy**: `isSafeImageUrl` accepts any http(s) URL (`src/lib/uploads.ts:28-36`), so a stranger's tracking-pixel image harvests partner IP/UA on render and hotlinks unscanned content.
- Path traversal: local upload is safe — `path.basename` + strict `img_*.jpg|png|webp` regex (`uploads/local/route.ts:12-15`). But route stays enabled in prod without S3, buffers whole body before size check (`:20-23`) = memory DoS, trusts Content-Type, no magic-byte check.

## 5. Dependency audit

`npm audit` **could not run in this environment**: registry policy returns
`403 Forbidden - POST https://registry.npmjs.org/-/npm/v1/security/audits/quick - policy_denied`.
So dependency CVE status is **unverified, not clean** — CEO must run `npm audit` (or Dependabot/
Snyk) from an unrestricted network before launch and in CI. Inventory: 191 top-level `node_modules`,
337 lockfile packages; direct deps are current-major (next ^15.3.2, react ^19.1.0, socket.io ^4.8.1,
prisma/@prisma/client ^6.8.0, stripe ^18.1.0, ioredis ^5.6.1). No lockfile-integrity or SBOM process exists yet.

## 6. WebRTC IP leak / TURN abuse

- 🔴 TURN static creds to unauthenticated callers (L1) — relay abuse + cost exhaustion.
- 🟠 Direct P2P exposes peer public IP (host/srflx candidates) to strangers; no `iceTransportPolicy:"relay"` option in `useWebRTC.ts`. Stranger phase should be relay-only.
- Recording/screenshot by partner: technically unpreventable — must be disclosed in UI/safety copy.

## 7. Stripe / billing

- Signature verification present when secret configured ✓. But: no `payment_status` check on
  `checkout.session.completed`; trusts `client_reference_id`/`metadata.actorId`;
  `subscription.updated/deleted` read `metadata.actorId` that checkout never sets on the
  subscription → **cancellations silently never downgrade** (entitlement leak, revenue);
  no event-id idempotency; webhook accepts unsigned JSON in non-production (by design, must
  fail closed in prod — it does return 503 in prod without secrets ✓).
- Demo checkout grants Pro to any guest when flag on (`checkout/route.ts:31-39`) — combined with
  `.env.example` shipping the flag true, this is a copy-paste entitlement leak.

## 8. Rate-limit / DoS surface

No rate limiting anywhere (verified: no limiter code in repo): sign-in brute force, guest-session
minting, socket connect + per-event floods (typing/ICE relay unthrottled), friend/report spam
(10 guest reports = victim permanently blocked, `socketServer.ts` report handler +10 each, no dedupe),
presign/upload quotas absent, checkout creation, sync-scrypt CPU, O(n²) matching sweep every 4s,
no `maxHttpBufferSize`, no per-IP/actor connection caps, whole-file upload buffering.
Report/friend/block accept arbitrary target actorIds, not just current partner; REST friend route
skips the risk-restriction check the socket path applies.

## 9. Privacy / minors-safety leak paths

- 🔴 Photos: public permanent URLs (local `/public/uploads` or public S3), **EXIF/GPS intact**,
  no decode/re-encode, no magic-byte validation, no hash/classifier scan before delivery,
  no signed-GET authorization, no expiry/deletion. A shared photo can dox its sender's home.
- 🔴 Age assurance: self-declared age clamped to ≥18 only; risk engine is reactive text scoring,
  blind to photos/video, no human review queue, no CSAM hash-matching, no NCMEC reporting runbook,
  step-up state (≥70) has no flow behind it.
- 🟠 "Ephemeral" stranger chats persisted forever (same store as friend threads), no retention TTL,
  no account deletion/export — breach impact + GDPR/CCPA exposure, contradicts product promise.
- 🟡 Exact age + city + live presence to strangers/friends (L5); consider age bands, region-only
  for strangers, invisible mode.
- Logs are clean of message text/tokens today — keep it that way with a logging policy + redaction
  before adding observability (docs/05), or the fix becomes the leak.

## 10. NO-LEAKS acceptance checklist (CEO-verifiable after fixes)

- [ ] Prod boot **refuses** to start without strong `SESSION_SECRET` (≥32 random bytes), real DB/Redis, demo flags off — test: unset secret, boot fails.
- [ ] `grep -r "vibebridge-dev-secret\|vibebridge-turn-secret" src docker-compose.yml` returns nothing; `.env.example` has `ALLOW_DEMO_BILLING=false`/absent.
- [ ] `curl /api/ice` unauthenticated → 401; TURN creds are ephemeral (HMAC, minutes TTL), issued only in active call.
- [ ] `curl /api/health` unauthenticated → only `{ok:true}` (modes moved behind auth/internal).
- [ ] Token not in `localStorage` (devtools check); cookie HttpOnly+Secure+SameSite; logout revokes server-side; old token rejected after signup/signin rotation.
- [ ] Forged token (signed with old default secret) rejected on API + socket; invalid socket token does **not** mint a fresh actor silently in prod.
- [ ] External imageUrl (`https://example.com/x.png`) in `chat:send` rejected; only server-issued upload IDs render.
- [ ] Uploaded photo re-encoded server-side: EXIF/GPS stripped (verify with exiftool), magic bytes checked, private bucket + signed expiring GET; direct public URL 403s.
- [ ] Socket CORS allowlist: credentialed connect from foreign origin rejected; state-changing POSTs check Origin.
- [ ] Security headers present: CSP, HSTS, nosniff, frame-ancestors (verify via curl -I).
- [ ] Rate limits proven: sign-in lockout after N failures; guest minting, socket events, reports, presigns throttled per IP+actor; 10-report brigade does not block victim.
- [ ] Stripe: cancelled subscription downgrades within one webhook; unpaid checkout grants nothing; replayed webhook event is a no-op.
- [ ] WebRTC stranger calls relay-only: partner cannot see your IP (verify candidate types in chrome://webrtc-internals).
- [ ] Stranger-chat rows purged after retention window; account deletion + export work end-to-end.
- [ ] `npm audit` (unrestricted network) clean or every finding triaged; CI runs it + secret scanning on every PR.
- [ ] Logs contain no message text, tokens, emails, or risk scores (grep a day of logs); risk score absent from every client payload (contract test).
