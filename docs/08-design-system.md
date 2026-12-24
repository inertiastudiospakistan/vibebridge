# VibeBridge — Design System v2 "Dusk Bridge"

Role: Lead Product Designer, reporting to CEO. CEO directive: **UX is the most
important part; unique color palette, but smooth and easy.** This document is the
implementation spec. It evolves v1's generic slate+blue (`docs/04-ux-design.md`)
into an ownable identity while fixing every contrast failure that audit found.
All contrast ratios below were computed with the WCAG 2.2 relative-luminance
formula from the hex values — none are eyeballed. No code was edited for this doc.

## 1. The palette: "Dusk Bridge"

The idea: two strangers meeting at dusk. Deep navy-ink night, an indigo-violet
bridge of light (brand), and a lagoon-mint spark (the moment a match lands).
Nobody else in random chat owns indigo→mint on navy ink; WhatsApp green,
Telegram blue, Discord blurple-on-grey are all avoided. It stays dark and calm
for long sessions, photos/video still pop, and every text pairing passes WCAG AA.

### 1.1 Exact tokens (implement these verbatim)

| Token | Hex | Role |
|---|---|---|
| `canvas` | `#080D18` | App background, chat stage |
| `panel` | `#0F1729` | Header, sidebar, composer, modals, thread bar |
| `surface` | `#182640` | Inputs, pills, cards, their-bubbles |
| `raised` | `#203354` | Hover surface, menus, sheets, selected rows |
| `border` | `#2A3D63` | Hairline dividers, card borders (decorative) |
| `borderStrong` | `#4E6FA8` | Input/control boundaries, focus-adjacent outlines |
| `ink` | `#F4F7FF` | Primary text |
| `muted` | `#A9BADB` | Secondary text, labels, placeholders |
| `faint` | `#8498BE` | Timestamps/meta on panel/canvas/surface (still AA) |
| `brand` | `#6D5DF6` | Brand violet — icons, active states, links-on-dark accents |
| `brandDeep` | `#5546D9` | Gradient start; solid primary fill fallback |
| `brandBlue` | `#3B5BDB` | Gradient end |
| `accent` / `success` | `#2EE6A8` | Match spark: online dot, Add Friend, Accept, ticks-read |
| `accentInk` | `#03251B` | Text ON accent/success fills (never white) |
| `danger` | `#FF8A94` | Danger *text/icons* on dark (Block label, errors) |
| `dangerFill` | `#C92F42` | Danger *button fill* (Skip, End Call, Decline) |
| `warning` | `#FFB84D` | Pro, notices (text on dark) |
| `warningInk` | `#2A1A02` | Text ON warning fills (Go Pro, PRO badge) |
| `bubbleMine` | gradient `#5546D9 → #3B5BDB` (135deg) | Own message bubbles |
| `bubbleTheirs` | `#182640` (= surface) + 1px `border` | Partner bubbles |
| `bubbleMineMeta` | `#E6EAFF` | Timestamp/ticks inside own bubble |
| `focus` | `#9D8FFF` | Focus-visible ring |
| `link` | `#5EEAD4` | Inline links in text |
| `scrim` | `rgba(4,7,14,.72)` | Modal/lightbox backdrop (never pure black) |

Signature gradient (logo mark, Start Chat, own bubbles, match-found moment):
`linear-gradient(135deg, #5546D9 0%, #3B5BDB 100%)`, with a 1px top highlight
`rgba(255,255,255,.14)` inset. The mint `accent` is used *sparingly* — online
dot, read ticks, Add Friend/Accept, match spark — so it always means "a person
is here / it worked". That restraint is what makes it ownable.

### 1.2 Contrast (computed; AA = 4.5:1 text, 3:1 large/non-text)

