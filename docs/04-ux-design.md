# VibeBridge — UX/UI Design System & Page-by-Page Spec

Role: UX/UI Designer, reporting to CEO. Scope: audit of `src/app/page.tsx`,
`src/components/{Header,Sidebar,ChatStage,Modals}.tsx`, `src/app/globals.css`,
`tailwind.config.ts` against the fixed color system, plus the production spec to build to.
No code was edited for this document. Contrast ratios below were computed from the hex values
(WCAG 2.2 relative-luminance formula), not eyeballed.

## 1. Design tokens

### 1.1 Color (fixed — do not drift)

| Token (tailwind name) | Hex | Role | Used for |
|---|---|---|---|
| `canvas` | `#0B0F17` | App background | Chat stage, page root |
| `panel` | `#131A26` | Elevated panel | Header, sidebar, composer, modals, thread bar |
| `surface` | `#1C2638` | Secondary surface | Inputs, pills, partner bubbles, cards |
| `hairline` | `#263248` | Border | Dividers, card/input borders |
| `ink` | `#F8FAFC` | Primary text | Headings, body, input text |
| `muted` | `#94A3B8` | Secondary text | Labels, meta, placeholders |
| `brand` | `#3B82F6` | Primary action | Start Chat, Send, Video Call, own bubbles |
| `brandHover` | `#2563EB` | Brand hover | Hover state of brand buttons |
| `success` | `#10B981` | Positive | Add Friend, Accept, online dot, signed-in |
| `danger` | `#EF4444` | Destructive | Skip, End Call, Decline, Block, errors |
| `warning` | `#F59E0B` | Paid/notice | Go Pro, PRO badge, notice text |

**Audit finding (P1):** the tokens exist in `tailwind.config.ts` but are *never used* —
every component hard-codes arbitrary hex (`bg-[#131A26]` ×11, `text-[#F8FAFC]` ×34, …).
That is exactly how palettes drift. Production rule: components use token classes only
(`bg-panel`, `text-muted`, `border-hairline`); arbitrary hex is a lint error.
Off-palette colors also present and to be removed: `text-white`, `text-black`,
`bg-black`, `bg-black/60`, `bg-black/90`, `text-blue-100` (own-message timestamp).

### 1.2 Contrast audit (computed)

| Foreground / background | Ratio | WCAG AA (4.5:1 text, 3:1 large/non-text) |
|---|---|---|
| `ink` on `canvas` / `panel` / `surface` | 18.33 / 16.68 / 14.51 | ✅ Pass |
| `muted` on `canvas` / `panel` / `surface` | 7.48 / 6.81 / 5.92 | ✅ Pass |
| Black on `warning` (Go Pro, PRO badge) | 9.78 | ✅ Pass |
| `warning` text on `panel` (notices) | 8.13 | ✅ Pass |
| `success` text on `panel` | 6.88 | ✅ Pass |
| `danger` text on `panel` (Block, errors) | 4.64 | ✅ Pass (barely) |
| White on `brandHover` | 5.17 | ✅ Pass |
| White on `danger` (Skip/End/Decline) | 3.76 | ❌ Fail normal text; large/bold only |
| White on `brand` (Start/Send/Video) | 3.68 | ❌ Fail normal text; large/bold only |
| `blue-100` on `brand` (own timestamp) | 3.01 | ❌ Fail |
| White on `success` (Add Friend/Accept/badge) | 2.54 | ❌ Fail everything |
| `hairline` on `panel` / `surface` | 1.36 / 1.18 | ❌ Fail 3:1 non-text (input boundaries) |

Fixes that keep the fixed palette: primary/danger/success buttons get **bold ≥16px text**
(large-text threshold 3:1 → brand and danger pass; success at 2.54 still fails, so
success buttons switch to **black text on `#10B981`** or darken only the button fill
toward emerald-700 — CEO decision, palette otherwise untouched). Own-bubble timestamp
becomes white at 90% on `brandHover`-darkened own bubble, or moves outside the bubble in
`muted`. Inputs keep `hairline` at rest but the *focus* boundary must be a 2px `brand`
ring (see §5.1) so the control boundary is identifiable; placeholder `muted` on `surface`
is 5.92 ✅.

