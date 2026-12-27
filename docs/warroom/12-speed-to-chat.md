# NextRando — Speed to Chat: zero bottlenecks (27 Dec 2026)

User order: "how to put a new user in chats as soon as possible.. like seconds" + "no bottle necks".
Target: new user in a chat <10s warm, <3 taps. UX team: onboarding, matchmaking/liquidity, mobile, trust/safety.

## Measured before (local prod, Playwright scripted, VM CPU — pessimistic)
| Flow | Hero visible | Age done | Start tap | Matched | Wait after tap |
|---|---|---|---|---|---|
| Desktop new | 1.1s | 3.3–4.3s (scripted DOB; real mobile DOB picker 15–40s, 6–10 interactions) | ~4.5s | 9.0–11.3s | 4.5–6.5s |
| Mobile new | 1.2s | 3.3s scripted | 3.6s | 9.8s | 6.3s |
| Mobile returning | 1.2s | — | 2.8s | 9.0s | 6.3s |
Prod warm curl: `/` TTFB 1.08s, `/api/session` 1.16s (VM→Render proxy included).

Bottlenecks found: (1) native DOB date picker opening on today, navigate back 18+ years; (2) verify dumped user back home to hunt Start again; (3) 17 optional controls before Start, none marked optional, Start at y≈738/844 mobile; (4) bot fill delay 6s = most of wait; (5) Any-mode group join held 2.5s; (6) Start silently dead if socket not ready (session→socket serial); (7) InstallPrompt at 2.5s stacked over age gate; (8) landing CTAs went to home form, not into queue; (9) profile reset to Guest/21 every return; (10) age gate client-only cosmetic, remembered forever.

## Shipped
1. **Age gate = birth year + attestation merged into Start.** 4-digit numeric year, button "I'm 18+ — Start chatting" validates, records attestation, auto-joins queue. No DOB picker, no second hunt. Birth year not stored. Typo path: one correction before block. Re-attest after 30 days (shared-device hole). **Server-enforced:** `queue:join`/`group:create` rejected without `ageAttested:true` — UI bypass no longer queues. Honest limit: still self-declared (DOB was too); real age assurance is a vendor/legal decision per market, not a form field.
2. **Bot fill 6s → 2.5s** default (`BOTS_FILL_DELAY_MS`), human-first unchanged, bots labelled. Any-mode open-group join 2.5s → 0.8s.
3. **Zero dead taps:** Start tap / age confirm / `?start=any|solo|rooms` deep link sets pending intent, fires the instant session+socket+age ready. Button shows "Connecting…" instead of pretending.
4. **Mobile:** preferences collapsed behind "Preferences — optional, defaults match fastest" (desktop unchanged), sticky bottom Start bar on idle, Start in card above fold.
5. **Install prompt** only after first chat (`vibebridge_chatted`), never over gate/acquisition.
6. **Landing CTAs deep-link** `/?start=any` — SEO/social click goes straight to queue after age confirm.
7. **Profile persists** locally (alias/gender/mood/country/city/age) — returning user is themselves, one tap.

## Measured after (local prod, scripted)
- Mobile new: age tap → matched ≈2.7–3.0s (bot fill 2.5s dominates, by design for human-first).
- Mobile returning sticky tap while "Connecting…": pending intent fired, matched ≈3.0s after tap.
- Deep link `/?start=rooms` returning: matched 7.8s from navigation incl. VM-slow hero 2.0s; queue wait itself ~2.7s.
- Taps: new = year (4 keys) + 1 tap. Returning = 1 tap. Deep-link returning = 0 taps.
- Tests 79/79, typecheck + prod build clean. Screenshots: `your_files/nextrando-ui/speed-*.png` viewed desktop+mobile.

## Not done / cannot remove free
- **Render free cold start** (~1 min after 15 min idle): exact fix = Render Starter ~$7/mo always-on, or keep-warm ping every 10 min from free cron (UptimeRobot/cron-job.org hitting `/api/health`) — free workaround, uses free instance hours (750/mo ≈ one service 24/7, fits). Static shell/CDN would not fix socket cold start. Recommend keep-warm now, Starter when traffic/revenue.
- **Instant bot (0s) rejected:** suppresses human liquidity, bot share →100%, users learn it's bots. 2.5s is the human-first window; revisit taper as humans grow (doc 04 §7).
- **Session→socket serial** kept: parallel socket would create a second anon actor and split identity/friends. Pending-intent removes the user-visible cost instead.
- **First-message composer:** already one tap, icebreaker drops in; opener chips remain a later test (doc 04 T4).
