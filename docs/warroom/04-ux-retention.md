# NextRando — UX Enhancement + Customer Retention Plan

> **Rebrand note (26 Dec 2026):** product renamed VibeBridge → **NextRando** (domain `nextrando.chat` locked, not yet bought). Historical references below updated to the new name; live URL/repo unchanged until the domain is bought.

**Role:** UX Enhancement + Customer Retention director
**Product audited:** live build / repo at `~/workspace/nextrando` — `src/app/page.tsx`, `src/components/{Header,Sidebar,ChatStage,Modals,FunPicker,InstallPrompt,i18n}.tsx/ts`, `src/lib/{bots,funData,types}.ts`, `src/server/socketServer.ts`, `public/sw.js`, `src/app/manifest.ts`, `src/app/globals.css`
**Audience:** international, English-first, 18+. **Budget:** near-zero. **No code changed by this document** — §11 is the implementer list, split MUST-NOW / LATER.

---

## 0. Verdict in one page

NextRando does not have a features problem. It has a **sequence** problem and a **memory** problem.

1. **Sequence:** a first-time visitor meets, in order, an age-gate modal over a blurred hero, then a form with alias + age + gender (4 chips) + mood (7 chips) + country + city + 3 match modes + two competing CTAs (Start Chat / Create a group room) + Match preferences, plus a header with Sign in / Go Pro / Friends, plus a PWA install card 2.5s after load. The product promise is "someone new is one tap away." The first screen asks for ~10 decisions before that tap. Every decision that is not required to produce a first good conversation is activation tax.
2. **Memory:** the things that could bring a user back — friends, saved groups, passport, daily quest — are either buried (Add Friend is hidden on mobile, `hidden sm:block` in `ChatStage.tsx`; it lives only in the ⋮ menu), ephemeral (Save squad closes the door and befriends members, but there is no saved-groups list to return to), or localStorage-only (passport + quest in `page.tsx`, wiped by a browser reset, invisible until already earned). There is no unread count, no last-message preview in the Friends drawer, no streak, no notification path at all (service worker has no `push` handler), and no analytics events anywhere in `src/` — so today we cannot even measure the funnel we need to fix. Admin metrics are live-only: online, in-queue, matches/min, messages/min, open reports.

The retention thesis for random chat is not "more fun features." The fun pack (stickers/GIFs/polls/RPS/this-or-that/soundboard/doodle/themes/vanishing/ink/effects) is already deep. The thesis is:

> **Convert a disposable stranger into a named, reachable person (friend or saved room) before the session ends, then give that relationship a reason and a channel to resume tomorrow.**

Everything below serves that sentence. Bots are the bridge across the cold-start liquidity gap, not the destination: they guarantee a first conversation, but a user whose only "friends" are AI companions has no social graph pulling them back, and will churn the moment the template engine repeats itself. Bot share must be a managed, declining metric with explicit taper thresholds (§7).

**North star (proposed):** *Meaningful conversations per week* — conversations with ≥6 messages, both sides speaking, ≥2 minutes, no report/block — reported split human↔human vs human↔bot, with human share as a guardrail that must rise. Full KPI spec in §9.

---

## 1. What the product actually is today (grounding)

So the plan argues with the real build, not a strawman:

- **Landing (`page.tsx` idle state):** light hero, "Someone new is one tap away," profile card (alias default `Guest`, age default 21, gender chips Any/Male/Female/Non-binary, mood chips, country select of 27 countries, city free-text with a Pakistan-only datalist `PK_CITIES`), mode segmented control 🎲 Any / 💬 1-on-1 / 👥 Rooms, 60px Start Chat, secondary Create a group room, Match preferences link, trust row (18+ moderated / No sign-up / Skip anytime), and a decorative mock chat (AmberFox24, Lahore ↔ Bahawalpur) on the right.
- **Age gate (`Modals.tsx` AgeGateModal):** full-screen modal on first visit (`ageVerified === false`), date-of-birth `<input type="date">`, stored as `vibebridge_age_verified=1` in localStorage; under-18 → blocked screen. Hero is visible-but-blurred behind it.
- **Session:** anonymous actor issued automatically (`/api/session`, cookie), optional email+password account keeps the same actorId so friends carry over. Account creation triggers a full page reload (`applySession`).
- **Matching (`socketServer.ts`):** queue checked every 4s; human–human first; Smart Widen relaxes filters at ~8s/18s/30s; **disclosed AI bot fill after 6s** (`BOTS_FILL_DELAY_MS` default 6000) for 1-on-1; Rooms mode joins an open group after 2.5s in Any mode, or creates a room seeded with **3 bots** after the fill delay; group cap 6. Icebreaker prompt auto-drops ~0.9–1.2s into a match.
- **Bots (`bots.ts`):** 28 personas, template engine (no LLM), per-session memory (name/city/likes), disclosed three ways — `✦ AI companion` badge in header/sidebar/friends, system disclosure line, truthful answer when asked. Bots never send photos, deflect explicit content, auto-accept friend requests, decline calls, leave after 5 min idle.
- **Chat (`ChatStage.tsx`):** WhatsApp-grade surface — replies, reactions, edit/delete/star/pin/forward, search, voice notes with speed control, blurred non-friend photos (tap to reveal), files, location share, 1:1 WebRTC video, typing indicator + optional typing preview, read ticks, one tabbed FunPicker (+ menu: prompt/poll/this-or-that/RPS/photo/voice/document/location/doodle/confetti/theme/vanishing/ink/save-moment), skip sheet with vibe tags + skip reasons + Undo Next.
- **Friends:** request/accept, persistent thread with history, presence dots, header badge for incoming requests. Drawer lists alias + city/country + online dot only — no unread, no last message, no last-active.
- **Groups:** open/closed door, pull-random, vote-kick, member list with AI badges, Save squad (closes door, befriends members). Room name/topic for user-created rooms is hard-coded ("Random room" / "Drop in, say hi, be kind"); auto-created rooms get a topic from a fixed list with a Desi tilt ("Desi adda", "Chai pe charcha").
- **Gamification:** passport stamp when a ≥2-min chat ends with a partner country; daily quest line (5 chats = quest) — both localStorage, shown as one small line in the hero card only after progress exists. Karma from vibe tags shown in partner header.
- **PWA:** manifest + icons + shortcuts (`?mode=solo`, `?mode=rooms`), service worker precaches shell, offline page; InstallPrompt card after 2.5s (Chromium `beforeinstallprompt`; iOS Share→Add to Home Screen instructions), 14-day dismissal snooze, hidden during a chat. **No Web Push**: no `push`/`notificationclick` handler in `sw.js`, no subscription flow.
- **i18n:** EN / Roman Urdu / Urdu strings for core chrome only (`i18n.ts`, ~45 keys); large parts of ChatStage, group UI, skip sheet, waiting screen and modals are hard-coded English. Language selector hidden below `sm`. RTL only for Urdu.
- **Safety UX:** report/block in ⋮ menu (report reason hard-coded `"reported from chat"`), blurred photos, silent server-side risk scoring, Safety page linked in header on `lg` only.
- **Analytics:** none. No event taxonomy, no funnel, no cohort retention measurement. This is the single biggest blocker to every claim in this document being verified.