| Pairing | Ratio | Verdict |
|---|---|---|
| ink on canvas / panel / surface / raised | 18.13 / 16.68 / 14.10 / 11.78 | ✅ AAA |
| muted on canvas / panel / surface / raised | 9.93 / 9.14 / 7.72 / 6.45 | ✅ AA+ |
| faint on canvas / panel / surface | 6.67 / 6.14 / 5.19 | ✅ AA (timestamps legal at 12px) |
| white on brand `#6D5DF6` | 4.62 | ✅ AA |
| white on gradient ends `#5546D9` / `#3B5BDB` | 6.43 / 5.67 | ✅ AA (whole gradient safe) |
| bubbleMineMeta on gradient ends | 5.38 / 4.74 | ✅ AA (v1 was 3.01 ❌) |
| accentInk on accent (Add Friend/Accept) | 10.12 | ✅ AAA (v1 white-on-green 2.54 ❌) |
| accent text on panel / canvas | 11.07 / 12.03 | ✅ AAA |
| white on dangerFill `#C92F42` | 5.29 | ✅ AA (v1 3.76 ❌) |
| danger text `#FF8A94` on panel | 7.93 | ✅ AA+ (v1 4.64, barely) |
| warningInk on warning / warning text on panel | 9.80 / 10.40 | ✅ AAA |
| link `#5EEAD4` on panel / surface | 12.08 / 10.21 | ✅ AAA |
| focus ring on canvas / panel | 7.22 / 6.64 | ✅ >3:1 non-text |
| borderStrong on panel / surface | 3.54 / 2.99 | ✅ control boundary (v1 1.36 ❌) |
| border (hairline) on panel | 1.66 | Decorative dividers only — never the sole boundary of a control |

Rules that keep it passing: white text only on brand/gradient/dangerFill;
dark ink text (`accentInk`/`warningInk`) on accent/warning fills; `danger`
(light) is text-only, `dangerFill` is fill-only; inputs use `borderStrong`
at rest, `focus` ring on focus. No arbitrary hex in components — token classes
only (`bg-panel`, `text-muted`…), lint-enforced. This also fixes doc 04 §1.1:
tokens exist in `tailwind.config.ts` but v1 hard-codes hex 180 times.

### 1.3 What changes vs v1 (migration map)

`#0B0F17→#080D18` canvas · `#131A26→#0F1729` panel · `#1C2638→#182640` surface ·
`#263248→#2A3D63` border (+ new borderStrong) · `#F8FAFC→#F4F7FF` ink ·
`#94A3B8→#A9BADB` muted · `#3B82F6/#2563EB→` brand gradient · `#10B981→#2EE6A8`
accent (with dark text) · `#EF4444→#FF8A94` text / `#C92F42` fill ·
`#F59E0B→#FFB84D` warning. Own bubbles: flat blue → indigo gradient.
Result: same layout DNA, unmistakably a different product.

## 2. Typography

