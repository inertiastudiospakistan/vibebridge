# NextRando — Finance + Pricing

> **Rebrand note (26 Dec 2026):** product renamed VibeBridge → **NextRando** (domain `nextrando.chat` locked, not yet bought). Historical references below updated to the new name; live URL/repo unchanged until the domain is bought.

**Owner:** Pakistan-based, selling internationally in USD. **Budget:** lowest possible start (~$10/yr domain, Render free).
**Product:** 18+ international random chat, Next roulette 1-on-1 + groups, no sign-up, disclosed AI bots, fun pack, Pro tier (demo). Live: https://vibebridge.onrender.com
**Date / evidence:** Web research checked 25 Dec 2026. Prices/policies change; every processor figure below must be re-confirmed in writing for *this exact category* before integration. This is not tax/legal advice.

---

## 0. Verdict in one page

1. **Launch free. Do not pay a processor annual fee yet.** Monetisation trigger (all, not any): ≥3,000–5,000 MAU **and** peak ≥150–300 concurrent *humans* (bots excluded) **and** median match wait <10s **and** report/block rate stable for 2+ weeks. Below that, expected payers (~1% of MAU) cannot cover Verotel's €500/yr or CCBill's ~$1,950/yr registration, and a paywall on a thin pool kills the liquidity that is the product.
2. **Cheapest legal route if it approves the category in writing: Safepay (Pakistan).** 3.2% + Rs 30 on international cards, no setup/monthly fee, settles to a Pakistani bank in PKR [1][2]. The open question is not price, it is whether Safepay's acquiring bank accepts 18+ random/dating-adjacent chat. Disclose the exact product; get approval, MCC and reserve terms in writing. **Never misclassify as generic SaaS** to Safepay, Paddle, Stripe or anyone — that is how funds get held and merchants get MATCH-listed.
3. **Fallback international route: Verotel Basic.** Published 15.5% + €500/yr, +1.5% on rebills, 10% rolling reserve for 26 weeks, no per-chargeback fee [3][4]. Expensive but it is built for adult/dating-adjacent billing and publishes its rate card. **Unverified gate:** whether Verotel onboards a Pakistan-resident merchant and pays out to a Pakistani bank (published payout rails are SEPA / wire / US ACH / cheque, wire to non-EU/UK $30 [3][4]). Ask before building anything.
4. **CCBill is not a starter route for a Pakistan owner**, despite a reported dating rate of 5.9% + $0.55: current card-brand registration is $950 (Visa) + $1,000 (Mastercard), adult rates are reported at 10.8–14.5%, rates are not published, and listed payouts are US ACH / SEPA [5][6] — i.e. a foreign entity/bank problem on top of ~$1,950/yr fixed cost.
5. **Paddle and Lemon Squeezy are out by policy, not price.** Paddle prohibits "adult and other age-restricted content and services, including … dating services/applications" (AUP updated 13 Apr 2026) [7]. Lemon Squeezy prohibits sexually-oriented content and dating sites, has closed new sign-ups, and shuts down 31 Mar 2027 [8]. Their 5% + 50¢ is irrelevant.
6. **Stripe and PayPal cannot onboard a Pakistan-resident business** as of Dec 2026 [9][10]. Payoneer is a payout/receiving rail, not a consumer subscription checkout; Wise does not give USD account details to Pakistan-address residents [9][10]. A US LLC/Stripe Atlas ($500) is not a starter move: banking for Pakistan-resident owners is restricted (e.g. Mercury prohibits Pakistani residents [10]) and the category stays high-risk anyway.
7. **Pricing: pass-first, not subscription-first.** 7-day Pass **$4.99** non-renewing, 30-day Pro **$9.99** non-renewing at launch; add auto-renewing $8.99/mo only after descriptor/refund/chargeback behaviour is proven. Regional pricing down to $2.99–$3.99. No coins/gems economy at launch.
8. **Safety is never paywalled.** Report, block, leave/next, age gate, moderation, ban evasion controls: free forever, for everyone, including non-payers and banned users' appeal route.

---

## 1. Payment routes for a Pakistan owner selling digital subscriptions internationally