---

## 2. Activation funnel — definition, current leaks, fixes

### 2.1 Funnel definition (instrument exactly this)

| # | Step | Event | Definition |
|---|------|-------|------------|
| 0 | Land | `landing_view` | First paint of `/` (or SEO landing → `/`), with referrer/UTM, device class, new vs returning actor |
| 1 | Age gate shown | `age_gate_view` | Modal rendered (new actors only) |
| 2 | Age gate passed | `age_gate_pass` | DOB ≥18 submitted; also record time-to-pass and abandonment |
| 3 | Start intent | `queue_join` | Start Chat / Find a room / Create room tapped, with mode |
| 4 | First match | `match_found` | With wait ms, kind (stranger/group/friend), partner type (human/bot), filters widened stage |
| 5 | First message sent | `first_message_sent` | User sends anything (text/sticker/poll) in first match |
| 6 | Two-way conversation | `conversation_two_way` | Both sides ≥2 messages |
| 7 | **Activated** | `activated` | ≥6 messages total, both sides speak, ≥2 min, no report/block — in first session |
| 8 | Kept someone | `friend_request_sent` / `group_saved` | The retention hinge (§5) |
| 9 | Returned | `session_start` D1/D7/D30 | Same actorId, any meaningful action |

Activation is deliberately **not** "matched" (bots make matching ~100%, a vanity metric) and not "sent one message" (too weak to predict return). It is a conversation that felt like talking to someone.

### 2.2 Leak-by-leak audit

**Land → age gate.** The gate fires before the user has seen any value, over a blurred hero they cannot read. DOB date-pickers are the highest-friction age input on mobile (scroll wheels / typed segments, locale format confusion — MM/DD vs DD/MM for an international audience is a real error source). There is no privacy line ("we don't store your date of birth" — true today, since only a `1` flag is stored; say so). There is also a duplicated age field: gate DOB, then hero age input pre-filled 21, then sidebar age. Three ages, one user.
*Fix (must-now):* keep the gate (18+ is non-negotiable, legally and for trust) but make it one thumb-friendly step: year-first segmented input or "I am 18 or older" + birth-year select, one line of why + privacy, and pre-fill the hero age from the gate so it is never asked twice. Test DOB vs attestation+year (§10, T1) — attestation must remain legally sufficient for target markets; that is a compliance check, not a UX preference. Never A/B away the gate itself.

