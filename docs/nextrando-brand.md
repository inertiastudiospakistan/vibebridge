# NextRando — Brand System v1

**Name:** NextRando · **Domain (locked, not yet bought):** nextrando.chat
**Product truth:** International, adults-only (18+) random-to-friend chat. No sign-up.
Text / photo / voice / video, 1-on-1 roulette + group rooms (cap 6), games, stickers,
GIFs. AI companion bots fill quiet rooms and are **always labelled**. Pro adds Stealth,
gender and location filters.
**Positioning in one line:** The playful random chat you can actually stay in — hit Next
until a stranger becomes a friend, with safety and honesty built in, not bolted on.

Assets live in `public/brand/`. Machine-readable tokens: `docs/nextrando-tokens.css`
and `docs/nextrando-tokens.json` (same values as this doc — code agent: apply those,
don't re-pick hexes).

---

## 1. Tagline

### Primary
> **Hit Next. Meet someone new.**

Why: it teaches the core mechanic (the Next button is literally in the name), promises
the outcome (a new person, not a date), works in a button, an ad, an app-store subtitle
and a spoken sentence, and translates cleanly. No dating signal, no loneliness bait.

### Alternatives (approved pool — use contextually, don't mix two in one surface)
1. **Someone new is one tap away.** — hero/subhead (carried over from VibeBridge; it was already good)
2. **Random people. Real conversation.** — SEO titles, press, comparison pages
3. **No sign-up. Just say hi.** — ads, landing hero where friction is the objection
4. **Talk to a stranger. Keep a friend.** — friends/retention features, group rooms
5. **Shuffle the world. Keep the good chats.** — social/video, playful campaigns

### Safety line (footer, safety page, press — never as a headline joke)
> Moderated, adults-only, and honest about who's human.

### Naming rules
- Always **NextRando** (one word, capital N, capital R). Never "Next Rando", "nextrando"
  in prose (domain/URL lowercase is fine), never "NR".
- The button/verb is **Next** (capitalised when naming the control): "Tap Next to shuffle."
- A match is a **Rando** only in playful copy ("your next Rando"); in safety, legal,
  billing and moderation copy say "person", "partner" or "user". Never call a human a bot
  or a bot a person.
- AI companions: **"AI companion"** + visible **AI** badge. Internal/bot display names may
  be playful, but the badge is non-negotiable and never hidden behind a tap.

### Feature naming (keep plain where money/safety is involved)
| Feature | Public name | Notes |
|---|---|---|
| Paid tier | **NextRando Pro** | Passes: **Week Pass / Month Pass / Season Pass** (7/30/90 days, non-renewing — say so) |
| Peer invisibility | **Stealth** | Always clarify: "invisible to other users, never to moderation" |
| Gender filter | **Gender filter** | Factual only; never "chat with girls" |
| Location filter | **Location filter** | Country/region level; never exact location |
| Group rooms | **Rando Rooms** | Cap 6; "rooms", not "parties/lives" |
| Keep a match | **Keep** (button) / **Kept friends** (list) | Warmer than "add friend", owns the tagline idea |
| Shuffle action | **Next** | Skip/leave = **End chat** (plain, for safety clarity) |
| Report/block | **Report** / **Block** | Never cute names here. Ever. |

---

## 2. Voice & tone

**Voice:** a friendly host at a good party — warm, quick, dry-humoured, zero hype.
Short sentences. Specific over superlative. International plain English (no US slang
walls, no idioms that break in translation).

### Do
- Say the true, checkable thing: "Block in one tap. Reports are reviewed by a person."
- Name the 18+ rule plainly and early. Name AI labelling proudly — it's a feature.
- Be playful about the *mechanic* (shuffle, next, random), serious about *people*.
- Use "someone", "people", "friends" — the product is conversation, not conquest.
- Empty states help: "Quiet right now. An AI companion can keep you company — it's
  labelled AI, and a human match will replace it."

### Don't
- ❌ Dating/adult signal: no "hot", "sexy", "singles", "flirt", "girls waiting", hearts
  as the hero motif, camera-selfie stock photos, nightclub dark-neon styling.
- ❌ Fake proof: no invented online counters, testimonials, star ratings or "millions
  chatting now" unless literally true and auditable that day.
- ❌ Loneliness exploitation: no "nobody talks to you?" / therapy claims. We sell
  conversation, not treatment.
- ❌ Safety overclaim: "safer", never "100% safe"; moderation is a process, not a
  guarantee; "anonymous" never becomes "untraceable".
- ❌ Gender bait in ads/SEO even though a filter exists. Describe filters factually.
- ❌ Cute names for report/block/end/billing. Clarity is the brand there.

### Examples
| Surface | ✅ Say | ❌ Don't say |
|---|---|---|
| Hero | "Hit Next. Meet someone new. No sign-up — text, voice or video." | "Chat with hot strangers instantly!!" |
| Match found | "You're in. Say hi 👋" *(one emoji max, in-product only)* | "A girl is waiting for you…" |
| AI match | "This is an AI companion (labelled AI). A human match will take over when one's free." | "Meet Sara, 24, near you" *(for a bot — banned)* |
| Pro | "Stealth: other users can't see you. Moderation still can. That's the deal." | "Become completely invisible and untraceable" |
| Report confirm | "Reported. A person will review it. They're blocked for you now." | "Oopsie! We yeeted that rando 🚀" |
| Paywall | "Month Pass — 30 days, one payment, no auto-renew." | "Unlock unlimited girls forever 🔥" |

---

## 3. Logo

### Concept — "The Next Bubble"
A rounded **speech bubble** (chat, instantly) containing a bold **double chevron »**
(the Next / fast-forward gesture — the product's core verb and the first word of the
name). The first chevron is white (the person you're with), the second is **lime**
(the next person — the random spark). Bubble tail points down-left, classic chat.

Why this and not the alternatives:
- **Dice/shuffle arrows alone** read as gambling or a music app; **a face/camera** reads
  as video-dating; **a heart** is dating, banned. Bubble + » is chat + next in one glyph.
- Two shapes, two colours, thick strokes (6.5/64 units): legible at **16px** (verified by
  rendering 16/24/32/48px — bubble and both chevrons survive), recognisable as a social
  avatar at 32px, no fine detail to lose.
- Ownable: competitors own a camera (OmeTV), a roulette wheel, an emerald. Nobody in
  random chat owns a lime-tipped » in a violet bubble.

### Files (`public/brand/`)
| File | Use |
|---|---|
| `logo.svg` / `logo.png` (990×240) | Primary lockup, light backgrounds |
| `logo-dark.svg` | Lockup on ink/dark backgrounds |
| `logo-mark.svg` / `logo-mark.png` (512) | Avatar, social profile, app icon source |
| `favicon.svg` | Browser favicon |
| `og-image.svg` / `og-image.png` (1200×630) | Open Graph / Twitter / WhatsApp share card |
| `icon-192.png`, `icon-512.png`, `icon-96.png` | PWA `purpose: any` |
| `icon-maskable-512.png` | PWA `purpose: maskable` (paper bg, mark inside safe zone) |
| `apple-touch-icon.png` (180) | iOS home screen (paper bg, no transparency) |

Wordmark in SVG is live text in Bricolage Grotesque ExtraBold with system fallbacks —
when the webfont is loaded it renders exactly; PNG exports are the fallback everywhere
else. "Next" in ink, "Rando" in Shuffle Violet (on dark: paper + violet-light).

### Clear space & minimum size
- Clear space = height of one chevron (≈¼ mark width) on all sides.
- Minimum: mark 16px, lockup 96px wide. Below that use the mark alone.
- Don't recolour, outline, rotate, add shadows/gradients, stretch, or put the violet
  mark on violet/lime/coral fills. Approved grounds: Warm Paper, white, Ink (use
  `logo-dark.svg`), photos only if a paper/ink plate sits behind the lockup.

---

## 4. Colour — "Shuffle Pop on Warm Paper"

### Why distinct from the old VibeBridge palette
Old: lavender `#F6F5FB`, ink `#14122B`, violet `#6D4AFF`, coral `#FF6B6B`, mint `#0FBF8F`.
It was pretty but generic-soft, and two of its fills failed accessibility with white text
(coral 2.78:1, mint 2.37:1). NextRando keeps the *light, friendly, non-nightclub* idea —
that part was right and is our safety signal vs dark dating-style competitors — and
changes the temperature and the spark:
- **Warm cream paper** instead of cool lavender: daytime, café, friendly; distinct from
  Discord blurple-on-grey, Telegram blue, WhatsApp green, and every dark roulette UI.
- **Lime spark** replaces coral+mint as the accent: playful, Gen-Z, "new person" energy;
  coral-pink gradients are dating-app territory (Tinder et al.) and are demoted to a
  rare decorative/danger role. Lime is a *fill* colour with ink text (13.53:1), never
  small text on paper.
- **Violet deepened** `#6D4AFF → #5A32F4`: white text goes 5.15:1 → **6.57:1**, and it
  holds up next to lime without vibrating.

### Palette (light theme is the default brand theme)
| Token | Hex | Role / usage |
|---|---|---|
| `--nr-paper` | `#FFF8EC` | App/page background. The brand ground. |
| `--nr-surface` | `#FFFFFF` | Cards, sheets, their chat bubbles, inputs |
| `--nr-ink` | `#1B1235` | Primary text, headings, ink buttons |
| `--nr-muted` | `#57506E` | Secondary text, labels |
| `--nr-faint` | `#6E6785` | Timestamps/meta (still AA at 12px) |
| `--nr-violet` | `#5A32F4` | **Shuffle Violet** — primary buttons, links, own bubbles, logo |
| `--nr-violet-deep` | `#4520C8` | Primary hover/pressed, gradient end |
| `--nr-violet-soft` | `#EDE8FF` | Selected chips, info fills, Pro highlights |
| `--nr-lime` | `#C8F04B` | **Spark Lime** — Next button accent, match-found, 18+/new badges, confetti. Fill only, ink text on it |
| `--nr-lime-deep` | `#3F6212` | Lime as *text*/icon on paper (success-adjacent, "online") |
| `--nr-sky` | `#35B6E8` | Decorative secondary (illustration, game accents). Fill/decor only |
| `--nr-sky-deep` | `#0369A1` | Sky as text (info links/labels) |
| `--nr-coral` | `#FF6B5E` | Decorative confetti only. Never a text ground, never primary |
| `--nr-danger` | `#C81E1E` | Block/End/report fills + danger text |
| `--nr-success` | `#067647` | Success text/fills, kept-friend confirmations |
| `--nr-warning` | `#B54708` | Warning text |
| `--nr-warning-fill` | `#FDBA2D` | Warning/Pro badge fill (ink text on it) |
| `--nr-border` | `#E4DCCB` | Hairline dividers (decorative only) |
| `--nr-border-strong` | `#8A8171` | Input/control boundaries |
| `--nr-focus` | `#5A32F4` | Focus ring (2px + 2px paper offset) |
| `--nr-scrim` | `rgba(27,18,53,.55)` | Modal backdrop (ink-tinted, never pure black) |

Signature gradient (sparingly: match-found moment, Pro hero, OG art):
`linear-gradient(135deg, #5A32F4, #4520C8)` — white text passes on both ends.
No violet→pink/coral gradients anywhere (dating signal).

### Contrast — computed (WCAG 2.2 relative luminance, from the hexes above)
AA = 4.5:1 normal text, 3:1 large text / non-text UI.

| Pairing | Ratio | Verdict |
|---|---|---|
| ink on paper / surface | 16.79 / 17.73 | ✅ AAA |
| muted on paper / surface | 7.16 / 7.56 | ✅ AAA |
| faint on paper / surface | 5.05 / 5.33 | ✅ AA (12px timestamps legal) |
| white on violet / violet-deep | 6.57 / 9.16 | ✅ AA / AAA (primary button, own bubbles) |
| violet text on paper / surface / violet-soft | 6.22 / 6.57 / 5.50 | ✅ AA (links, selected chip text) |
| ink on violet-soft | 14.85 | ✅ AAA |
| ink on lime | 13.53 | ✅ AAA (Next accent, badges) |
| lime on violet (logo chevron, non-text) | 5.01 | ✅ >3:1 |
| lime-deep text on paper / surface | 6.70 / 7.08 | ✅ AA |
| sky-deep text on paper / surface | 5.62 / 5.93 | ✅ AA |
| ink on sky (decorative fill + label) | 7.60 | ✅ AAA |
| white on danger / danger text on paper | 5.74 / 5.43 | ✅ AA |
| success text on paper / white on success | 5.39 / 5.69 | ✅ AA |
| warning text on paper / ink on warning-fill | 5.14 / 10.33 | ✅ AA / AAA |
| border-strong on paper / surface | 3.64 / 3.85 | ✅ >3:1 control boundary |
| focus ring (violet) on paper | 6.22 | ✅ >3:1 |
| coral on ink (decor only) | 6.35 | Decorative; coral never carries text on paper |

Rules that keep it passing: white text only on violet/violet-deep/danger/success/ink;
ink text on lime/sky/warning-fill; lime/sky/coral are fills-or-decoration, their `-deep`
twins are the text versions; hairline `border` is never a control's only boundary.

### Dark theme (secondary — for chat stage / user preference, not the marketing face)
Marketing and first-run stay light (safety signal). If dark ships in-app, use these —
also computed: bg `#150E2B`, panel `#1F1640`, surface `#2A1E52`, ink `#FFF8EC`
(17.61 on bg), muted `#D8D0F2` (12.59), faint `#B3A8D9` (8.43), violet-light `#B7A6FF`
(8.77 on bg), lime `#C8F04B` (14.18 on bg), danger-light `#FFA198` (8.66 on panel),
sky-light `#7DD3FC` (10.10 on panel). Primary buttons stay violet `#5A32F4` + white.

---

## 5. Typography

| Role | Font (Google Fonts) | Weights | Why |
|---|---|---|---|
| Display / headings / wordmark | **Bricolage Grotesque** | 600, 700, 800 | Characterful, slightly wonky grotesque — playful without being a novelty font; owns headlines vs Inter-everywhere competitors |
| Body / UI / chat | **Figtree** | 400, 500, 600, 700 | Friendly geometric humanist, excellent small-size legibility for chat, wide Latin-ext coverage for ES/PT/DE/FR/TR/PL |
| Fallbacks | `system-ui, 'Segoe UI', Roboto, 'Noto Sans', sans-serif` | — | Noto Sans covers scripts Figtree doesn't (Arabic, Devanagari, Thai…) — load per-locale, don't force Latin fonts on them |

Load: `https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap`
Self-host in production if possible (privacy + speed); `font-display: swap` either way.

### Scale (1.25 ratio, 16px base; line-height in tokens)
| Token | Size | Use |
|---|---|---|
| `--nr-text-xs` | 12px | Timestamps, badges (never below 12) |
| `--nr-text-sm` | 14px | Meta, chips, secondary buttons |
| `--nr-text-base` | 16px | Chat messages, body, inputs (16 stops iOS zoom) |
| `--nr-text-lg` | 18px | Lead paragraphs, room names |
| `--nr-text-xl` | 22px | Card titles, sheet headings |
| `--nr-text-2xl` | 28px | Page headings |
| `--nr-text-3xl` | 36px | Section heroes |
| `--nr-text-4xl` | 48px | Landing hero (clamp 36→64 on wide screens) |

Headings: Bricolage, letter-spacing −0.02em, line-height 1.05–1.15.
Body/chat: Figtree, line-height 1.45 (chat 1.4). Buttons/chips: Figtree 600–700.
Numbers in counters/prices: `font-variant-numeric: tabular-nums`.
Sentence case everywhere (buttons too: "Start chatting", not "START CHATTING").

---

## 6. Design schema / tokens

Full values in `nextrando-tokens.css` / `.json`. Summary of the system:

**Spacing** (4px grid): 4, 8, 12, 16, 20, 24, 32, 40, 48, 64 (`--nr-space-1…16`).
Chat message gap 8, grouped same-sender 4; screen padding 16 mobile / 24 desktop;
card padding 20–24; section rhythm 48–64.

**Radius:** xs 8 (badges), sm 12 (inputs, chips-inner), md 16 (cards, bubbles),
lg 24 (sheets, hero cards), pill 999 (buttons, chips, Next). Playful = rounder than
corporate, never bubblegum: bubbles 18 with a 6px tail-corner on the sender side.

**Shadows** (ink-tinted, soft, warm — no grey corporate drop):
- `sm: 0 1px 2px rgba(27,18,53,.08)`
- `md: 0 4px 16px rgba(27,18,53,.10)`
- `lg: 0 12px 32px rgba(27,18,53,.16)`
- `pop: 0 6px 0 #4520C8` — the chunky "toy button" bottom edge, reserved for the
  primary Start/Next CTA (press = translateY(4px), shadow 0 2px 0). One per screen max.

**Buttons** (min height 48 primary / 44 others, pill, Figtree 700, sentence case):
- *Primary:* violet fill, white text, hover violet-deep, active scale .98.
- *Next (the hero action):* ink fill + lime » glyph, or lime fill + ink text on the
  match screen — the only lime button; it must be findable blindfolded.
- *Secondary:* white fill, 1.5px border-strong, ink text.
- *Ghost:* transparent, violet text. *Danger:* danger fill, white text (End/Block).
- *Disabled:* surface + faint text + no shadow; never opacity-only on violet.
- Focus-visible: 2px violet ring + 2px paper offset, on every interactive element.

**Chat bubbles:** mine = violet fill, white text, radius 18/18/6/18; theirs = white
fill, ink text, 1px border, radius 18/18/18/6; max-width 78% mobile / 65% desktop;
padding 10px 14px; timestamp faint 12px inside-bottom-right (mine: `#DCD2FF` on violet = 4.60:1, AA).
AI-companion bubbles get a persistent **AI** chip (violet-soft fill, violet text, 11px
700 uppercase) above the first bubble of each run — never colour-only signalling.
System messages: centred pill, violet-soft, muted text. Typing indicator: three dots
in a theirs-bubble, gentle bounce (see Motion).

**Chips:** pill, 32px height, surface fill + border; selected = violet-soft fill +
violet text + violet border; filter chips show state with icon + text, not colour alone.
Pro chip: warning-fill + ink text "PRO". AI chip as above. 18+ chip: lime + ink.

**Inputs:** white fill, 1.5px border-strong, radius 12 (composer: pill), 16px text,
placeholder muted (not faint), focus = violet border + ring; error = danger border +
danger helper text + icon. Composer send button = violet circle, white arrow.

**Cards/sheets:** white, radius 16–24, border hairline + shadow-sm; sheets slide up
with scrim. Room cards show avatar-stack (initials/patterns, never fake photos),
occupancy as "3 of 6" text, and a Join button — no fake "live now" counts.

**Avatars:** generated initial/pattern tiles in violet/sky/lime/coral tints with ink
initials. No stock faces, no gendered silhouettes, no camera imagery in marketing.

---

## 7. Motion

Playful but never nauseating; everything respects `prefers-reduced-motion`.
- **Match found:** bubble-pop scale .92→1 with overshoot, 280ms `cubic-bezier(.34,1.56,.64,1)`, one lime confetti burst (≤24 pieces, 600ms) — celebration, then calm.
- **Next shuffle:** outgoing card slides/fades 180ms, incoming pops 240ms. The » glyph nudges right 4px on hover/press.
- **Messages:** fade+rise 6px, 160ms ease-out. Typing dots bounce 1.2s loop, staggered.
- **Buttons:** press scale .98 / CTA translateY(4px) with shadow collapse, 90ms.
- **Sheets/modals:** slide/fade 220ms ease-out; scrim fades 180ms.
- No infinite ambient animation, no parallax heroes, no autoplaying video with sound.
  Reduced-motion: all of the above become instant opacity changes; confetti off.

## 8. Iconography

- Style: **rounded outline, 2px stroke, round caps/joins** (Lucide-style geometry),
  24px grid, filled variant only for active tab states and the Next » glyph.
- Colour: ink or muted at rest, violet when active, danger only for report/block/end.
  Lime icons only on ink/violet grounds.
- Core set: next », shuffle, message, mic, video, video-off, image, sticker, dice
  (games), users (rooms), shield (safety), flag (report), ban (block), eye-off
  (Stealth), crown/sparkle (Pro — sparkle preferred, crown reads dating-VIP), settings.
- Emoji: product content (stickers/reactions) yes; UI chrome no — icons do that job.
  Marketing copy: max one emoji, never in safety/billing copy.

## 9. Imagery & illustration

- Abstract confetti geometry (dots, pills, chevrons in violet/lime/sky/coral on paper)
  + real product UI screenshots (consenting test accounts, AI badges visible).
- ❌ No stock photos of attractive strangers, no selfie/camera hero shots, no couples,
  no nightlife. If a human appears, it's illustration, diverse, fully-clothed, mid-laugh
  at a conversation — and it still shouldn't be the hero.
- OG/social art follows `og-image.png`: paper ground, lockup top-left, one big Bricolage
  line, ≤3 pills, confetti sparse. Legible at WhatsApp thumbnail size.

## 10. Do / Don't — quick wall chart

| ✅ Do | ❌ Don't |
|---|---|
| Light paper ground, violet + lime pop | Dark neon "adult chat" look |
| "Hit Next. Meet someone new." | "Chat with hot singles near you" |
| AI badge on every AI companion | Bots posing as people, ever |
| Real counts or no counts | Fake "12,483 online now" |
| Plain Report / Block / End chat | Cute names for safety actions |
| Stealth explained with its limit | "Totally untraceable" promises |
| Sentence case, short sentences | SHOUTING, hype, emoji walls |
| Confetti + product UI | Stock faces / camera selfies |

---

*Brand v1 — for the rebrand build. Domain nextrando.chat is locked by the owner but
not yet purchased; nothing in this document authorises spending. Trademark/handle
clearance for "NextRando" should be re-checked at purchase time.*

---

## Implementation note (rebrand build, 26 Dec 2026)

Applied across the app: palette/tokens above, Bricolage Grotesque + Figtree via
`next/font/google` (self-hosted at build, system fallbacks), brand mark in header/
marketing shell, PWA manifest/icons/theme from `public/brand/`, OG card =
`public/brand/og-image.png`, Next/skip action = Spark Lime fill + ink text.
Canonical origin is env-ready: `NEXT_PUBLIC_APP_URL` (see `src/lib/seo.ts`), default
fallback `https://vibebridge.onrender.com` until `nextrando.chat` is bought and
resolving — then set the env to `https://nextrando.chat` and redeploy. Render
service name, GitHub repo, session cookie and localStorage keys intentionally keep
the old `vibebridge` identifiers (renaming them would break deploys/sessions).