| Route | Published / reported cost | Payout to Pakistan | Category fit for 18+ random chat | Verdict |
|---|---|---|---|---|
| **Safepay (PK gateway)** | Domestic 2.9% + Rs 30; **international cards 3.2% + Rs 30**; wallets 1.5%; Raast ~1%; no setup/monthly; dispute Rs 3,000; instant payout 1.5% [1][2] | Yes — settles PKR to Pakistani bank, normally next working day [2]; foreign-currency sales settled in PKR at acquirer FX rate [1] | **Unknown.** Needs CNIC + bank certificate + NTN for sole proprietor [2]. Must disclose 18+ random chat, age assurance, moderation, bots | **First ask.** Cheapest by ~12 points if approved in writing |
| **PayFast / other PK gateways** | Reported: foreign cards ~3.5%, setup Rs 20,000 non-refundable [2] | Yes, PKR | Unknown, same disclosure test | Second local ask; worse fixed cost than Safepay |
| **Verotel Basic** | **15.5% flat + €500/yr** (renewal waived at ≥€100/wk sales), +1.5% rebills, no setup/chargeback/refund fees, **10% reserve / 26 weeks**, +2.5% rate surcharge if chargeback ratio hits 1% [3][4] | Yoursafe account, then SEPA €7.50 / UK £15 / **other countries $30 wire** [4]. **Pakistan merchant onboarding + payout unverified** | Core business is adult/webcam/dating-adjacent billing since 1998 [3] | **Fallback.** Only after written confirmation on PK onboarding/payout |
| **Verotel Premium** | 14.0% → 13.0% by weekly volume (€1k → €40k+/wk), €25/wk fee under €1,000/wk, +1.5% rebills, 10%/26wk reserve [3][4] | As above | As above; reportedly needs 6 months processing statements [4] | Later, once >~€1,000/wk |
| **CCBill** | Rates **not published**. Reported: dating 5.9% + $0.55, adult/high-risk **10.8–14.5%**, small-ticket (<$10 avg) +3% on some plans, reserve ~5% (8–26 wks by plan), chargeback $25 on most plans [5][6]. Card-brand registration **$950 Visa + $1,000 Mastercard** [6] | Listed: US ACH ($5 fee, $25 min), SEPA ($10, $50 min) [6]. No Pakistan rail listed | Yes — dating/adult specialist; MCC/registration required | Not at start: fixed cost + foreign payout entity. Revisit >$10k/mo |
| **Epoch / Segpay** | Reported ~15% (Epoch, volume-tiered), Segpay custom quote; annual scheme fees ~$1,450–$1,950 [5] | Foreign rails | Yes, adult specialists | Quote only at scale; no published advantage over Verotel |
| **Paddle (MoR)** | 5% + 50¢ | MoR payout incl. Pakistan sellers generally [10] | **Prohibited:** adult/age-restricted + dating services/apps [7] | **No.** Do not apply under a sanitised description |
| **Lemon Squeezy (MoR)** | 5% + 50¢ | — | **Prohibited:** sexual content, dating sites; **closed to new sign-ups, stops 31 Mar 2027** [8] | **No** |
| **Stripe / PayPal direct** | n/a | **Pakistan not a supported country for either** (Dec 2026) [9][10] | Stripe also restricts adult/dating-adjacent | **No** for a PK-resident business |
| **Payoneer** | Receiving 1% (non-local currency, $1 min); card payment-request up to 3.99% + 49¢; bank withdrawal ~1.2–4% FX; $29.95/yr if <$6,000 received/yr [10] | Yes — withdraw to PK bank in PKR; Meezan/HBL integrations, PRC by email [9] | It is a receiving/payout rail for clients/marketplaces, **not a consumer checkout** with recurring billing, descriptors, dispute tooling for thousands of $5 buyers | Useful only as a payout destination if a processor pays to it; not the checkout |
| **Wise** | Sender-side ~$8–13 per $1,000 to a PK bank [9] | **No USD account details / balance holding for Pakistan-address residents**; others can send PKR to your IBAN [9][10] | Not a checkout | No |
| **App stores (later)** | Apple 15% Small Business Program (else 30%, subscriptions 15% after year 1); Google Play subscriptions 15% (10% + 5% billing in US/UK/EEA/AU/JP from 2026); Apple dev $99/yr, Google $25 once [11] | Store payouts to PK developers with tax forms | Random/anonymous chat is a removal-risk category on iOS; age/safety review is the gate, not the fee | Phase 3 only, if a native app survives review. Web/PWA first |
| **Crypto** | Low % fees, no chargebacks | Exchange off-ramp to PKR, tax still due | Trust/conversion killer for mainstream $5 buyers; regulatory and accounting burden | No |
| **US LLC + Stripe/high-risk acquirer** | Atlas $500 one-time [9] + registered agent, tax filings, banking | Banking restricted for PK-resident owners [10] | Category still high-risk; Stripe AUP still applies | Only if >$5–10k/mo sustained and with legal/tax advice |

### What "net of fees" actually looks like on a $9.99 sale

| Route | Processor take | Refunds/CB allowance (3%) | FX/payout (est.) | **Kept** | Cash timing |
|---|---:|---:|---:|---:|---|
| Safepay intl card | ~$0.43 (3.2% + Rs 30 ≈ $0.11) + tax on fees | $0.30 | in PKR settlement rate | **~$9.10–9.25 (~92%)** | Next working day [2] |
| Verotel Basic | $1.55 | $0.30 | $30/wire amortised | **~$7.90–8.05 (~80%)**, of which 10% ($1.00) held 26 weeks | Weekly invoice + ~14 days [4] |
| CCBill adult (mid 12.5%) | ~$1.25 | $0.30 + $25/CB risk | foreign account costs | **~$8.30 (~83%)** before $1,950/yr registration | Weekly [6] |
| App store 15% | $1.50 | store refund policy | store FX | **~$8.20 (~82%)** | Monthly |