### 1.3 Type, spacing, shape, motion (spec)

- **Font:** no stack is defined today (Tailwind default sans). Spec: system stack
  (`-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`) — zero webfont cost,
  native feel; tabular numbers for queue position/timestamps.
- **Type scale:** 12 meta/label · 14 body/buttons · 16 emphasis/primary CTA · 18 modal
  title · 20 empty-state headline. Kill ad-hoc `text-[10px]`/`text-[11px]` (timestamps,
  18+ note, PRO badge) — 10px is below readable minimum; floor is 12px.
- **Spacing:** 4px grid; panel padding 16, card padding 12–16, control gaps 8.
- **Radius:** 8 controls, 12 cards, 16 bubbles/modals, full pills/dots.
- **Elevation:** flat + hairline borders (current approach is right for this palette);
  modals get `shadow-2xl` + backdrop `canvas/70` instead of `black/70`.
- **Motion:** 150ms ease for hover/modal fade; typing dots and queue pulse are the only
  loops; **all** motion off under `prefers-reduced-motion` (currently: none respected,
  and message auto-scroll always uses `behavior:"smooth"`).

### 1.4 Component states (every interactive element)

Default → hover (brand→`brandHover`, surface→border `brand`) → **focus-visible**
(2px `brand` ring + 2px `canvas` offset — currently missing everywhere) → active →
disabled (50% opacity *plus* `cursor-not-allowed`; disabled text still ≥4.5:1 where it
carries meaning) → busy (spinner + label change, `aria-busy`). Touch targets ≥44×44px
(current header/thread buttons are ~32px tall: `py-1.5`).

## 2. Page-by-page UX spec

There is one route (`/`); "pages" are workspace states + four overlays. Spec per surface,
with current-state gaps marked ⚠.

### 2.1 Workspace shell (`page.tsx`, `Header.tsx`)

- Layout: `h-14` header / flex row (sidebar `w-72` ≥lg, chat flex-1) / composer.
  ⚠ Root is `h-screen`; use `h-dvh` so mobile browser chrome doesn't clip the composer,
  and add `env(safe-area-inset-bottom)` padding to the composer.
- Header left: wordmark, session pill (`Instant Session` surface/muted → `Signed In`
  success), PRO badge (warning/black). Right: Filters, Friends (+success count badge),
  Go Pro (warning), Sign In/Account (brand → success when signed in).
  ⚠ At 360px, logo + 4 buttons (one labelled "Sign In / Account") overflow/cramp.
  Mobile spec: logo, Friends (badge), Go Pro icon-pill, Account; Filters moves into the
  match-controls sheet. Badge needs `aria-label="Friends, N pending requests"`.
- ⚠ No skip link / landmarks beyond `header`/`aside`/`main`. Add `nav` label on header
  actions, `aria-label` on sidebar ("Match controls") and thread bar.

### 2.2 Sidebar / match controls (`Sidebar.tsx`)

- Primary CTA by state: **Start Chat** (brand) → **Finding someone…** (disabled) +
  Stop searching + queue position/widen note → **Next / Skip** (danger). 18+ notice
  under CTA (keep, raise to 12px).
  ⚠ **Critical mobile flaw:** below `lg` the sidebar is hidden behind a toggle, so the
  primary CTA *and* Skip are buried during a live match. Spec: on mobile, Start/Skip is
  a persistent bottom action bar above the composer; profile/filters live in a sheet.
  ⚠ Open sidebar on mobile renders *in-flow* (`block` in the flex row, `w-72`), crushing
  the chat; spec is an overlay sheet with backdrop + Esc + focus return.
  Toggle button needs `aria-expanded`/`aria-controls`.
- Profile form: display name, age, gender, country, city. Filters form: min/max age,
  looking-for, country, city, Smart Widen switch. ⚠ Labels are not associated
  (`<label>` without `htmlFor`, inputs without `id`) — screen readers get unlabelled
  fields. ⚠ Age inputs clamp on every keystroke (`Number(...)||21`), so clearing the
  field snaps to 21 and typing is hostile; spec: free typing, validate/clamp on blur,
  inline error if <18 or min>max (currently min>max is silently possible in UI).
  ⚠ Filters exist twice (sidebar + modal) with no indication they're the same state —
  keep one source, label the modal "same as sidebar" or drop the modal on desktop.