**Age gate → Start.** The hero card is a settings form wearing a landing page's clothes. Alias "Guest", age, gender, mood, country, city, mode, two CTAs. For an international English-first audience, the Pakistan-only city datalist and Lahore/Bahawalpur mock chat signal "this is not for me" to everyone else — the mock chat is the most-read element on the page and it localizes the product to one country. "Create a group room" as a co-equal second CTA splits intent before the user knows what a room feels like.
*Fix (must-now):* default everything, ask almost nothing. Alias auto-generated friendly name (editable inline, not a form field), age carried from gate, gender/mood/country/city collapsed under "Match preferences" (already exists as a modal), mode defaulting to Any with the segmented control kept (it is the product's differentiator) but visually subordinate to one primary CTA. Demote Create-room to a text link under the CTA ("or start your own room"). Replace mock-chat names/cities with rotating international pairs or a neutral pair; keep the "stranger → friend" story, it is the right story. Add one honest liquidity line only when true (e.g. "people are chatting now" driven by real presence, never a fake counter — fake counters are category poison, see §8).

**Start → first match.** With 6s bot fill, wait is short but the waiting screen spends it badly: "Queue position 1 — hang tight, this usually takes a few seconds" is meaningless when position doesn't predict anything, and after a skip the vibe-tag sheet competes with the search animation. There is no expectation-setting that the first match may be an AI companion, so disclosure lands as a surprise in-chat rather than a known feature.
*Fix:* waiting screen teaches one thing per wait (rotate: "✦ AI companions keep rooms alive while people arrive — they're always labelled", "Tap + for polls and games", "Add Friend keeps a good chat"), shows elapsed honesty instead of queue position, and keeps Stop + mode-switch reachable. Skip sheet: keep, but auto-dismiss on match and never block the composer (already true — verify focus).

**Match → first message.** Empty state is "Say hi to {alias}" plus a paragraph. The auto-icebreaker helps, but the user still faces a blank composer and a partner header where **Video Call is the most prominent action** — the highest-intimacy, highest-risk action, offered before a single word, in a category where unsolicited video is a top churn/abuse vector. Add Friend, the retention action, is invisible on mobile.
*Fix (must-now):* three one-tap opener chips above the composer for the first match only (drawn from icebreakers, localized later), partner card line that gives a hook (mood/country/karma already there — add "why you matched" when filters actually matched), demote Video Call into the ⋮ menu or a secondary icon until ≥10 messages exchanged or friend status, and surface Add Friend on mobile as a compact pill once the conversation passes the two-way threshold (not at second zero — earned, not begged).

**First message → two-way → activated.** Dead air kills: partner (human) silent, bot template loop, or instant Next. Current mitigations (icebreaker, bot openers, fun pack) are good; missing is a *rescue* when a human match goes quiet: after ~45s of one-sided silence, offer "No reply yet — Next, or drop a poll?" inline. Also the fun pack is undiscoverable depth: `+` and 😊 give no hint that polls/games exist. One contextual nudge per session max ("Bored? Start a This-or-That" after 3 short messages) beats any tour.
*Fix:* silence rescue, single contextual fun nudge, and protect the first conversation from the install prompt and any Pro upsell (install card already hides during chat — extend the rule: no install/Pro/account prompts until after `activated`).

**Activated → kept someone.** See §5. This is the highest-leverage step in the whole funnel and currently the worst surfaced on mobile.

### 2.3 First 60 seconds, redesigned (target timeline)

| Time | Experience |
|------|-----------|
| 0–3s | Page paints (light hero, one headline, one CTA visible above fold on a small phone). No install card, no sign-in pressure. |
| 3–10s | Age gate: one step, why + privacy in one line, thumb-sized. Pass → gate never seen again on this device. |
| 10–15s | Hero reduced to: generated alias (tap to edit), mode (Any default), **Start Chat**. Preferences collapsed. Trust row visible. |
| 15–22s | Waiting: honest, teaching one feature, AI-companion expectation set. Human match if available; disclosed bot at ~6s otherwise. |
| 22–35s | Match opens with partner hook + disclosure if bot + icebreaker + 3 opener chips. Composer focused (desktop) / one tap away (mobile). |
| 35–60s | First exchange happens. Fun nudge only if conversation stalls. No prompts, no upsells, no install card. |
| ~2–5 min | Two-way threshold crossed → Add Friend pill appears in context; on chat end/skip, keep-or-next sheet (§5). Only after activation: account-save and install asks, framed as protecting what they just gained. |

Budget check: this is copy, layout and conditional-render work in existing components. No new services.

---

## 3. Friction audit (full list, severity-ranked)

| # | Friction | Where | Severity | Fix |
|---|----------|-------|----------|-----|
| F1 | No analytics/funnel events at all | whole app | **Critical** | §9 event taxonomy; server-side emit from socket handlers + minimal client beacons |
| F2 | Add Friend hidden on mobile | `ChatStage` header `hidden sm:block` | **Critical** | Contextual pill after two-way threshold; keep in ⋮ too |
| F3 | Age asked 3× (gate DOB, hero, sidebar); DOB picker friction; no privacy line | `Modals`, `page`, `Sidebar` | High | One ask, carry value, segmented/year input, privacy copy |
| F4 | Hero = 10-decision form; two competing CTAs | `page` idle | High | Defaults + collapse preferences; one primary CTA |
| F5 | Install prompt at 2.5s collides with age gate/first impression; "works offline" overclaims (chat needs network) | `InstallPrompt` | High | Show only after `activated` or 2nd session; honest copy |
| F6 | Video Call most prominent action at match start | `ChatStage` header | High | Demote until rapport threshold; keep one-tap decline/block |
| F7 | Report/block buried in ⋮; report has no reason picker, no confirmation, no outcome feedback | `ChatStage`, `page.report` | High | Reason sheet (incl. "appears under 18" fast path), confirm + "we'll review" + auto-Next offer |
| F8 | Mock chat + city datalist + room topics localize to Pakistan vs international positioning | `page`, `i18n.PK_CITIES`, socket topics | High | International rotating mock; city free-text with global examples; neutral topics (keep PK page `/pk` localized) |
| F9 | Header Sign in / Go Pro compete with "no sign-up" promise before value | `Header` | Medium | De-emphasize pre-activation (text link), surface account-save after first friend |
| F10 | Friends drawer: no unread, last message, last-active, search; outgoing requests un-cancellable | `Modals.FriendsDrawer` | High | Rich rows; unread badge on header Friends; cancel outgoing |
| F11 | Saved group has no home: no list, no rejoin, no name/topic edit; created room hard-coded name | socket `groupSave`, `page.createGroup` | High | Saved rooms in Friends drawer ("Squads"), rename/topic on create + save |
| F12 | Passport/quest localStorage-only, invisible until earned, quest counts raw chats (Next-spam farms it), passport stamps bot countries | `page` | Medium | Server-side on actor; quest = meaningful conversations; stamp human countries, bot stamps marked ✦ or excluded |
| F13 | Account creation reloads page, losing chat context | `page.applySession` | Medium | Preserve room/friend context across upgrade; land back in the thread |
| F14 | Queue position meaningless; waiting screen teaches nothing | `page` waiting | Medium | Elapsed + rotating tip + AI expectation |
| F15 | Fun pack depth undiscoverable (`+`/😊 unlabeled) | `ChatStage` composer | Medium | One contextual nudge; label tabs in picker (already tabbed — verify first-open state) |
| F16 | Location share one tap inside `+` menu with no warning | `ChatStage` moreItems | Medium | Confirm sheet: exact location, who sees it; default to approximate/none |
| F17 | Typing preview can leak drafted-then-deleted text; opt-in buried | `ChatStage` | Medium | Off by default both sides, explicit mutual consent copy |
| F18 | Language selector hidden on mobile; most in-chat strings hard-coded EN | `Header`, `ChatStage` | Medium | Selector in profile/settings on mobile; string extraction (§10) |
| F19 | Group member Block button calls partner-block, ambiguous target in groups | `ChatStage` members | Medium | Block the tapped member explicitly; confirm with alias |
| F20 | Render free-tier cold start (~50s wake per project memory) = dead first load | infra | High | Keep-warm ping / paid instance before any traffic push; measure TTFB in funnel (land→paint) |

Strengths to protect (do not regress): instant anonymous session, humans-first matching, three-way bot disclosure, blurred photos, Smart Widen, Undo Next + vibe tags, one-tabbed fun sheet, focus-trapped modals, reduced-motion support, 44px-ish targets, data-saver mode.

---

## 4. Churn reasons and fixes

Random-chat churn is mostly *session* churn (never come back) rather than account churn. Ranked by expected share at our stage (low liquidity, bot-heavy, no notifications):

| # | Churn reason | Signal to measure | Fix (owner section) |
|---|--------------|-------------------|---------------------|
| C1 | "Nobody real here" — bot repetition detected, template loops, same persona twice | Bot share of matches; Next-rate within 15s on bot matches; skip-reason `bot-spam` | Bot taper (§7), persona rotation/no-repeat per actor, template variety, honest AI framing as feature not filler |
| C2 | Bad first match — creep, explicit opener, instant video pressure, spam | Report/block rate per 1,000 human chats; first-match Next <10s | §8 trust UX: demote video, reason-sheet report, fast Next, karma-weighted matching |
| C3 | Nothing to come back to — good chat lost forever (Next/disconnect = gone) | Activated users with 0 friends/squads | §5 keep-someone hinge: contextual Add Friend, end-of-chat sheet, Undo Next already exists — extend window |
| C4 | Forgot us — no install, no push, no email, generic name in history | D1 return of activated, split installed vs not | §6: post-activation install ask, web push (Android/desktop first), optional email save |
| C5 | Empty-room feel — long waits when bots off/throttled, dead group rooms | Wait p90, queue abandonment, room messages/member | Liquidity ops: mode steering by time-of-day, room seeding rules (§7), honest wait UX |
| C6 | Friction wall — age gate, form, sign-in prompts, cold-start load | Funnel step conversion, land→paint time | §2/§3 |
| C7 | "It got boring" — same icebreakers, quest done, passport meaningless | Session count vs messages/session decay | Rotating prompts/polls, weekly quest variants, passport as collection with server persistence |
| C8 | Safety scare / privacy worry — location, photos, typing preview, DOB | Block rate, photo-reveal rate, settings opens | §8 defaults: blur stays, location confirm, preview mutual opt-in, DOB privacy copy |
| C9 | Lost identity — browser reset/incognito wipes guest actor, friends, passport | Returning-actor rate vs new-actor rate; account-save conversion | Account-save framed as insurance at friend-add moment; PWA install preserves storage better; email magic-link later |
| C10 | Gender-ratio / filter disappointment — filters silently widened to anyone | Widen-stage at match vs Next-rate | Honest widen copy ("we widened country to match you faster — tighten?"), never sell filters we can't honour (see finance disagreement §12) |

Note on C1/C10 honesty: the category's reputation is fake profiles and paid filters that don't work. Our disclosed bots and free filters are a genuine differentiator **only if marketing never implies the opposite**. Any copy that lets a user believe a bot is human, or that a gender filter guarantees a human of that gender, converts our best asset into the category's worst churn driver.

---

## 5. The retention hinge: friend / group conversion

This is the product. A stranger chat is a commodity; a kept person is a reason to return.

### 5.1 When to ask

- **Not at match start** (no rapport, feels like spam — and bot auto-accept makes early asks meaningless).
- **At the two-way threshold** (both ≥3 messages or ≥90s): compact Add Friend pill slides in under the partner header, dismissible, once per match. Copy names the benefit: "Keep {alias} — friend chats don't disappear."
- **At natural endings** (partner Nexts, disconnect, user taps Next after a ≥2-min chat): end-of-chat sheet — "That was {alias}. Keep them?" [Add friend] [Next stranger] — merged with the existing vibe-tag skip sheet so there is one sheet, not two. If they already Nexted away, friend request can still be sent to the last partner (server already tracks lastPartner client-side; needs server support — LATER if costly, MUST-NOW if trivial).
- **In groups:** Save squad promoted from ⋮ menu to a visible chip when room has ≥3 humans and ≥20 messages: "Save this squad" with name field. Saved squads get a home (§5.3).

### 5.2 Making friend-adding safe to say yes to

- Show what friending means before sending: persistent thread, presence, they can message you anytime, block anytime. One line, in the pill's expanded state.
- Incoming request rows need context: alias, country, "you chatted 6 min · 2h ago", shared mood — accept/decline with information, not a bare name (current drawer shows name only).
- Rate-limit and karma-gate friend requests from brand-new actors to prevent spam-friending (server already rate-limits events; add per-actor daily cap for low-karma accounts).
- Bot friends: allowed (companionship is real value for some users) but **labelled in the drawer and excluded from "friends online" social proof**, and never counted in retention reporting as human graph. If a user's only friends are bots, the D1 nudge is "meet a person" not "your friend missed you."

### 5.3 The home screen for returners

Returning users should not land on the stranger hero as if nothing happened. If actor has friends/squads/unread:
- Hero top becomes "Continue" strip: friend/squad rows with unread dot, last message snippet, online state; Start Chat remains primary below.
- Friends drawer rows: avatar initial, alias, AI badge if bot, last message + time, unread count, online dot. Sort by recent activity.
- Presence honesty: "online now" only when socket-connected; otherwise "active 2h ago" (needs last-seen on actor — LATER, small).

### 5.4 Account-save as insurance, not a wall

Ask exactly twice, both after value: (1) first friend added → "Save your friends — add email so a browser reset can't lose them" (current toast says this; upgrade to a dismissible card with the form inline); (2) first squad saved / passport stamp. Email+password exists; add magic-link later to cut password friction. Never gate chat, friends, or safety behind account. Pro upsell never appears before activation and never inside a first conversation.

---

## 6. D1 / D7 / D30 retention loops

### 6.1 Loop design by horizon

**D1 (tomorrow): the unfinished conversation.**
- Friend/squad unread + presence is the loop; everything else is decoration.
- If activated but no friend: passport stamp / quest progress shown on return hero ("1 stamp — 4 more countries this week"), plus mode steering to where humans actually are at that hour.
- Channel: web push where available (§6.2), else nothing — which is why install-after-activation matters.

**D7 (this week): the small social graph + collection.**
- 2–5 friends/squads, weekly quest (e.g. "3 meaningful chats", "chat with someone from a new country", "play a poll in a room") replacing the daily 5-chats grind, which rewards Next-spam. Quest rewards are cosmetic (entrance effect, theme, badge) — near-zero budget compatible, no pay-to-win.
- Streaks: **gentle, forgiving** — "active 3 of last 7 days" ring rather than a breakable daily streak. Random chat is a late-night, mood-driven product; punitive streaks punish exactly our usage pattern and read as manipulative in an 18+ social product. If a streak is tested, freeze days are free and loss copy is banned.
- Passport: server-persisted, human countries only (bot stamps ✦-marked or excluded), shareable card (Save-moment canvas already exists — extend to passport card for social sharing, §12).

**D30 (this month): identity and status.**
- Karma/vibe-tag profile ("Good listener ×12"), tenure badge, squad roles (host), seasonal rooms/events (themed room hours — liquidity concentration, §7).
- Optional email digest only for account holders who opted in: "2 friends were online this week" — never stranger-marketing email, never purchased lists.

### 6.2 Notifications: PWA / web push reality

Current state: installable PWA, **no push at all**. Plan within platform limits:

- **Android Chrome / desktop:** Web Push works without install. Implement VAPID push with a soft-ask first (our own card explaining value: "Know when a friend replies") shown only after first friend/squad, then native prompt on explicit tap. Benchmarks: native prompt on page load converts ~1–5% of eligible sessions; contextual soft-ask ~12–25%; overall web-push opt-in realistically 5–10% of visitors after optimization [sources §13]. Anyone promising native-app opt-in rates (~50% median on Android/iOS apps) for web push is selling something.
- **iOS:** push only for Home-Screen-installed web apps (iOS 16.4+), permission only from user gesture inside the installed app. So iOS retention channel = install first, push second — a two-step funnel with heavy loss. The install card copy must therefore sell the friend-notification benefit ("Get notified when {alias} replies") not "works offline."
- **What to notify (strict budget, max ~1/day, user-controllable):** friend request received; friend message while away (batched, no content preview by default for privacy); squad member came online *only if* user opted into squad alerts. **Never:** "strangers are waiting", streak-loss, Pro offers, bot messages. A bot must never trigger a push — that is the line between companion and manipulation.
- **In-app fallback:** unread badges + Continue strip (§5.3) for the majority who never grant push. Design as if push doesn't exist; treat push as amplifier.

### 6.3 Email (optional, later)

Only for account holders, only transactional/social-graph mail (friend request, weekly friend activity if opted in), one-click unsubscribe, no growth blasts. Email is a recovery/identity channel for us, not an acquisition channel. Deliverability + compliance cost means LATER, after account-save conversion is proven.

---

## 7. Bot-to-human transition as traffic grows

Bots solve cold start and create three debts: template repetition, suppressed human liquidity (users occupied with bots aren't in the human queue), and metric illusion (matches/messages look healthy while human graph is empty). Manage by **liquidity segment**, not global DAU — a Tuesday 04:00 UTC queue and a Saturday 21:00 queue are different products.

### 7.1 Principles (non-negotiable)

1. Disclosure never weakens as bots improve. Badge + system line + truthful self-identification stay at every scale.
2. Humans always win: bot fill only after human matching fails for that seeker (already true — keep).
3. Bot share is a reported KPI with a ceiling per segment, reviewed weekly; exceeding it is an incident, not a success.
4. Users can choose: a visible "AI companions: On/Off" preference (Off = wait longer for humans, honestly labelled). Choice converts resentment into a feature. MUST-NOW as a settings toggle even before taper logic.
5. No bot-initiated push/email, no bot friend-requests to users (auto-accept is fine; initiating is not), no bot in a saved squad's member list without ✦ label.

### 7.2 Taper thresholds (per mode × language × 2-hour daypart, rolling 7 days)

| Stage | Human liquidity signal | Bot policy |
|-------|------------------------|------------|
| 0 — Cold (now) | Human match <30% of queue joins | Fill at 6s (1-on-1), 3 bots/seeded room. Ceiling: bot share ≤80% of matches, reported daily |
| 1 — Warming | Human match 30–60%, wait p50 <20s | Fill delay 6s→15s; seeded room bots 3→2; no-repeat persona per actor within 7 days; rooms prefer joining human rooms over seeding |
| 2 — Liquid | Human match 60–85%, wait p50 <10s, p90 <30s | Fill delay 30s; seeded bots 1 (host-companion only); bots only in Any/Rooms, Solo defaults human-only with opt-in AI |
| 3 — Self-sustaining | Human match >85% in segment | Bots off by default in segment; AI companion becomes an explicit opt-in lane ("Chat with an AI companion") + room-host utility only |

Movement between stages is automatic on the metrics, with hysteresis (require 7 days above threshold to advance, drop back after 3 days below) to avoid oscillation. Every stage change is logged and visible in admin — the team must be able to answer "what % of yesterday's conversations were with bots?" in one glance.

### 7.3 Quality floor while bots remain

- Persona rotation: never the same persona twice in a row; cap same-persona rematches per actor per week.
- Template repetition budget: track bot reply reuse per conversation; when the engine loops, the bot should gracefully offer a game/prompt or a warm exit ("I've hit my AI limits on this topic — Next will find you a person, or drop a poll and I'll play") rather than parroting.
- Bot conversations should *teach the product*: occasionally use a poll/sticker/this-or-that (already happens), and at natural end suggest Add Friend (human) behaviours — without pretending to be human.
- Group rooms: bots must not outnumber humans once ≥2 humans present; a bot leaves (with a light system line) when a human joins a full room. A room that is 5 bots + 1 human is a stage set, and users can tell.

---

## 8. Trust & safety UX

Safety is retention in this category: one bad first match ends the relationship permanently, and Omegle's shutdown is the standing reminder that misuse costs are existential, not reputational garnish.

**Before the match**
- Age gate with privacy copy (§2); 18+ stated plainly, not as a wink.
- Filters honest: widening is disclosed in waiting + match ("filters widened") with one-tap tighten. Gender filter copy never implies guaranteed human/gender verification.
- Safety page reachable on mobile (header link is `lg`-only today — add to footer/profile menu), written in plain language: what's moderated, what's stored, how to report, bot disclosure policy.

**During**
- Next is always one tap, judgement-free, never penalized (karma must never punish skipping a bad match — vibe tags reward good partners, skip reasons are private signal only).
- Report/block reachable in ≤2 taps from chat header (today: ⋮ → Report). Add a shield icon button next to ⋮ on mobile. Report opens reason sheet: Harassment / Explicit content / Spam or scam / **Appears under 18** (fast-path, ends chat immediately, priority review) / Other. After report: confirmation, chat ended, "Find someone else" CTA, optional block in same sheet.
- Video: demoted until rapport (§2), incoming-call sheet shows alias + friend/stranger status, decline is one tap with no penalty, camera-off join option ("join with camera off") to reduce first-second exposure.
- Photos stay blurred for non-friends; reveal is per-photo; sending a photo first-time shows a one-line reminder ("Strangers can screenshot — share carefully").
- Location: confirm sheet with exactness warning; offer "share approximate area" (city-level) as default. Consider removing precise location entirely — its retention value is near zero, its risk is not. (Recommendation: remove precise, keep city-level. Flagged for safety owner.)
- Typing preview: mutual opt-in only, off by default, labelled honestly ("they can see what you type before sending").

**After**
- Blocked pairs never rematch (already true — say so in block confirmation).
- Report outcome loop: if action taken, a quiet in-app note ("Thanks — we took action on a report you made"). Closing the loop is what makes people report the second time.
- Karma/vibe tags visible as positive-only public signal; negative tags never shown to the tagged user.

**Bots & safety:** disclosure (§7), no photos/meetings/explicit content from bots (already), bot must never ask for personal data, location, or off-platform contact, and must redirect self-harm/minor disclosures to safe-completion copy + report path. Audit bot templates for these before any traffic push.

---

## 9. Metrics & KPI dashboard spec

### 9.1 Honesty rules for numbers

- Every metric splits **human vs bot** partner and **new vs returning** actor. Blended numbers are how bot filler fools a team.
- Retention denominator = **activated actors** (§2.1 step 7) for product decisions; also report per-landing for acquisition quality. Never mix.
- Guest identity is cookie/actor-based: cleared storage = "new user." State this on the dashboard; D-rates are therefore floors, and account-save rate is a data-quality metric too.
- Small-n discipline: below ~200 activated/week, report counts with ranges, not decimal percentages, and do not run A/B tests (§10).

### 9.2 North star and KPI table

**North star: Meaningful conversations per week** (≥6 messages, both sides, ≥2 min, no report/block), with **human share %** as guardrail that must trend up.

| KPI | Definition | Honest target range* | Benchmark / rationale |
|-----|-----------|----------------------|-----------------------|
| Age-gate pass rate | pass ÷ gate views (new actors) | 55–75% | No direct public benchmark; DOB friction vs attestation is T1 test |
| Start rate | queue joins ÷ landings | 35–55% | One-tap promise; below 35% hero is failing |
| Match rate | matches ÷ queue joins | >90% (bot-backed, vanity) | Report only split human/bot |
| Human match share | human matches ÷ all matches | Stage-gated (§7.2): >30% → >60% → >85% | The real liquidity KPI |
| Match wait p50/p90 | queue join → match, human-only and blended | Blended p50 <8s; human p50 <20s warming, <10s liquid; p90 <45s | Category leaders connect in <3–5s at scale [§13]; we earn that with liquidity, not claims |
| Activation % | activated ÷ landings (and ÷ queue joins) | 12–25% of landings; 25–40% of queue joins | Consumer activation medians ~15–35% depending on definition [§13]; ours is a strict definition, hence lower band |
| First-message rate | sent ≥1 msg ÷ first matches | 55–75% | Opener chips + icebreaker should move this first |
| Messages / session | median, activated sessions | 10–20 median | Mean will be bot-inflated; median only |
| Next rate | Nexts ÷ matches; and Next <15s share | 40–65% overall; <15s Next <25% of matches | High Next is the format working; instant Next is quality failing |
| Friend-add rate | requests sent ÷ activated; accepted ÷ activated | Sent 8–15%; accepted 4–10% | No public benchmark; this is our hinge — set baseline in 2 weeks, then target +30% relative |
| Squad save rate | saved ÷ group sessions with ≥3 humans | 5–12% | Same: baseline first |
| Account-save rate | accounts ÷ activated with ≥1 friend | 15–30% | Insurance framing at friend moment |
| Install rate | installs ÷ activated (eligible browsers) | 5–12% | Post-activation ask only |
| Push opt-in | grants ÷ soft-ask shown (eligible) | 12–25% of soft-ask; 5–10% of activated overall | Contextual soft-ask benchmark 12–25% of eligible [§13] |
| D1 / D7 / D30 retention | activated actors returning on day N (also rolling 7/30) | D1 12–20%, D7 5–10%, D30 2–5% initially; stretch toward social medians | Social/communication app medians: D1 ~25–32%, D7 ~9–12%, D30 ~4–6% across datasets (UXCam social higher: 40/18/12) [§13]. We start below: web, no-signup, no push, low liquidity. Claiming app medians on day one would be fiction |
| Report rate | reports ÷ 1,000 human chats | Watch >5/1,000; investigate any spike | Comparable platform reports ~1.3 reports/1,000 random chats [§13]; ours will differ with mix — trend + reason split matter more than level |
| Block rate | blocks ÷ 1,000 human chats | Trend only | Rising blocks + flat reports = report UX too buried |
| Bot Next-spam | skip-reason `bot-spam` ÷ bot matches | <10% | Direct C1 churn signal |

\* Targets are planning ranges for the first 90 days of real traffic, to be re-baselined after 2 weeks of instrumented data. They are not forecasts.

### 9.3 Dashboard spec (buildable near-zero)

Extend existing admin metrics rather than buying analytics: server-side event log (append-only table or structured logs) from socket handlers + a tiny client beacon for landing/gate/install. Privacy: no message content in events, actorId hashed in exports, retention 13 months max.

**Panels:**
1. **Today:** landings, gate pass %, queue joins, matches (human/bot), meaningful conversations, human share, wait p50/p90, reports/1k, online now, in queue. (Extends current live metrics.)
2. **Funnel (7/28d):** §2.1 steps with conversion %, split new/returning, mode, device, referrer class.
3. **Retention cohorts:** weekly activated cohorts × D1/D7/D30 (+ rolling), split has-friend vs not, installed vs not, account vs guest. The has-friend split is the money chart — it proves or kills the hinge thesis.
4. **Liquidity:** human match share + wait by mode × daypart heatmap; bot stage per segment (§7.2); persona repeat rate.
5. **Safety:** reports/blocks per 1k human chats by reason, time-to-review, repeat-reported actors, under-18 fast-path count.
6. **Hinge:** friend sent/accepted, squad saves, account-save, install, push opt-in — each as % of activated.

**Event taxonomy (minimum):** `landing_view, age_gate_view, age_gate_pass, age_gate_abandon, queue_join{mode}, queue_abandon{wait_ms}, match_found{kind,partner_type,wait_ms,widen_stage}, first_message_sent, conversation_two_way, activated, next_tapped{after_ms,partner_type}, skip_reason, vibe_tag, friend_request_sent/accepted/declined, group_created/joined/saved, report_submitted{reason}, block, account_saved, install_prompt_shown/accepted, push_soft_ask_shown/granted, session_start{returning_days}`.

---

## 10. Onboarding variants & A/B test list (prioritized)

**Traffic reality check:** A/B tests need volume. To detect a 5-point activation lift (20%→25%) at 80% power needs roughly ~1,100 landings per arm; a 2-point lift needs ~6,000+ per arm. Below that, run **sequential before/after with daypart matching** and qualitative checks (5-user hallway tests, session replay if privacy-approved), and label results directional. Never run two funnel tests at once at our volume. One test, one primary metric, pre-registered guardrail, minimum 7 days to cover daypart/weekend mix.

| Pri | Test | Variants | Primary metric | Guardrail |
|-----|------|----------|---------------|-----------|
| T1 | Age gate input | A: DOB date picker (now) · B: birth-year select + 18+ attestation (if legally sufficient) · C: segmented DD/MM/YYYY | Gate pass % | Under-18 fast-path reports; compliance sign-off before B |
| T2 | Hero density | A: full form (now) · B: alias+mode+CTA, preferences collapsed | Start rate → activation % | Match quality (Next<15s), filter usage |
| T3 | Primary CTA copy | A: "Start Chat" · B: "Meet someone" · C: "Start — it's free, no sign-up" | Start rate | Activation % (clickbait check) |
| T4 | Opener chips | A: none (icebreaker only) · B: 3 one-tap openers first match | First-message rate | Two-way rate |
| T5 | Add Friend timing | A: header only (now) · B: pill at two-way threshold · C: B + end-of-chat sheet | Friend accepted ÷ activated | Report/block rate, Next rate |
| T6 | Install ask timing | A: 2.5s (now) · B: after activation · C: after first friend | Install ÷ activated | Activation % (A expected to hurt it) |
| T7 | Video demotion | A: header CTA (now) · B: in ⋮ until 10 msgs/friend | Report rate, D1 of activated | Video call starts among friends |
| T8 | Bot expectation copy | A: disclosure in-chat only · B: waiting-screen line + badge | Bot-match Next<15s, `bot-spam` reasons | Activation % |
| T9 | Mode default | A: Any (now) · B: 1-on-1 default, Rooms as chip | Activation %, human share | Room fill rate |
| T10 | Account-save framing | A: toast tip (now) · B: inline card at first friend | Account-save ÷ friended | Friend-add rate (friction check) |
| T11 | Quest type | A: 5 chats/day (now) · B: weekly meaningful-chat quest | D7 of activated | Next-spam rate |
| T12 | Push soft-ask moment | A: after first friend · B: after first unread-while-away | Push grant ÷ soft-ask | Push disable/unsubscribe rate |

Order rationale: T1–T3 fix the top of funnel where volume is; T5 is the retention hinge; T6/T7 remove self-inflicted harm; the rest compound. SEO landing variants are SEO's tests — coordinate so landing tests don't contaminate each other (§12).

---

## 11. Accessibility & i18n readiness

### 11.1 Accessibility (current state is better than category norm — keep it that way)

Already present: aria labels on icon buttons, `role=log` message list, live regions for typing/queue, focus-trapped modals with Escape + focus restore, `prefers-reduced-motion` handling, visible focus rings, pinch-zoom allowed, safe-area padding, many ≥44px targets, sr-only labels.

Must-now fixes:
- Small targets: mood chips (`min-h-9`), skip-sheet tags (`min-h-10`), kick-vote (`min-h-8`), message-action chevron (36px) → ≥44px hit area (visual can stay small).
- Contrast: faint text `#6E6785` on white at 11–12px (timestamps, hints, trust copy) is below WCAG AA for small text — darken to at least `#6E6A8F`-equivalent and verify; online/offline and read-tick states must not be colour-only (add text/shape: already sr-only for presence — add visible "online" text in partner header, which exists; keep it).
- Emoji-only controls (`+`, 😊, 🎙, ⋮, ⌕) have aria-labels — good — but need visible text labels for cognitive accessibility at first use (the `+` especially: label it "Games & more" in a first-run hint).
- Focus management on match/Next: move focus to composer (desktop) or partner heading (mobile) and announce partner + AI status via live region; after skip sheet, return focus to waiting heading.
- Doodle canvas: keyboard alternative (preset sticker/text) and alt text on sent doodles; voice notes: no transcript today — note as known gap, offer "voice note, 12s" label (partially present) and never make voice the only path.
- Video: captions are LATER (WebRTC captioning cost); mute/camera state must be text-labelled (present) and incoming-call sheet fully keyboard/screen-reader operable (verify).
- Burst effects/confetti: respect reduced-motion (CSS does) and never convey information by animation alone.
- Test matrix before traffic push: keyboard-only full funnel, VoiceOver iOS + TalkBack Android smoke test, 200% zoom, forced-colors mode check.

### 11.2 i18n readiness (English-first, phase 2 languages)

Today: EN/Roman/Urdu chrome strings; in-chat/group/skip/waiting/modals largely hard-coded English; language picker hidden on mobile; country list fixed at 27; city datalist Pakistan-only; date/number formatting via `toLocale*` (good); RTL wired for Urdu.

Phase-2 readiness work (LATER, but cheap now):
1. Extract **all** user-facing strings to the string table, including bot disclosure, safety copy, report reasons, fun-picker labels, empty states. No string concatenation for sentences (pluralization/word-order breaks).
2. Language choice = matchmaking dimension: store preferred chat language on profile, use it in matching before country. A Spanish speaker matched with English-only partners churns as "boring" — language liquidity segments (§7.2) depend on this.
3. Candidate phase-2 languages by likely demand + bot persona coverage: Spanish, Arabic, Hindi, Portuguese, Turkish, German — final order from landing geo/language data once instrumented, not guesswork. Each new language needs: UI strings, icebreakers/prompts, report reasons, safety page, and at least 2 bot personas — partial localization (chrome only) is worse than honest English.
4. RTL: Arabic/Urdu share the RTL path; test chat bubbles, segmented control, and swipe/Next placement in RTL before launch. `dir` handling exists; logical properties (`ms-/me-/ps-/pe-/start-/end-`) are already used in much of ChatStage — audit the rest.
5. Keep Roman Urdu + `/pk` as the Pakistan lane; international hero must not default to it.

---

## 12. Implementer list

### MUST-NOW (before any traffic push; roughly in order)

1. **Instrumentation:** §9.3 event taxonomy + admin funnel/cohort/liquidity panels. Nothing else can be proven without it.
2. **Age gate:** single ask, carry age into profile, privacy line, thumb-friendly input (T1 winner or segmented input).
3. **Hero simplification:** generated alias, collapsed preferences, one primary CTA, Create-room demoted, international mock chat, remove PK-only datalist from global hero.
4. **Install prompt:** only after activation or 2nd session; honest benefit copy tied to friends.
5. **Add Friend on mobile:** contextual pill at two-way threshold + end-of-chat keep sheet merged with vibe-tag sheet.
6. **Video demotion** until rapport threshold; shield report/block button ≤2 taps with reason sheet incl. under-18 fast path + confirmation.
7. **Friends drawer richness:** last message, unread, online/last-active; header unread badge; incoming-request context; cancel outgoing.
8. **Saved squads home:** list in drawer, rename/topic on create/save, rejoin path.
9. **Continue strip** for returning actors with friends/squads/unread.
10. **Bot controls:** AI-companions on/off preference, no-repeat persona per actor, bot-share KPI + stage display in admin, waiting-screen expectation copy.
11. **Waiting screen:** drop queue position, elapsed + rotating tip.
12. **Opener chips** first match; silence rescue after ~45s one-sided.
13. **Location confirm** (or city-level only); typing-preview mutual opt-in default off.
14. **A11y fixes:** 44px targets, faint-text contrast, focus-on-match announcement.
15. **Cold-start:** keep-warm or paid instance; measure land→paint.
16. **Safety page** reachable on mobile; plain-language bot/data/report policy.

### LATER (after baseline data, in rough order)

1. Web Push (VAPID) with soft-ask after first friend; iOS install-then-push path; notification preference centre.
2. Server-persisted passport/quest/karma; weekly quest; gentle activity ring; shareable passport/moment cards.
3. Account magic-link; preserve context across account upgrade; email transactional only.
4. Bot taper automation per segment (§7.2) with hysteresis + admin stage log.
5. Language as matching dimension; phase-2 languages (§11.2) driven by geo data.
6. Last-seen presence, friend search, squad roles/events, themed room hours.
7. Video captions exploration; voice-note transcription if cheap/on-device.
8. Referral/invite links for squads (invite a real friend into a room — the only viral loop that fits; no incentivized invites).

Explicitly **not** recommended: punitive streaks, bot-initiated notifications, fake online counters, paywalled safety/report/block, gender-filter guarantees, dark-pattern account walls, incentivized installs.

---

## 13. Expected disagreements with SEO / social / finance

Flagging now so the warroom argues once, with data:

**With SEO:**
- SEO wants keyword-rich landing pages and copy volume; UX wants the app shell to be one tap from chat. Resolution: SEO pages (`/omegle-alternative`, `/no-signup-chat`, guides — already built) carry the copy and deep-link into a *pre-configured* start (mode/language preset), while `/` stays lean. Disagreement risk: SEO asking for hero copy/H1 changes on `/` for rankings, or interstitials before chat. UX position: any pre-chat interstitial beyond the age gate must prove it doesn't cut activation; measure SEO-landing → activated, not just sessions.
- SEO may want country/language landing pages implying local liquidity ("chat with people in X") before liquidity exists there. UX/trust position: page can exist, copy must not promise local humans we can't deliver; Smart Widen honesty applies to marketing too.
- Fake counters / inflated "users online" for social proof: UX veto, permanently. It is the category's churn poison (§4 C1/C10).

**With social:**
- Social wants shareable moments, streaks, and push-driven re-engagement; UX caps notification budget and bans bot-triggered pushes and streak-loss copy. Passport/moment cards: yes, user-initiated share only, never auto-post, never include partner alias without consent.
- Social may push bot personas as content ("meet Zara") — fine if labelled AI everywhere, including thumbnails/captions; never edited to imply human. A viral post that brings users expecting humans and delivering bots burns the exact trust we differentiate on.
- Invite loops: social may want incentivized invites; UX position: squad invite links yes, rewards-for-invites no (spam/safety vector in 18+ random chat).

**With finance:**
- Finance wants Pro conversion early; UX position: no paywall/upsell before activation, safety never paywalled, filters sold only to the extent liquidity honours them. Selling exact gender/country filters into a bot-filled, widened queue is refund-and-chargeback bait and churn. Pro value should migrate to things that are true regardless of liquidity: priority queue (when queue exists), cosmetics (themes/entrances/badges), larger uploads, saved-history perks.
- Finance may resist keep-warm/paid hosting and push infrastructure as costs before revenue; UX position: cold-start dead loads and zero re-engagement channel are more expensive — they tax every acquired user. Near-zero budget means sequencing, not zero spend on the two things that protect activation/retention.
- Bot cost: template bots are ~free; if finance/others propose LLM bots for quality, UX requires the disclosure + taper framework first — better bots without taper deepen C1 debt and unit cost simultaneously.

**Shared agreement to lock:** north star + human-share guardrail (§9.2) is the tiebreaker metric for all four functions. Growth that lowers human share or activation quality is not growth.

---

## 14. Sources (benchmarks)

- Social/communication retention medians: MWM Q3 2025 cohort data (Social & Communication D1 31.9% / D7 12.3% / D30 5.9%; all-app median 27.3/9.2/3.9) — https://mwm.ai/glossary/retention ; cross-dataset summary (Adjust/AppsFlyer/Statista via Phiture: social/messaging ~25–29 / 9–10 / 4–5) — https://phiture.com/mobilegrowthstack/managing-retention-rate-benchmarks-and-expectations/ ; UXCam 2026 social (40/18/12) via https://million.sharik.fr/en/mobile-app-retention-benchmarks/ . Datasets disagree by sample/definition; ranges in §9.2 span them deliberately.
- Activation benchmarks: consumer app activation medians ~15–35% by definition — https://makeitnice.de/en/glossary/activation-rate/ ; survey averages ~32–37.5% — https://www.themasterly.com/blog/user-activation
- Web push opt-in: prompt-pattern conversion (page-load 1–5%, contextual soft-ask 12–25% of eligible) — https://www.web-push-notifications.com/frontend-permission-ux-subscription-flows/permission-prompt-timing-strategies/permission-prompt-conversion-rate-benchmarks/ ; iOS Home-Screen-only push (16.4+) and funnel loss — https://wordpress.vendrux.com/progressive-web-apps-ios/ ; native-app opt-in medians for contrast (~53% Android / ~49% iOS, Airship) — https://techrt.com/push-notification-statistics/
- Report-rate comparable: ~1.3 reports per 1,000 random chats, automated-moderation breakdown — https://ome.gg/blog/how-automated-moderation-works
- Category expectations (connect speed, bot/fake-profile churn, paid-filter complaints): https://omezy.io ; https://heyloop.prizenlabs.com/blog/omegle-alternatives-2026-what-to-look-for ; connection-time/real-user testing across random-chat sites — https://theholtreport.com/article/i-tested-31-random-chat-sites-brutal-truth-2026 (single-tester methodology; used directionally only)

*All target ranges in §9.2 are planning ranges to re-baseline after two weeks of instrumented traffic. No current NextRando funnel numbers exist to report — building that measurement is MUST-NOW item 1.*