Planning number used below: **keep ~80% of gross on Verotel, ~92% on Safepay**, before Pakistan tax and infra. The 12-point gap is why the Safepay written-approval question is worth asking first, and why misclassification to get Safepay/Paddle pricing is still not worth it — a terminated account with held funds and a MATCH listing costs more than 12 points.

### Payout-to-Pakistan reality

- Money must land through formal banking channels to keep tax treatment clean (see §2) and to get a Proceeds Realisation Certificate (PRC). Payoneer-to-Meezan/HBL emails a PRC [9]; a direct wire to a PK bank produces one via the bank.
- Verotel's 10%/26-week reserve means **first-year cash is ~10% behind revenue for six months**; model it as working capital, not profit. Post-cancellation balances can be held ~6 months [3].
- Wire fees punish small payouts: $30 per Verotel wire means payout monthly at most until volume >$2,000/mo, never weekly.
- Keep a USD/foreign-currency export account conversation with the bank: SBP rules reported in 2026 require banks to open a foreign-currency export account alongside the rupee account for IT companies/freelancers, retaining USD 5,000/mo or 50% of export proceeds, whichever is higher [9]. Verify current SBP circular with the bank.

---

## 2. Tax / NTN / PSEB notes (Pakistan)

- **NTN + filer status first.** For an individual, CNIC acts as NTN once registered on FBR IRIS, but filer (Active Taxpayers List) status requires filing the return; non-filers pay double withholding [12].
- **Section 154A withholding on export-of-services proceeds:** **0.25%** if computer software / IT / IT-enabled services **and** PSEB-registered; **1%** in any other case; deducted by the bank when foreign-exchange proceeds are realised; treated as final tax when the return is filed. Finance Act 2026 extended 0.25% to tax year 2029 (30 Jun 2029) [12][13].
- **PSEB registration:** Rs 1,000/yr new, Rs 2,000/yr renewal (freelancer), needs personal NTN (no business name), CNIC both sides, personal bank account certificate [12][13]. On $10,000/mo that is the difference between $25 and $100/mo withholding — register before first payout, give the certificate to the bank.
- **Classification risk to confirm with a tax adviser:** whether consumer subscriptions to a chat platform count as IT/IT-enabled service exports at 0.25%, or "any other export of services" at 1%. Budget at **1%** until advised otherwise; the difference does not change any decision below.
- **80% remittance condition** is reported as a condition for concessional IT-export treatment — i.e. bring the money into Pakistan through banking channels, do not park it offshore [13].
- **Foreign VAT/GST/sales tax:** a high-risk IPSP (Verotel/CCBill) or a PK gateway (Safepay) is **not automatically a merchant of record** for EU VAT / UK VAT / US sales tax the way Paddle was. Ask each processor in writing who is liable for VAT on digital services to EU/UK consumers, and price tax-inclusive. This is an open compliance item, not a rounding error, at EU scale.
- Keep per-payout records: processor statement, PRC, bank credit, refund/CB log. Sole proprietor vs company (SECP) decision can wait until revenue is real; NTN + PSEB + filer cannot.

---

## 3. Competitor pricing (checked Dec 2026, USD, varies by country/store)

| Product | Free | Paid entry | Top / other | What the money buys |
|---|---|---|---|---|
| **Emerald Chat** | Unlimited random text/video/group, interest tags | **Gold ~$5.89/mo** (web; store reporting ~$9.99) | Platinum ~$12.89–12.99/mo add-on (store ~$19.99); badge ~$35.67/3mo [14][15] | Gender filter, priority matching, picture sending, no ads; Platinum adds country/language filters |
| **Azar** | Free matching | **Plus $10.99/30d** | **Premium $22.99/30d**; Video Chat Plus $14.99; gems $0.99–$37.99 (US App Store; Play items to $399.99) [16][17] | Gender/region preference (gems per connection, ~19 gems reported), filters, ad-free |
| **Yubo** | Free core (18+ since 1 Nov 2025) | **Power Pack $18.99/mo, $13.99/wk** (US reporting; some storefronts lower) | Elite $23.99/mo; Turbo $5.99 [14][18] | Visibility/boosts, filters, group livestream perks |
| **Monkey** | Free basic | Plus **$6.99/7d or $13.99/30d**, first week discounted $4.89 [19] | Plus+ for unlimited gender filter (Plus caps at 150) [19] | Gender filter (rationed), coins, profile unlocks |

