# 07 — Psychology & Offer: how NextRando sells at human level

Team: behavioral science, offer/pricing architecture, copy/UX moments,
experimentation. Owner direction 26 Dec 2026: sell hard on real triggers.
This doc is the selling brain. Copy bank: `08-writers-copy-bank.md`.
Funnel machine: `09-selling-system.md`.

## The one-line truth

Random chat sells **agency inside randomness**. Pure random = novelty +
helplessness (wrong person, wrong country, wrong vibe, again). Every Pro
feature is a lever on that helplessness: choose who (gender/location),
choose how you're seen (Stealth/Boost), choose whether it ends (Reconnect).
Free proves the drug works. Pro removes the friction that hurts.

## Trigger map — feature by feature

| Feature | Primal trigger | Named effect | Peak moment | Line that lands |
|---|---|---|---|---|
| Gender filter | Desire + control: "stop wasting my skips" | Loss aversion (each wrong match = lost time), endowment after free taste | 1 free match used, taps filter again | "Your free one is gone. Keep choosing." |
| Location filter | Belonging + language comfort | In-group preference, processing fluency | Matched far away, conversation dies on language/timezone | "Same language. Same timezone. Better chats." |
| Stealth | Privacy + power: watch without being watched | Reactance (freedom from being tracked), status of the unseen | After first creepy/awkward chat; entering group rooms | "Be in the room. Nobody sees you arrive." |
| Boost | Status + envy + impatience: be picked, not queued | Positional goods, FOMO, near-miss (saw Spotlight cards get picked) | Waiting screen 20–30s; seeing Spotlight strip on home | "Everyone else waits. You go first." |
| Reconnect | Regret + curiosity: "that one was good" | Zeigarnik (unfinished conversation), loss aversion with real 24h clock | Chat ends after 1+ min; home count teaser | "That chat doesn't have to be over. 24 hours." |

Cross-cutting: **endowment** (free tastes then removal hurts more than never
having it — Kahneman), **near-miss** (count teaser: "3 people from today"
with names locked), **streak/quest** (daily quest + passport = return loop),
**anchoring** ($0.71/day vs $0.22/day), **decoy** (7-day pass makes 30-day
look sane, 90-day makes 30-day look safe), **peak-end** (sell at the end of
a good chat and at the start of a bad wait — never mid-chat, never before
first activation).

## Offer architecture — verdict: keep prices, sell the stack harder

Keep $4.99/7d · $9.99/30d · $19.99/90d, non-renewing. Do not change prices
in code. Per-day math is the anchor: **$0.71 → $0.33 → $0.22/day**.
"Less than a coffee for a month of being seen first."

Value stack order on every paywall (desire first, features last):
1. Be seen first (Boost 3/day + Spotlight)
2. Choose who (unlimited gender + location)
3. Get them back (Reconnect 24h)
4. Disappear when you want (Stealth)
5. Priority queue, 15MB photos, saved history

Trial design (endowment machine): gender 1/day, location 1/day, Boost
1/week — each taste is real, each removal is felt the same session/day.
Reconnect free = real count only (near-miss). Never give the whole feature
free; never block activation (first chat always free, no paywall before it).

## Paywall moments ranked (conversion vs annoyance)

1. **Free filter used** — user taps filter after taste. Sheet. Highest intent.
2. **Reconnect teaser tap** — count seen, names locked. Sheet.
3. **Good chat ended** (≥1 min) — end-screen card + toast. Peak-end.
4. **Waiting 30s** — inline Boost card, never blocks Stop. Impatience peak.
5. **Boost expired / free Boost used** — "back of the line" sting. Inline.
6. **Home Boost/Spotlight/Reconnect cards** — always-on soft sell.
7. **First chat done** — once-ever intro, soft. Never before activation.

Caps: max 1 sheet/session, 2 soft cards/day, dismiss = 24h silence on that
moment, never mid-chat, never after report/block, never to active Pro.

## A/B test plan (when traffic allows; guardrails always)

| Test | Primary | Guardrail | Stop rule |
|---|---|---|---|
| Waiting-card at 15s vs 30s | paywall→buy | queue abandon | abandon +10% |
| Reconnect count vs count+first-name initial | teaser→buy | report rate | reports +20% |
| Boost free 1/week vs 1/day first week | trial→buy 14d | match wait for free | free wait +25% |
| 30d preselected vs 90d preselected | ARPPU | refund rate | refunds >8% |
| "Go first" vs "Be seen first" headline | Boost take rate | — | — |

Low-traffic rule: below ~1k weekly actives, run one test at a time,
minimum 2 weeks, decide on direction not significance theatre.

## Metrics that prove it's working

Activation (first match), trial take per feature, paywall view→buy by
moment, ARPPU, pass mix (7/30/90), refund rate, Boost usage/day per Pro,
Reconnect accept rate, D1/D7 return, free-user match wait (boost fairness).