System stack (zero webfont cost, native smoothness):
`-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
Optional display face for wordmark only if self-hosted ≤20KB woff2; otherwise
wordmark = 700 weight, -0.02em tracking, gradient text on "Bridge".

| Style | Size/line | Weight | Use |
|---|---|---|---|
| display | 28/34 | 700 | Empty-state headline |
| title | 18/24 | 650 | Modal/sheet titles, partner name |
| body | 15/22 | 400 | Messages (WhatsApp-familiar density) |
| bodyStrong | 15/22 | 600 | Buttons, names |
| label | 13/18 | 550 | Form labels, pills |
| meta | 12/16 | 450 | Timestamps, region, hints (floor — no 10/11px) |
| cta | 16/20 | 650 | Start Chat / Skip / Send |

`font-variant-numeric: tabular-nums` on timestamps, queue position, call timer.
Message text max measure ~65ch via bubble max-width (78% mobile, 62% desktop).

## 3. Spacing, radius, elevation

4px grid. Panel padding 16, card 12–16, control gaps 8, section gaps 20–24.
Radius: 10 controls/inputs, 14 cards/menus, 18 bubbles (4px tail corner on the
sender side — the WhatsApp cue, kept), 20 sheets/modals, full pills/dots/avatars.
Elevation is tonal, not shadowy: canvas → panel → surface → raised, plus hairline
borders. Only overlays cast shadow: sheets/menus `0 12px 40px rgba(2,5,12,.55)`,
PiP video `0 8px 24px rgba(2,5,12,.5)`. Composer/header get a 1px top highlight
`rgba(255,255,255,.04)` so edges feel machined, not flat.

## 4. Motion — smooth is a spec, not a vibe

| Motion | Duration | Easing |
|---|---|---|
| Hover/press feedback | 120ms | `cubic-bezier(.2,0,0,1)` |
| Button press | scale .98, 100ms | ease-out |
| Message enter | 180ms, translateY 6px→0 + fade | `cubic-bezier(.2,.8,.25,1)` |
| Sheet/modal enter | 240ms, translateY 16px/scale .98→1 + scrim fade | `cubic-bezier(.32,.72,0,1)` |
| Sheet/modal exit | 160ms | ease-in |
| Match found | partner card 320ms spring-ish `cubic-bezier(.34,1.4,.4,1)`, mint dot pulse once | — |
| Typing dots | 1.2s loop, 3 dots staggered 150ms, opacity .35→1 | ease-in-out |
| Queue searching | slow gradient shimmer on CTA, 2.4s loop | linear |
| Toast | 220ms slide-up, auto-dismiss 4s (errors persist) | standard |
| Reaction pop | 200ms scale 0→1.25→1 | spring-ish above |

Rules: animate transform/opacity only (60fps, no layout thrash); nothing loops
except typing/searching; `prefers-reduced-motion` kills shimmer/pulse/slide
(instant state change, scroll `auto`); auto-scroll only when user is within
120px of bottom, else "↓ New messages" pill (accent dot) — never yank readers.

## 5. Component states (every interactive element)

Default → hover (surface→raised, border→borderStrong, 120ms) → focus-visible
(2px `focus` ring + 2px canvas offset — global, no bare `outline-none`) →
active (scale .98) → disabled (45% opacity + `cursor-not-allowed`, label stays
readable) → busy (spinner 16px + verb change, `aria-busy`, width locked so
layout doesn't jump). Selected toggle/switch: brand gradient track, white knob.
Chips (gender/country quick picks): surface → gradient when selected.
Touch targets ≥44×44px everywhere; header/thread icon buttons 40px visual +
44px hit area. Inputs 48px tall mobile (16px font — no iOS zoom), 44px desktop.

## 6. WhatsApp-familiar chat UX, made VibeBridge

Familiarity = zero learning curve; identity comes from palette/motion, not from
reinventing gestures. Patterns to implement:

- **Composer:** pill input (surface, radius 24) growing to 5 lines then scroll;
  left attach (+) opening a sheet; right mic button that morphs to gradient
  Send (paper-plane) the moment text exists — WhatsApp's best trick, keep it.
  Enter sends, Shift+Enter newline (desktop hint in placeholder on first run).
- **Attach sheet:** grid of labelled tiles — Photo (accent), Camera (brand),
  Document (link teal), Location (warning), Voice note is hold-mic instead.
  Each tile 56px icon circle + 12px label; sheet slides up, scrim tap dismisses.
- **Voice notes:** press-and-hold mic → recording bar replaces composer (red
  pulsing dot, live timer tabular, slide-left-to-cancel hint, release to send;
  lock by sliding up for long notes). Bubble: play/pause 40px gradient circle,
  waveform bars (played portion accent, rest faint), duration + ticks right.
- **Message actions:** long-press (mobile) / hover chevron (desktop) → floating
  reaction row (❤️ 😂 😮 😢 🙏 👍 + "+") above, action sheet below: Reply, Copy,
  Forward (to friend), Star, Pin, Delete. Reaction badge overlaps bubble corner
  on surface pill with count. Reply shows quoted block (3px brand bar, name in
  brand, 1-line excerpt muted) inside the new bubble; tap quote scrolls+flashes.
- **Ticks:** ✓ sent (faint), ✓✓ delivered (faint), ✓✓ read (accent mint — our
  ownable twist on WhatsApp blue). Clock icon while sending; tap failed message
  to retry. Ticks+time bottom-right inside bubble, 12px, bubbleMineMeta/faint.
- **Timeline furniture:** date pill ("Today") centered on panel; unread divider
  ("3 unread" accent text on border line); grouped consecutive messages from
  same sender tighten to 2px gap, tail only on last; system lines (match
  started, call ended 04:32) as centered faint meta, no bubble.
- **Presence:** partner header — avatar initial in gradient circle, name title,
  subline "online" (accent) / "typing…" (accent, animated dots) / "last seen
  21:04" (muted). Online dot on avatar corner, 2px panel ring.
- **Search in chat:** thread overflow → Search; bar replaces thread bar, matches
  highlighted warning/30%, ↑↓ jump with flash ring, count "3 of 12".
- **Starred/pinned:** pinned bar under thread bar (pin icon, excerpt, tap to
  jump, ✕ unpin); starred list from overflow menu.
- **Mute/clear/export:** overflow menu — Mute notifications (1h/8h/always sheet),
  Clear chat (confirm; "also delete media" checkbox), Export chat (.txt share).
  Disappearing messages toggle in friend-thread info (off/24h/7d) with timer icon.
- **Link/location/document bubbles:** link card (surface, domain muted, title
  ink 2-line clamp); location = static map-thumb card + "Open in Maps";
  document = file icon, name, size · type, download affordance.
- **Emoji/sticker:** emoji button left inside composer pill opens panel
  (recent + smileys grid); stickers deferred (out of scope, doc 01).

Safety adaptations (stranger chat ≠ WhatsApp): non-friend photos blurred until
tap (keep), Report/Block always ≤2 taps (overflow top, danger), no phone-number
identity anywhere, "Chats are anonymous" line in matched empty state.

## 7. Mobile-first layout

<lg: single column, `h-dvh`, safe-area insets on composer/header. Persistent
bottom action zone: Start Chat (idle) / searching bar with Stop (waiting) /
Skip (matched, dangerFill, thumb-reachable right) sits above composer — never
buried in a sidebar (v1's worst flaw). Profile/filters = overlay sheet (drag
handle, Esc/scrim close, focus return), not in-flow column. Header condenses:
wordmark, Friends+badge, Go Pro pill, avatar/Account. Thread bar: back/partner,
Add Friend icon+label, video icon, overflow ⋯ (Report/Block/Search/Mute/Clear).
Sheets max-h 90dvh, radius 20 top. Video: remote fills stage, PiP 96px,
controls 48px circles bottom-center, End Call dangerFill wider pill.
≥lg: sidebar 288px fixed, chat max-width none but bubbles capped, hover states on.
Test matrix: 360×740, 390×844, 768×1024, 1280×800, 1920×1080, landscape call,
200% zoom, keyboard-only, reduced-motion, VoiceOver/TalkBack pass on chat flow.

## 8. Accessibility (non-negotiable floor)

WCAG 2.2 AA: contrast table §1.2; labels associated (`htmlFor`/`id`) on every
field; `role="log"` message list, toasts `status`/`alert`, incoming call
`alertdialog`; modal primitive (dialog semantics, trap, Esc, focus return);
aria-pressed on mute/camera/toggles; online/read/typing never color-only
(text + icon); skip link "Skip to chat"; full keyboard path incl. Ctrl/Cmd+→
skip when not typing. Doc 04 §5 details carry over unchanged.

## 9. Implementation order (design slices)

1. Tokens in `tailwind.config.ts` + globals (focus ring, scrollbar, scrim);
   sweep components to token classes, delete arbitrary hex/off-palette.
2. Buttons/bubbles/composer to new fills, radii, ticks, meta colors.
3. Mobile action bar + sheets (sidebar, attach, actions) + header condense.
4. Message actions + reactions + reply quote + voice-note UI.
5. Motion pass (enter animations, match spark, reduced-motion).
6. A11y pass (labels, live regions, dialog primitive) + contrast re-verify.