**Read:** the market sells *choice* (gender/country/language preference) and *priority*, at **$5.89–$18.99/mo**, with weekly packs priced punitively ($13.99/wk Yubo, $6.99/wk Monkey) to push monthly. Gems/coins exist to obscure per-match cost — Azar deducting gems per filtered connection, including instantly-skipped ones, is exactly the pattern that generates refunds and chargebacks [17]. NextRando, an unknown web brand with disclosed bots, cannot price at Yubo/Azar levels and should not copy the gem economy.

---

## 4. Free vs paid matrix

### Free forever (growth + safety — never paywalled)

| Feature | Why free |
|---|---|
| Next roulette 1-on-1 + group rooms, unlimited skips | Liquidity is the product; metering Next kills the pool |
| Report, block, leave instantly, mute, blur/hide own video | Safety is never paywalled — also a processor/card-network expectation for this category |
| Age gate, moderation, ban enforcement, appeal route | Same; paid unban / paid invisibility from moderation is prohibited as a product rule |
| Interest tags, language preference, basic region pool | Matching quality for everyone; Emerald gives interest matching free [15] |
| Disclosed AI bots when pool is thin, clearly labelled | Honesty; charging to remove bots you inserted is a refund/chargeback factory |
| Fun pack basics: emoji, stickers, icebreakers, effects, polls/games (core set) | Retention/shareability; this is the differentiator vs bare roulette |
| Text chat, reconnect, friend add (mutual), basic themes | Habit loop |
| Privacy controls: hide location precision, no-download defaults, data deletion | Trust; never sell privacy back to users |

### Pro (paid) — sells preference, priority, expression; never safety or people

| Pro feature | Notes |
|---|---|
| **Preference filters:** country/region, language, interest priority; gender preference as a *soft priority*, not a guarantee | This is what competitors monetise [14][15][16]. Soft/guarantee-free wording cuts refund claims ("I paid and still got…") and pool starvation. Expect disagreement with Product/Safety — see §9 |
| **Priority queue** in matching (faster match, first in group rooms) | Must not starve free users below usable wait times; cap priority share |
| **Re-match / recent partners:** reconnect with recent mutual-positive chats, larger history | High intent, low abuse surface |
| **Group perks:** create private rooms, larger room cap, host controls (kick/mute in own room) | Host controls are room management, not platform moderation |
| **Expression pack:** full stickers/GIFs/effects/soundboard, custom themes, profile frame/badge, animated avatar | Cosmetic, zero safety impact |
| **Translation** (live text translation) if/when built | Real cost per use — legitimately paid; Azar bundles translation as a headline feature [16] |
| **Ad-free** (if/when ads exist) | Do not introduce ads just to sell removal at this scale |
| **Higher limits:** more friend slots, longer vanishing-message options, doodle/passport extras | Convenience, not core access |

### Explicitly not for sale

Paid unban or ban-shortening; hiding from reports/moderation; seeing who reported/blocked you; location precision of others; "verified female/male" guarantees; contact-detail scraping; messaging users who blocked you; any minor-adjacent anything (18+ only, no exceptions); removing bot disclosure labels.

---

## 5. Rates

### Launch price card (USD, tax-inclusive)

| Product | Price | Renewal | Rationale |
|---|---:|---|---|
| **7-Day Pass** | **$4.99** | **Non-renewing** | Impulse price under Monkey's $6.99/wk [19]; non-renewing kills "forgot to cancel" chargebacks, the #1 dispute type in this category |
| **30-Day Pro** | **$9.99** | **Non-renewing at launch** | Under Azar Plus $10.99 [16], above Emerald Gold $5.89 [14] — justified only if fun pack + groups + priority are real |
| 30-Day Pro auto-renew | $8.99/mo | Auto, after Phase 2 proof | Discount for commitment once descriptor, cancel flow and refund behaviour are proven; +1.5% Verotel rebill surcharge applies [3] |
| 90-Day Pro | $19.99 | Non-renewing, Phase 2 | No annual plan: churn + refund exposure + reserve lock-up make annual bad value for both sides here |
| Day/Weekend pass | $2.99 / 24h | Non-renewing, test only | Small tickets suffer fixed fees (Rs 30 Safepay; CCBill +3% under $10 avg [6]) and count fully in chargeback ratios |

### Regional pricing (by payment-card country, not IP alone)

| Tier | Markets (examples) | 7-Day | 30-Day |
|---|---|---:|---:|
| A | US, CA, UK, EU, AU, NZ, Gulf, SG, JP, KR | $4.99 | $9.99 |
| B | LatAm, Eastern Europe, SE Asia, TR, ZA | $3.49 | $6.99 |
| C | PK, IN, BD, NG, EG, ID, PH, VN | $1.99–2.49 | $3.99 |

