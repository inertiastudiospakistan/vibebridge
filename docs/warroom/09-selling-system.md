# 09 — Selling System: the machine, not just features

## Funnel map (free → paid)

```
Land (SEO/social) → Hit Next (activation, always free)
  → First good chat (peak-end) → taste: filter / Boost / Reconnect count
  → taste removed (endowment sting) → paywall at peak desire
  → pass picker (anchor $0.71/$0.33/$0.22 per day, 30d preselected)
  → checkout (demo now; Safepay/Verotel when approved)
  → Pro habit loop (3 Boosts/day, daily quest, passport, friends)
  → pass expiry win-back (real expiry, streak at risk)
  → referral (room invite / squad save / share moment)
```

Stage targets (targets, not claims): activation ≥40% of landers start a
chat; trial take ≥25% of actives/week; paywall view→buy 3–8% at peak
moments; pass mix 20/55/25 (7/30/90); refund <5%; Pro D7 return ≥50%.

## Trigger → offer → copy → price

| Trigger moment | Offer | Copy | Price frame |
|---|---|---|---|
| Filter taste used | Unlimited filters | "Your free one is gone. Keep choosing." | $0.33/day |
| Waiting 30s | Boost now | "Waiting is free. Being first is Pro." | 3/day in pass |
| Spotlight envy (home) | Boost + be picked | "Everyone else waits. You go first." | free 1/week taste |
| Good chat ends | Reconnect 24h | "That chat doesn't have to be over." | included |
| Count teaser | Names + ask-back | "{n} people. Window closes in 24h." | included |
| Creepy chat / room entry | Stealth | "Nobody sees you arrive." | included |
| Pass expiry −1d | Renew pass | "Your Boosts end tomorrow." | 90d $0.22/day |
| Quest streak | Return + Pro habit | "2 chats to go. Boost makes them count." | — |

## Shipped selling surfaces (this pass)

Home Boost card + Spotlight strip + Reconnect teaser/list; waiting-screen
Boost card; post-good-chat toast + list refresh; Pro modal pass picker with
per-day anchor + plan selection into checkout; /pro offer stack; trial
notices in queue; invite Accept/Pass banner (consent = trust = conversion).

## Retention / renewal selling

Pass expiry: notify −3d/−1d/0 (real dates), sell 90d anchor at renewal.
Daily quest + passport stamps = return reason; Pro streak protection idea
queued. Friends/squad = switching cost. Boost daily refill = habit cue
("3 fresh Boosts today").

## Referral / viral loop

Squad save → friends; group room invite link (queued); Save Moment PNG
share (shipped); "Beat the Bot" social armour; Reconnect accept = second
user pulled back in. Every loop brings a human — liquidity is the product.

## Social selling angles feeding funnel

Moments, not features: lost-good-chat (Reconnect), queue-skip (Boost),
Next-50-times (curiosity), labelled-AI honesty (trust), room chaos (groups).
1 short/day, hook in 2s, end on Hit Next. Copy bank §social hooks.

## Checkout friction audit

Now: demo toggle instant (no card) — friction zero, revenue zero. Real
rails pending written category approval: Safepay first ask, Verotel
fallback. When approved: set provider env keys, webhook already drives
entitlement, test $4.99 pass end-to-end, refund path test, then flip
ALLOW_DEMO_BILLING off. Guest checkout stays (account prompt after pay).

## Metrics dashboard list

Activation, matches/user, trial take per feature, paywall views/buys by
moment, pass mix, ARPPU, refund rate, Boost/day/Pro, Reconnect
request→accept, D1/D7/D30, free match wait, gender balance, report rate.

## 30-day selling experiments (ranked by expected revenue impact)

1. Waiting-card timing 15s vs 30s (impatience peak capture)
2. Reconnect teaser: count vs count+initial (near-miss strength)
3. Pass picker preselect 90d vs 30d (ARPPU anchor)
4. Free Boost 1/day in first week vs 1/week (endowment depth)
5. Post-good-chat card vs toast only (peak-end capture)
6. Spotlight strip position above fold on mobile (envy surface)
7. Expiry win-back copy: loss frame vs gain frame
8. Filter paywall headline A/B ("Keep choosing" vs "Stop wasting skips")