- Partner card: online dot, alias, PRO badge, city/country · age, Ephemeral/Friend label.
  ⚠ Online state is color-only; add sr-only "online/offline" text.

### 2.3 Chat stage (`ChatStage.tsx`)

- Thread bar: partner alias + dot + PRO badge, region, typing hint; actions Add Friend
  (success → Request Sent → Friends ✓, disabled states), Video Call/End Call, Report
  (muted→danger hover), Block (danger outline).
  ⚠ Four buttons + partner name overflow on mobile — spec: Add Friend + Video Call
  visible, Report/Block into an overflow (⋯) menu. ⚠ Report/Block fire instantly with
  no confirm/undo — destructive, irreversible-feeling; spec: confirm sheet
  ("Block {alias}? You won't be matched again.") with Cancel.
- Timeline: own bubbles brand/right, partner surface/left, timestamps + sent/delivered/
  read, photo cards (non-friend blurred until tap, then lightbox), typing line.
  ⚠ No `role="log"`/`aria-live` — new messages are invisible to screen readers.
  ⚠ Auto-scroll always smooth + always to bottom (yanks users reading history);
  spec: scroll only if already near bottom, else "↓ New messages" pill; instant under
  reduced-motion. ⚠ Lightbox: no dialog semantics, Esc, focus trap, or labelled Close
  focus; backdrop click is the only obvious exit.
- Composer: +Photo (title-attr only ⚠ — needs `aria-label` with size limit), text input
  (placeholder-only label ⚠), Send. Spec: `aria-label="Message"`, multiline textarea
  (Enter send / Shift+Enter newline, hint text), character count near limit, photo
  button shows limit for tier without hover. Disabled composer (no partner) should say
  why via the empty state, not just grey out.

### 2.4 Video stage (in `ChatStage.tsx`, logic `useWebRTC.ts`)

- Incoming banner: "{alias} is calling…" + Accept (success) / Decline (danger).
  ⚠ Not announced (`role="alertdialog"`/live region) and no timeout/auto-decline copy.
- In-call: remote 16:9 stage, mirrored local PiP bottom-right, "Calling…" pill,
  controls Mute Mic / Camera Off / Switch Camera / End Call.
  ⚠ Buttons don't expose pressed state (`aria-pressed` for mute/camera). ⚠ Camera-off
  shows frozen/black video — spec: avatar-initial placeholder + "Camera off" label.
  ⚠ No connection-quality/reconnecting state in UI; call errors reuse the amber notice
  bar. Spec: distinct states — calling (pulsing avatar), connecting, active (timer),
  reconnecting (warning banner), ended (toast). Video elements need `aria-label`s.
  Mobile: PiP smaller, controls ≥44px, stage max-height so composer stays reachable.

### 2.5 Filters modal (`Modals.tsx` → `FiltersModal`)

Same fields as sidebar filters + Done. Spec: bottom sheet on mobile (already
`items-end` — good), dialog semantics (see §5.2), "Reset filters" action, live summary
line ("Women, 21–35, Pakistan · Smart Widen on") so users see effect before closing.
Changes apply to next search — say so in copy if mid-queue/matched.

### 2.6 Friends (`FriendsDrawer` — actually a modal)

Incoming requests (Accept/Decline), friend list (dot, alias, region, Open chat),
outgoing count, empty state. ⚠ Name/behavior mismatch: spec a right-side drawer on
desktop, sheet on mobile. ⚠ Accept/Decline have no per-request busy state (double-tap).
Add: last-message preview + time, unread dot, search when >10 friends. Empty state copy
is good; add a Start Chat button inside it.

### 2.7 Pro (`ProModal`)