Regional pricing is anti-arbitrage only if keyed to billing country + card BIN country; IP-only PPP will be VPN-farmed within a week. Pakistan users paying via Safepay wallets/Raast (1–1.5% [1]) at Tier C PKR prices are the one segment where local rails beat Verotel on both fee and conversion.

### Price experiments (only after monetisation trigger; one variable at a time)

1. 30-Day $7.99 vs $9.99 vs $12.99 — metric: payer conversion × refund rate, not gross.
2. 7-Day $3.99 vs $4.99 vs $5.99 — metric: pass→30-day upgrade rate within 14 days.
3. Non-renewing vs auto-renew $8.99 — metric: 90-day net revenue per payer after refunds/CBs.
4. Paywall moment: on filter click vs after 3 completed chats vs group-host attempt — metric: conversion and match-pool health (free wait time must not degrade).
5. Regional Tier B/C depth — metric: payer conversion and card-country mismatch/fraud rate.
Minimum read: ~200 payers per arm before calling a winner; below that it is noise, keep the simpler price.

---

## 6. Unit economics

### Assumptions (stated so they can be argued with)

- Payer conversion: **0.3% of MAU pessimistic / 1.0% base / 2.5% optimistic.** Free web random chat with no app-store presence should plan on the low end until proven.
- Blended gross ARPPU: **$8/mo** (mix of $4.99 passes, $9.99 months, regional discounts, some repeat pass buyers).
- Net keep: **80% Verotel / 92% Safepay** (§1), before PK tax (0.25–1%, §2) and infra.
- Video cost driver is TURN relay: ~0.9 GB per relayed call-hour at 1 Mbit/s each way, ~2.5 GB/hr at 720p; typically 0–50% of calls relay, ~15% average reported [20][21]. Cloudflare Realtime TURN $0.05/GB after 1,000 free GB/mo vs Twilio $0.40–0.80/GB [20][21] — an 8× decision. Self-hosted coturn egress ~$0.01–0.09/GB [21]. **Text chat infra is negligible; video relay and human moderation are the real variable costs.**
- Render list (Dec 2026): web Starter $7 (512 MB), Standard $25 (2 GB), Pro $85 (4 GB); Postgres $6 (256 MB) / $19 (1 GB) / $40 (2 GB) + $0.30/GB storage; Key Value (Redis) $10 (256 MB) / $20 (1 GB); free web sleeps after 15 min, free Postgres expires in 30 days; bandwidth overage $0.15/GB [22][23].

### Revenue scenarios (monthly, gross → net at Verotel 80%)

| MAU | Payers @0.3% / 1% / 2.5% | Gross @1% | Net @1% (Verotel) | Net @1% (Safepay 92%) |
|---:|---:|---:|---:|---:|
| 100 | 0 / 1 / 3 | $8 | $6 | $7 |
| 1,000 | 3 / 10 / 25 | $80 | $64 | $74 |
| 10,000 | 30 / 100 / 250 | $800 | $640 | $736 |
| 100,000 | 300 / 1,000 / 2,500 | $8,000 | $6,400 | $7,360 |

At 0.3% conversion divide by ~3.3; at 2.5% multiply by 2.5. ARPPU is the second lever: a $12.99 price that halves conversion loses to $9.99.

### Cost ladder (monthly, infra only — excludes owner time, moderation labour, marketing)

| MAU | Stack | Infra range | Notes |
|---:|---|---:|---|
| 100 | Render free + domain (~$1/mo amortised) | **$0–13** | Free tier sleeps ~1 min wake [23]; acceptable for testing, not for a public launch push |
| 1,000 | Starter web $7 + Postgres $6 (+ Redis $10 only if needed) + TURN free tier | **$13–38** | First paid step is always-on web + non-expiring Postgres = $13 [22] |
| 10,000 | Standard web $25 ×1–2 + Postgres $19–40 + Redis $20 + TURN $0–100 (Cloudflare) + bandwidth | **$70–250** | TURN estimate: 10k MAU × ~0.5 connected hr/mo × 15% relay × ~1–2.5 GB/hr ≈ 750–1,900 GB → $0–45 on Cloudflare, $300–750 on Twilio [20][21]. Vendor choice is the budget |
| 100,000 | Multiple web instances, Postgres $55–100+, Redis $60–100, TURN/SFU for groups, bandwidth, monitoring, backups | **$600–3,000+** | Plus the cost that actually scales: human moderation, support, age-assurance vendor. Budget those separately from ~10k MAU |

### Break-even

Net per payer ≈ $8 × 80% = **$6.40/mo** (Verotel) or $7.36 (Safepay).