Free vs Pro grid, Go Pro (warning) / current-plan state + demo downgrade, Stripe/demo
footnote. ⚠ Grid of `<span>`s has no table semantics; ✓ has no sr text ("included").
Spec: real `<table>` or list with sr-only labels, price/period line (currently no price
shown anywhere — users can't decide), "Cancel anytime" + what happens on downgrade,
busy state on the button (exists). Demo footnote is dev copy — hide in production builds.

### 2.8 Account (`AccountModal`)

Optional-account pitch, Create/Sign-in toggle, email + password, error line, demo
account button; signed-in summary state. ⚠ Not a `<form>` (Enter doesn't submit),
no `autocomplete="email/current-password/new-password"`, toggle isn't tabs/`aria-pressed`,
error isn't `role="alert"` or tied via `aria-describedby`, no password visibility toggle
or strength hint beyond label. Spec fixes all of these; keep the "optional, chat without
an account" framing — it's the right microcopy.

### 2.9 Empty / waiting / error states

- **Idle empty:** headline "Meet someone new, keep the good ones." + explainer — good.
  ⚠ Same empty state shows while waiting and while matched-with-no-messages. Spec three
  distinct states: idle (value prop + Start CTA for mobile), waiting (animated searching
  indicator, elapsed time, queue position, widen stage in plain words, Stop), matched
  (partner intro card: alias/region/"Say hi" + safety line "Never share personal info").
- **Notices:** one amber bar for everything (info, success, error, call failure),
  auto-dismiss 4s, ⚠ no live region, ⚠ color-only severity. Spec: toast system —
  success (success border), info (brand), error (danger), each `role="status"`/`alert`,
  dismiss button, errors persist until dismissed.
- **Connection loss:** no offline/reconnecting UI at all in the shell. Spec: banner
  "Connection lost — reconnecting…" (warning) + queue/chat state preserved copy.
- **Upload:** "Uploading…" label swap only; spec progress bar on the photo card +
  failure retry. Size/type errors already specific — keep.

## 3. Mobile behavior (spec)

- Breakpoints: `<lg` single column; sidebar → sheet; persistent Start/Skip bar;
  header condensed (§2.1); thread actions overflow menu (§2.3).
- `h-dvh` + safe-area insets; composer stays above keyboard (visualViewport-aware or
  `dvh` + sticky), inputs `text-base` (16px) on mobile to stop iOS focus-zoom
  (current `text-sm` inputs trigger it).
- Targets ≥44px; modal = bottom sheet with drag handle, `max-h-[90dvh]`.
- Video PiP 96px wide on small screens; controls wrap to 2×2 if needed.
- Test matrix: 360×740, 390×844, 768×1024, 1280×800, 1920×1080; landscape phone call.

## 4. Microcopy

Voice: short, warm, plain. Keep: "Meet someone new, keep the good ones.", "Chat ended"
(generic by design — safety), "Optional — you can chat instantly without an account."
Fix/standardize:

| Current | Spec | Why |
|---|---|---|
| "Press Start Chat to meet someone new" | "Tap Start Chat to meet someone new" (touch) / keep verb-neutral "Start Chat to meet someone new" | Press is mouse-only language |
| "Finding someone…" (disabled button) | "Looking for someone…" + elapsed + "Stop" | Disabled button reads as broken |
| "filters widened to find you a match faster" | "We widened your filters a little to find a match" | Plain words, no system-speak |
| "Tip: create a free account so this friend survives browser resets." | "Add a free account so you don't lose this friend." | "Survives browser resets" is dev-speak |
| "With Stripe keys configured this opens Stripe Checkout; locally it uses the demo toggle." | (hide in prod) "Secure checkout by Stripe. Cancel anytime." | Dev copy in user UI |
| "Switch back to Free (demo)" | "Switch back to Free" (+ demo tag only in dev) | Same |
| "That image could not be sent right now." | Keep generic (safety) | Correctly non-leaking — do not "improve" |
| Error: "Email or password is incorrect." | Keep | Doesn't leak which field |
| "Somewhere" (no region) | "Location hidden" | "Somewhere" reads like a bug |
| "Ephemeral Match" | "Random match · ends when you skip" | Ephemeral is jargon |

Safety copy (new): matched-state line "Chats are anonymous. Never share your address,
phone, or passwords." Report confirm: "Report {alias}? The chat will end." Block confirm
as §2.3. 18+ notice stays at CTA and in account modal.

## 5. Accessibility audit

Current state: **one** `aria-label` in the entire UI (photo reveal button), zero
`role`s, zero focus-visible styles, zero associated labels. Target WCAG 2.2 AA.

### 5.1 Focus
Inputs use `outline-none` + border-color change only; buttons have no focus style at
all — keyboard users are blind. Spec: global `:focus-visible` 2px `brand` ring with
2px offset in `globals.css`; never `outline-none` without replacement.

### 5.2 Dialogs (all four modals + lightbox)
No `role="dialog"`/`aria-modal`, no `aria-labelledby`, no initial focus, no trap, no
Esc, no focus return, close button is bare "✕" with no label. Spec: shared `Modal`
primitive implementing all of it; `aria-label="Close"`; backdrop click retained.

### 5.3 Labels & semantics
Associate every label (`htmlFor`/`id`) in Sidebar + Modals; composer/photo/close/badge
get `aria-label`s; online dot + PRO + ✓ get sr text; Pro grid becomes a table; account
toggle becomes tabs or `aria-pressed`; mute/camera get `aria-pressed`; sidebar toggle
gets `aria-expanded`; landmarks labelled.

### 5.4 Live regions & announcements
Message list `role="log" aria-live="polite"` (or polite announcer for partner messages
only); notice toasts `role="status"`/`alert`; incoming call `role="alertdialog"`;
queue position/widen changes polite; typing indicator `aria-hidden` visual + sr status
throttled. Friend-request arrival announced.

### 5.5 Keyboard
Full tab order: header → CTA → profile/filters → thread actions → composer. Esc closes
modal/lightbox/sheet. Enter sends, Shift+Enter newline. Shortcuts (desktop, documented
in a `?` popover): `Esc` end/close, `Ctrl/Cmd+→` skip — only when not typing in a field.
Skip link "Skip to chat" as first focusable.

### 5.6 Contrast & color-only meaning
See §1.2 table. Online/offline, notice severity, friend state, and call state must not
be color-only — pair with text/icon (mostly copy fixes above).

### 5.7 Motion & zoom
`prefers-reduced-motion`: disable smooth scroll, pulses, modal transitions. Layout must
survive 200% zoom / 320px width without horizontal scroll (header/thread-bar fixes in
§2.1/§2.3 are prerequisites). Text floor 12px (§1.3).

## 6. Top 10 fixes to implement now (priority order)

1. **Mobile Start/Skip persistent bar + sidebar as overlay sheet** — primary actions are
   currently buried/crushing chat on phones. `src/app/page.tsx`, `src/components/Sidebar.tsx`
2. **Global focus-visible ring; remove bare `outline-none`** — keyboard users currently
   can't see focus anywhere. `src/app/globals.css`, `Sidebar.tsx`, `Modals.tsx`, `ChatStage.tsx`
3. **Modal primitive: dialog semantics, Esc, focus trap/return, labelled close** — all
   four modals + lightbox. `src/components/Modals.tsx`, `src/components/ChatStage.tsx`
4. **Associate all form labels + aria-labels** (composer, photo, badge, close, dots).
   `Sidebar.tsx`, `Modals.tsx`, `ChatStage.tsx`, `Header.tsx`
5. **Contrast fixes:** black text on success buttons (2.54:1 today), bold ≥16px on
   brand/danger buttons, own-bubble timestamp off `blue-100`. `Header.tsx`, `ChatStage.tsx`, `Modals.tsx`, `Sidebar.tsx`
6. **Use tailwind tokens, ban arbitrary hex + off-palette colors** (`text-white/black`,
   `bg-black`, `blue-100`). All components + `tailwind.config.ts` (tokens already exist)
7. **Live regions:** message log, toasts replacing amber notice bar, incoming-call
   alertdialog, queue announcements. `ChatStage.tsx`, `page.tsx`
8. **Header + thread-bar mobile overflow** (condense header, overflow menu for
   Report/Block) + confirm sheets for Report/Block. `Header.tsx`, `ChatStage.tsx`
9. **`h-dvh`, safe-area insets, 16px mobile inputs, ≥44px targets.**
   `page.tsx`, `ChatStage.tsx`, `Header.tsx`, `globals.css`
10. **Distinct idle/waiting/matched empty states + reduced-motion support + age-input
    blur validation.** `ChatStage.tsx`, `Sidebar.tsx`, `globals.css`