| Fixed monthly cost to cover | Payers needed (Verotel) | MAU needed @1% conversion |
|---|---:|---:|
| $13 (always-on minimum) | 3 | ~300 |
| $70 (infra + Verotel €500/yr amortised ~$42 + domain) | 11 | ~1,100 |
| $150 (10k-MAU stack, low end) | 24 | ~2,400 |
| $1,500 (100k-MAU stack, mid) | 235 | ~23,500 |

**Read:** infra break-even is easy; *processor fixed fees and liquidity* are the binding constraints. That is why the trigger in §0 is 3,000–5,000 MAU, not 300. On Safepay (no annual fee) monetisation could start ~1,000 MAU if category approval exists. On CCBill, $1,950/yr registration alone needs ~26 payers/mo before infra — another reason it is not the starter route.

### When to upgrade infra (triggers, not dates)

- Free → Starter $7 + Postgres $6: first public launch / first real users who must not hit a sleeping site or expiring DB.
- Add Redis $10: when presence/matchmaking state outgrows single-instance memory or a second instance is added.
- Standard $25 / second instance: p95 match latency or CPU >70% sustained at peak, or peak concurrent humans >~500.
- TURN: Cloudflare free 1,000 GB first; self-host coturn on a cheap high-bandwidth VPS when relay GB/mo makes $0.05/GB > VPS cost; never Twilio list price at scale [20][21]. Cap video bitrate (≤720p, adaptive down) — bitrate is a finance decision.
- Postgres $19/$40: connection count / RAM pressure, not MAU vanity. Enable backups before first paying user, not after.
- Leave Render free/Hobby assumptions behind at ~50–100k MAU: re-price on VPS/managed equivalents; Render convenience premium is fine until it is the margin.

---

## 7. Refunds, chargebacks, fraud

- **Category baseline is brutal:** online dating chargeback rates are reported at 1.5–3%, adult 3–5%, against network monitoring thresholds around 1–1.5% (Mastercard ECM: ≥100 chargebacks **and** ≥1.5% of prior-month sales; Visa VAMP: 1,500 disputes+fraud reports and 1.5% in major regions from Apr 2026) [24][25]. Small merchants die by their *processor's* lower internal limit long before network programmes — Verotel adds +2.5% at a 1% chargeback ratio [3]. **Operating target: <0.65% chargebacks, hard alarm at 0.9%.**
- **Biggest lever is product design, not dispute fighting:** non-renewing passes (no forgotten renewals), clear statement descriptor (recognisable name + support URL), price shown before payment with renewal terms in plain language, one-click cancel/refund, email receipt, reminder before any auto-renewal.
- **Refund policy:** full refund on request within 48h if Pro features unused; pro-rata after; refund first, argue never — a $9.99 refund is cheaper than a $25 chargeback fee (CCBill [6]) / Rs 3,000 dispute (Safepay [1]) plus ratio damage. Publish the policy where the price is.
- **Friendly fraud / "my kid / I don't recognise this":** descriptor + receipt + IP/device logs retained for representment; 3-D Secure where the processor supports it (liability shift on fraud disputes).
- **Card testing & stolen cards:** velocity limits per IP/device/card BIN, CAPTCHA on checkout, block disposable-email + high-risk BIN combos, minimum first-purchase checks. A random-chat checkout with no account is a card-testing magnet; require an account/email for Pro even though chat itself is no-sign-up.
- **Age fraud:** paying does not prove 18+. Age assurance is a Safety/Legal control; Finance must not sell "Pro = verified adult" unless verification actually exists.
- **Bot-economy fraud:** disclosed bots must never be purchasable, giftable or counted in any paid metric; paying users matched to bots without disclosure is a refund/chargeback and reputational event.
- **Reserve planning:** hold 10% (Verotel reserve) + one month of refunds as untouchable cash until the reserve starts releasing at month 7.

---

## 8. Phased recommendation

**Phase 0 — Free launch (now).** Domain ~$10/yr, Render free → $13/mo always-on at public launch. No processor contract, no annual fees. Instrument: MAU/DAU, peak concurrent humans, match wait, session length, report rate, return rate, filter-click intent (show Pro as "coming soon" with price — measure clicks, take no money). In parallel, send the two written questions: (a) Safepay — will you approve 18+ random chat, what MCC/reserve/terms? (b) Verotel — do you onboard Pakistan-resident merchants and pay to a Pakistani bank? Register NTN/filer + PSEB (Rs 1,000) [12].

**Phase 1 — Monetise at trigger.** Trigger: 3,000–5,000 MAU, ≥150–300 peak concurrent humans, median match <10s, stable safety metrics, filter-click intent suggesting ≥30–50 payers. Launch 7-Day $4.99 + 30-Day $9.99 non-renewing, regional tiers, on Safepay if approved else Verotel Basic. Refund policy and descriptor live before first charge.

**Phase 2 — Optimise.** Auto-renew $8.99/mo option, 90-Day $19.99, price experiments (§5), Verotel Premium negotiation past ~€1,000/wk [3], translation as paid feature if built. Revisit CCBill/Epoch/Segpay quotes only past ~$5–10k/mo gross, with payout-entity advice.

**Phase 3 — Scale channels.** Native apps + store billing at 15% [11] only if store review passes for random chat; ads only if they do not degrade match quality; US entity only with legal/tax advice and sustained five-figure monthly gross.

**Kill / pause rule:** if at 10,000 MAU payer conversion is <0.3% after two price tests, the problem is product/pool quality, not price — stop spending on payment infrastructure and fix retention/liquidity first.

---

## 9. Expected disagreements with other teams

1. **Product/Growth vs Finance — gender preference.** It is the proven monetiser (Emerald/Azar/Monkey all paywall it [14][16][19]) and Finance wants it in Pro as a soft priority. Product/Safety may oppose on harassment, gender-imbalance and pool-starvation grounds. Finance position: soft preference, no guarantee, free users still match everyone; if Safety vetoes it entirely, expected conversion drops toward the 0.3% scenario and prices must fall or volume must rise.
2. **Safety vs Finance — account requirement for Pro.** Finance wants email/account + 3DS for fraud/chargeback defence; Growth wants no-sign-up purity. Compromise: chat stays no-sign-up, *paying* requires an account.
3. **Engineering vs Finance — video bitrate and TURN vendor.** 1080p-everywhere and Twilio TURN are 5–8× the relay bill of capped 720p on Cloudflare/coturn [20][21]. Bitrate caps are a margin decision.
4. **Marketing vs Finance — bots and "free" claims.** Disclosed bots keep a thin pool alive but must never be counted in MAU/concurrency sold to users or used to justify monetisation triggers. Any "unlimited free" claim must survive the Pro paywall existing.
5. **Legal vs Finance — classification.** Finance's cheapest routes (Safepay, and hypothetically Paddle) depend on category approval. Legal should veto any sanitised description to a processor; Finance agrees — written approval or Verotel pricing, no third option.
6. **Everyone vs Finance — launch timing.** Teams will want Pro live at launch because it exists in demo. Finance: a paywall before liquidity exists earns ~$6/mo at 100 MAU and costs €500/yr plus pool quality. Free first is not caution, it is arithmetic.

---

## 10. Invisibility + gender + location filtering (owner decision, 25 Dec 2026)

Implemented in code (`src/lib/entitlements.ts`, server-enforced in socketServer):

| Feature | Free | Pro |
|---|---|---|
| Own gender selection / own location sharing | ✓ always | ✓ |
| Age filter, Anywhere matching | ✓ | ✓ |
| Gender-match filter | 1 free filtered match/day | Unlimited |
| Location filter (country/city) | 1 free filtered match/day (**separate** allowance) | Unlimited |
| 🫥 Invisibility (hide online/typing/read receipts/city-country/mood, invisible entrance, ghost browse) | 🔒 locked toggles | ✓ |
| Safety: block/report/skip/blur/moderation | ✓ forever | ✓ identical |
| Paid unban / see-who-skipped-you / gender-verification claims | Never sold | Never sold |

**Finance verdict:** ship bundled in existing passes ($4.99/$9.99/$19.99), no add-on, no price
change. Gender filter is the primary conversion lever (proven category monetiser; justifies $9.99
vs Emerald Gold ~$5.89); location filter is a strong second; stealth is a retention/repeat-pass
sweetener, not a first-purchase seller. Separate 1/day trials beat a shared trial: each creates its
own success-then-paywall moment without burning the other. Trial consumed only on an actual match.

**Risks:** gender imbalance (paid male demand floods scarce women → churn → pool collapse) is the
biggest; expectation refunds ("paid, got bots/men") — bots must never be marketed as filtered
matches, copy promises preference not outcomes; processor category drift toward dating (disclose
as-is); stealth lurking in groups (peer-facing only, honest member count, never hidden from
moderation/hosts/reports).

**Finance dissent (recorded):** protective stealth (hide city, appear offline to strangers) should
ideally be free — charging for basic privacy, especially for women, risks backlash and contradicts
"never sell privacy back". Owner decision overrides for launch; revisit if backlash/report metrics
move. Guardrail metrics: trial→paid, female D7 retention (canary), report rate per 100 filtered
chats, refund reason coding, free vs Pro median wait. Pause trigger: female retention or report
rate deteriorates → throttle filtered share first, price second. Launch rule unchanged: free until
3–5k MAU + 150–300 peak humans; until then measure toggle/filter click intent.


## Sources

[1] Safepay pricing (2.9% + Rs 30 domestic, +0.3% international, 1.5% wallets, Rs 3,000/dispute): https://getsafepay.pk/pricing — corroborated https://paymentreview.com/reviews/safepay/
[2] Safepay vs PayFast fees, documents, payout timing (checked 25 Dec 2026): https://dpay.com.pk/blog/safepay-vs-payfast
[3] Verotel Basic 15.5% / Premium 13.0–14.0%, +1.5% rebills, 10%/26wk reserve, €500/yr: https://www.stagcms.com/blog/best-adult-payment-processors and https://paymentreview.com/reviews/verotel/
[4] Verotel payout rails/fees, Premium statement requirement, invoice timing: https://paymentsolutionshub.com/providers/verotel/ and https://thepornmaster.com/reviews/verotel
[5] CCBill/Epoch/Segpay/Verotel comparison, reported adult rates 10.8–14.5%, dating 5.9% + $0.55: https://thepaymentsedge.com/payments/processor-showdown-2025/ and https://www.cardfellow.com/blog/ccbill-review/
[6] CCBill unpublished rates, $950 Visa + $1,000 Mastercard registration, ACH/SEPA payout fees (checked 13 Dec 2026): https://bestforsmallbusiness.reviews/merchant-services/ccbill/
[7] Paddle Acceptable Use Policy — adult/dating prohibited (updated 13 Apr 2026): https://www.paddle.com/help/start/intro-to-paddle/what-am-i-not-allowed-to-sell-on-paddle
[8] Lemon Squeezy prohibited products (sexual content, dating sites); closed to new sign-ups, shutdown 31 Mar 2027: https://docs.lemonsqueezy.com/help/getting-started/prohibited-products
[9] PayPal/Stripe unavailable in Pakistan; Payoneer, Wise limits, SBP export account (Dec 2026): https://yarqat.com/insights/paypal-and-stripe-in-pakistan
[10] Receiving international payments in Pakistan — Payoneer fees, Wise USD-details block, Mercury/PK-resident restriction, MoR fees (checked 17 Dec 2026): https://founderpayouts.com/guides/receive-international-payments-pakistan/
[11] Apple/Google store commissions 15%/30%, 2026 Google schedule, dev fees: https://www.aicofounderstack.com/2026/12/07/app-store-vs-play-store-fees-in-2026-what-it-really-costs/
[12] Pakistan freelancer tax — s.154A 0.25% PSEB / 1% other, PSEB Rs 1,000/Rs 2,000, NTN/filer (Dec 2026): https://saqlyn.com/blog/freelancer-tax-pakistan/
[13] IT export tax extension to TY2029, 80% remittance condition: https://beancount.io/blog/2026/08/13/pakistan-it-freelancers-0-25-percent-pseb-2029-guide and https://kambohassociates.com/export-services-tax-exemption-pakistan
[14] Random-chat price comparison — Emerald Gold $5.89, Yubo Power $18.99/mo, Monkey Plus from $9.99 (checked 2 Dec 2026): http://pocketsquare.io/blog/best-random-chat-apps/
[15] Emerald Chat tiers — Gold ~$5.89, Platinum ~$12.89 add-on, free scope: https://vido.chat/blog/emerald-chat-review-alternatives
[16] Azar Plus $10.99/30d, Premium $22.99/30d, gems $0.99–$37.99+ (Dec 2026): https://omegletv.tv/apps/azar/
[17] Azar gem-per-connection behaviour and store price ranges: https://datingsites.app/guide/azarlive-review/ and https://scoredapps.com/apps/azar-chat-meet-friends/
[18] Yubo Power/Elite weekly/monthly store prices, 18+ since Nov 2025: https://www.designwithfocus.com/blog/best-random-video-chat-app/
[19] Monkey Plus $6.99/7d, $13.99/30d, $4.89 first week, filter caps: https://flirtyvideochat.com/gender-filter-video-chat-paywall-audit/
[20] TURN relay share (~15% avg, 0–50% range), Twilio $0.40–0.80/GB, GB per call-hour: https://airfone.app/blog/turn-server-cost
[21] Cloudflare TURN $0.05/GB after 1,000 free GB, coturn egress, 720p ~2.5 GB/hr: https://www.forasoft.com/blog/article/what-is-webrtc-156 and https://www.wordplus.cloud/blog/turn-server-cost
[22] Render pricing — web $7/$25/$85, Postgres $6/$19/$40, Key Value $10/$20 (checked Dec 2026): https://ethiodeploy.com/blog/hosting/render-vs-railway
[23] Render free-tier sleep/expiry, bandwidth $0.15/GB, workspace plans: https://blitz.cloud:443/guides/render-pricing/
[24] Chargeback thresholds — Mastercard ECM ≥100 + ≥1.5%, Visa VAMP 1,500 + 1.5%: https://legalclarity.org/high-risk-merchant-account-what-it-is-and-how-it-works/
[25] Dating/adult baseline chargeback rates 1.5–3% / 3–5%, monitoring programmes: https://mids.com/glossary/chargeback-rate
