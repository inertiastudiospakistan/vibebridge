# 13 — International Payments → PKR Payouts (Pakistan Owner)

Owner: International Payments & Payouts Specialist · Status: design for CEO approval · Date: 24 Dec 2026
Order: *"take payment in international currency that can be withdrawn in Pakistan in PKR"*
Companion docs: `10-payments.md` (payer experience, provider abstraction), `11-pakistan.md` (PKR rails).

> **Honest headline:** there is exactly **one** route today that accepts **both** a Pakistan-based
> merchant **and** the 18+ random-chat category without forming a foreign company: **Verotel**
> (Netherlands, adult biller, merchants worldwide) at adult rates (~15.5%). The cheapest route —
> **Safepay international cards at 3.2% + Rs 30, settled in PKR to a Pakistani bank** — is real and
> published, but whether Safepay/its acquirer will approve this category is **unverified** and must
> be answered in writing before building on it. Everything else either prohibits the category
> (Paddle, 2Checkout, Stripe), prohibits Pakistan-resident merchants (Stripe, Mercury, Wise
> Business), or requires a foreign entity (CCBill, Epoch, Segpay). Plan: **apply to Verotel and
> Safepay in parallel; launch international on whichever approves first in writing; keep both
> behind the provider abstraction from doc 10.**

---

## 1. The two filters every route must pass

1. **Category:** 18+ stranger chat with photo/video = adult/dating in processor policy. Mainstream
   processors prohibit or restrict it (doc 10 §1.1). Misrepresenting the category to get approved
   risks frozen funds + MATCH listing (5-year industry blacklist) — never do it.
2. **Pakistan merchant + PKR exit:** the owner lives in Pakistan. The route must onboard a
   Pakistan-resident individual/business **and** land money in a Pakistani bank in PKR through a
   legal, documented channel (SBP/FBR paper trail, §6).

A route that fails either filter is not a route, however cheap.

## 2. Route-by-route assessment

### 2.1 Verotel (Yoursafe B.V., Netherlands) — ✅ passes both filters

- **Category:** built for adult/webcam billing since 1998; Dutch EMI licence (DNB, 2019).
  Subscriptions supported (Basic: no webcam billing; Premium: webcam billing + multi-currency).
  Random video chat may be classified webcam/live — **ask explicitly**; may force Premium.
- **Pakistan merchant:** publishes "merchants accepted worldwide" — the only adult biller that
  does. Pakistan specifically is not named; get written confirmation before paying any fee.
- **Payout to PK:** daily to a Yoursafe business account (free), then international wire
  (~$30 published for non-EU/UK/US transfers) to a Pakistani bank, converted to PKR by the
  receiving bank. Payout currencies USD/EUR/GBP (Premium). Confirm wire-to-Pakistan is supported
  and the exact fee in the offer.
- **Fees (published):** Basic **15.5%** flat + **€500/year** registration; Premium **14%→13%**
  by weekly volume (needs 6 months of processing statements — not available at launch);
  **+1.5 points on recurring/rebill charges**; **10% rolling reserve held 26 weeks** on all
  accounts; no per-chargeback/refund fee, but +2.5% rate surcharge if chargeback ratio hits 1%.
  Sources conflict on payout timing (daily on pricing page vs weekly/14-day in sample agreement) —
  confirm in contract.
- **Methods for payers:** cards (Visa/MC), EU direct-debit methods; **no PayPal, no Apple/Google
  Pay** reported. Descriptor discretion is standard.
- **Risks:** expensive; reserve ties up 10% of revenue for 6 months; agreement reportedly allows
  termination without cause with funds held 6 months post-cancellation; poor merchant reviews;
  DNB penalty order Feb 2026 for late annual accounts (paid/withdrawn Apr 2026). Funds reportedly
  held via escrow foundation, not on balance sheet.
- **Verdict:** the only category-safe, Pakistan-possible launch route. Expensive insurance —
  price Pro assuming ~17% all-in on renewals until volume earns Premium.

### 2.2 Safepay international cards (Pakistan) — ⚠️ cheapest, category approval unverified

- **Category:** **unknown.** Safepay is a mainstream SBP-licensed gateway; its acquirer applies
  card-network high-risk rules. 18+ stranger chat may be declined or require high-risk
  registration (Visa/MC adult registration ~$950 + $1,000/yr at network level). Nothing published
  confirms acceptance. **Written pre-approval is the gate.**
- **Pakistan merchant:** yes — sole proprietors/freelancers with CNIC + NTN + bank certificate;
  companies add SECP docs. No setup/monthly fee.
- **Payout:** settlement **always in PKR** to a Pakistani bank (typically next working day;
  instant payout 1.5%), even when the buyer pays in USD — conversion at acquirer/NBP rate on
  settlement date. No wire, no Payoneer hop, no FX errand. This is the cleanest PKR exit that exists.
- **Fees (published, Nov–Dec 2026):** international cards **3.2% + Rs 30** per transaction,
  excl. tax on the fee; dispute **Rs 3,000**; fees kept on refunds since Aug 2026. Subscriptions/
  tokenization supported (doc 10).
- **Methods:** Visa/MC/Amex international cards; no PayPal/Apple Pay/Google Pay for foreign
  payers reported. USD/EUR/GBP display pricing possible, PKR settlement.
- **Verdict:** if approved in writing, this becomes the primary international rail on cost
  (~4.8% effective on a $6.99 ticket vs ~17% Verotel) and simplicity. Apply in parallel with
  Verotel, honest category description, safety story in the pack (age gate, risk engine,
  moderation). PayFast international cards (~3.5% reported) is the same shape — second quote.

### 2.3 Paddle (MoR) with pre-clearance — ⚠️ cheap, category prohibited on paper

- **Category:** AUP prohibits "adult and age-restricted content/services, including dating."
  Only path: written pre-clearance as moderated non-sexual social chat. Probability: low.
  Never launch on verbal/assumed approval — MoR freezes are total.
- **Pakistan merchant:** yes, Pakistan not on the 28-country exclusion list. Monthly payout by
  the 15th, $100 minimum, by SWIFT ($15 fee) or Payoneer.
- **Fees:** 5% + 50¢ all-in (tax/VAT handled), up to 1.5% conversion margin if payout currency
  ≠ balance currency. PayPal + Apple Pay for payers — best payer UX of any route here.
- **Verdict:** worth one honest pre-clearance application (free to ask); do not plan revenue on it.

### 2.4 CCBill / Epoch / Segpay — ❌ need a foreign entity

- **Category:** built for adult; subscriptions, rebilling, chargeback handling. Epoch publishes
  **15%→13.25%**, no reserve; CCBill quote-only (reported 10.8–14.5%), reserve held ≥6 months;
  Segpay quote-only (reported ~9–14%), reserve up to 5% for 6 months. Card-brand registration
  ~$1,450–$1,950/yr (Visa $950 + Mastercard $1,000 in 2026).
- **Pakistan merchant:** **no.** CCBill: US/Canada/UK/listed Europe. Epoch: US or European
  company (European principal). Segpay: US/UK/EU. A Pakistan company cannot sign.
- **With a foreign entity** (e.g. US LLC, §2.5): weekly payouts USD/EUR/GBP by wire/ACH/SEPA,
  then a second hop to Pakistan (wire to PK bank or Payoneer). Two entities' compliance, two tax
  filings, reserve + registration overhead. Only rational at serious volume (>$25k/mo) where
  Epoch's no-reserve 13.25% beats Verotel enough to pay for the structure.
- **Verdict:** scale-up option, not launch. Revisit when international revenue justifies it.

### 2.5 Stripe Atlas US company + Mercury/Wise — ❌ blocked twice

- **Costs (checked Dec 2026):** Atlas **$500** one-time (Delaware LLC/C-corp, EIN, first-year
  registered agent), then **$100/yr** agent + **$400/yr** Delaware LLC tax + annual Form 5472 +
  pro-forma 1120 filing for foreign-owned LLC (accountant, ~$50–500/yr). Year 1 realistically
  $700–900, then ~$500+/yr forever, plus FBR wealth-statement declaration of the foreign asset.
- **Banking blocker:** **Mercury prohibits founders residing in Pakistan** (48-country list,
  residence-based, applies even with a US company; Relay likewise). **Wise Business / USD account
  details are not available to Pakistan addresses.** So the standard Atlas→Mercury→Stripe stack
  breaks at the bank account. Alternatives (Payoneer receiving account for the US LLC, other
  fintechs) are unverified for this profile and add hops/fees.
- **Category blocker:** Stripe prohibits adult live-chat; dating is restricted with extra
  diligence. A US LLC does not fix category — account closure with funds held is the known outcome.
- **Legitimacy:** a real US company with real substance, US tax filings, and honest category
  disclosure is legitimate; a shell to evade processor country/category rules is not, and
  processors detect it (IP, residence, website review). Do not build revenue on evasion.
- **Verdict:** reject for VibeBridge. Revisit only if the product pivots to a mainstream category.

### 2.6 Payoneer — payout rail only, not a checkout

- **As checkout:** Payoneer payment requests let a client pay by card (up to **3.99% + 49¢**) but
  this is invoicing, not consumer subscription checkout (no proper rebilling/dunning/portal), and
  adult-category acceptance is **unverified/likely prohibited** under its AUP. Do not use as the
  Pro checkout.
- **As payout rail:** excellent and Pakistan-native. USD/EUR/GBP receiving details, withdraw to
  Pakistani bank/JazzCash in PKR. Fees (2026 schedule): receive bank transfer **1%** (min $1);
  withdraw with conversion **1.2–4%** (Pakistani users report ~3% flat in 2026 — the quote on the
  withdrawal screen is the only truth); **$29.95/yr** if receipts < $6,000/12 months (from
  23 Feb 2026). HBL/Meezan in-app links are fastest; Meezan issues PRC by email (useful, §6).
- **Role in the plan:** receive Paddle payouts (if ever approved) and any foreign-entity payouts;
  bridge to PKR when a direct wire to a PK bank is worse.

### 2.7 2Checkout / Verifone — ❌ category prohibited

- Pakistan merchant status is conflicting in sources (some list Pakistan as accepted with a 3%
  cross-border fee example; others list it restricted) — moot, because its Acceptable Use Policy
  prohibits dating and adult services. Fees (~3.5% + 35¢ + cross-border surcharge) don't matter
  if the category is banned. Reject.

### 2.8 Payout plumbing compared (foreign balance → PKR in PK bank)

| Hop | Cost | Speed | Notes |
|---|---|---|---|
| SWIFT wire to PK bank (USD account / ESFCA) | Sender $15–30 + intermediary $10–25 possible + PK bank inward ~$5–15 + TT-buying spread ~0.1–0.5% | 1–5 business days | Best paper trail: ePRC + purpose code + 0.25% tax route (§6). Batch monthly to dilute fixed fees. |
| Payoneer → PK bank/JazzCash | 1% receive (if applicable) + ~3% withdrawal/conversion (reported) | 1–3 days; JazzCash ~instant–2h | Convenient, expensive at scale; PRC via partner bank (Meezan/HBL). |
| Wise | ~0.6–1.3% when a *sender abroad* pays your PK IBAN | Hours–days | **You cannot hold a Wise balance/account details as a Pakistan resident**; Wise also won't send to a PK *business* account. Only usable if the payer/platform sends via Wise to your personal IBAN — not a merchant payout rail. |
| Local bank USD account / ESFCA | Inward charges only; retain up to 50% / $5,000-mo in USD (SBP 2026 rules) | 1 working day credit (SBP mandate) | The correct home for export proceeds; convert when needed, pay foreign costs (hosting/TURN) from USD balance. |
| Roshan Digital Account | — | — | **Not for residents:** RDA is for non-resident Pakistanis/foreign nationals; resident Pakistanis only if foreign assets declared to FBR (FCY account, branch visit). Not a payout route for a resident owner. Do not misuse. |

## 3. Worked example — $1,000 international revenue → PKR

Assumptions, stated plainly: gross **$1,000** from **143 sales × $6.99** (fixed per-transaction
fees depend on ticket size — smaller tickets hurt more); rate **Rs 276.42/$** (SBP interbank
close, 27 Nov 2026); bank conversion at ~Rs 275.5 effective after spread; Section 154A tax
**0.25%** with PSEB registration applied where proceeds land as documented export receipts
(§6 — if a route's receipts don't qualify, tax treatment differs; accountant confirms).
Reserves are timing, not cost — shown separately.

| Route | Processor fees | Payout hop | Net USD equiv. | ≈ PKR in bank | Cash timing |
|---|---|---|---|---|---|
| **Verotel Basic** (15.5%) | $155 (+€500/yr reg. ≈ $580/yr extra) | Wire $30 | **$815** eventual; $715 now (10% = $100 reserve, 26 wks) | **≈ Rs 224,000** eventual; ≈ Rs 197,000 now | Weekly/daily to Yoursafe, then wire days; reserve +6 months |
| Verotel renewals (17%) | $170 | Wire $30 | $800 eventual | ≈ Rs 220,000 | Same |
| **Safepay intl cards** (3.2% + Rs 30/txn) | Rs 8,845 + Rs 4,290 = Rs 13,135 (~4.8%) + tax on fee ~Rs 1,800 | None — PKR settlement | — | **≈ Rs 261,000** | Next working day |
| Paddle if pre-cleared (5% + 50¢) | $50 + $71.50 = $121.50 | SWIFT $15 + bank inward ~$10 | ≈ $854 | ≈ Rs 235,000 | Monthly by 15th, $100 min |
| Paddle → Payoneer → PK | $121.50 | Payoneer withdraw ~3% ≈ $26 | ≈ $852 | ≈ Rs 235,000 | Monthly + 1–3 days |
| Epoch via foreign entity (15%) | $150 + $1,950/yr registration | Wire/Payoneer ~$25–40 | ≈ $815 before entity costs (~$500+/yr) | ≈ Rs 224,000 | Weekly; entity overhead on top |
| Stripe via Atlas (hypothetical) | ~5.4% + 43¢ ≈ $97 | Wire ~$20 | ≈ $883 before $500+/yr entity costs | ≈ Rs 243,000 | **Not available: category + Mercury/Wise Pakistan block** |

Read: on $1,000, Safepay (if approved) keeps ~Rs 37,000 more than Verotel and pays next day in
PKR with no reserve. Verotel keeps ~81¢ on the dollar eventually, ~72¢ immediately. Price
international Pro for the Verotel reality ($7.99–9.99/mo or push yearly), treat Safepay approval
as margin upside, not as the plan.

## 4. Chargeback & fraud exposure

- **Network lines (2026):** Visa VAMP merchant "excessive" at **1.5%** (fraud reports + disputes ÷
  settled CNP, min 1,500 events/mo in US/EU/APAC; acquirers police portfolios from **0.5%**, so
  your biller's internal line is lower). Mastercard ECM at **1.5% + 100 chargebacks**, HECM at
  3% + 300. MATCH listing = 5 years, industry-wide. Target **<0.5%**, alert at 0.3% (doc 10).
- **Category reality:** stranger-chat subscriptions attract "didn't recognize / spouse saw it"
  disputes and friendly fraud. Defenses: discreet-but-clear descriptor told to payer pre-purchase,
  easy cancel ≤2 taps, 14-day self-serve refund, renewal reminders, 3DS where supported,
  velocity limits, no negative-option dark patterns. Verotel adds +2.5% rate at 1% ratio —
  chargebacks directly raise your price.
- **Reserves are the biller's insurance against you:** 10% × 6 months (Verotel) means a shutdown
  or spike leaves real money trapped. Keep 2 months of costs outside the biller at all times.
- **Fraud:** card testing on guest checkout (captcha on abuse signals, attempt velocity per
  IP/actor), stolen-card signups (3DS + risk scoring), refund abuse. Provider fraud tools +
  our risk engine signals shared (doc 10 §5).

## 5. Ranked recommendation

1. **Primary (launch): Verotel Basic** — only route passing category + Pakistan today. Apply
   immediately; confirm in writing: Pakistan merchant acceptance, random video chat classification
   (Basic vs Premium), payout wire to Pakistani bank + fee, reserve, descriptor, termination terms.
   Price for ~17% renewals + reserve drag.
2. **Parallel application (becomes primary if approved): Safepay international cards** — cheapest,
   PKR-direct, next-day. Honest category disclosure + safety pack. Also quote PayFast intl.
   If approved, international margin jumps ~13 points and Verotel becomes backup.
3. **Free option: Paddle pre-clearance** — one honest application as moderated non-sexual social
   chat. If (unlikely) approved in writing: best payer UX (PayPal/Apple Pay), 5% + 50¢, payout
   via Payoneer/wire. Never build on it before the letter.
4. **Scale option (>$25k/mo intl): foreign entity + Epoch/CCBill** — only with real substance,
   tax advice, and volume that pays for ~$2k/yr registration + entity upkeep.
5. **Rejected:** Stripe/Atlas/Mercury/Wise Business (Pakistan + category blocks), 2Checkout
   (category), Payoneer as checkout (invoicing, category unverified), Roshan Digital (resident
   ineligible), crypto (no auto-renew, regulatory grey, doc 10).

Domestic PKR revenue stays on Safepay/PayFast prepaid passes (docs 10–11) regardless — this doc
is the international lane only, behind the same entitlement system.

## 6. SBP / FBR compliance (not tax/legal advice — accountant required)

- **Structure:** NTN (individual/sole proprietor to start; SECP company when revenue justifies),
  business bank account in the same name, FBR filer status, wealth statement updated yearly.
  Any foreign entity/asset (if ever formed) must be declared in the wealth statement.
- **Export-of-services treatment:** subscription revenue from foreign users is export of
  IT/IT-enabled services *if* received through banking channels with correct purpose coding.
  Since SBP EPD Circular Letter No. 06 of 2026 (6 Apr 2026): one-time service declaration to
  your bank (no per-receipt Form R for IT/freelancers), 1-working-day credit mandate, ESFCA
  alongside PKR account with retention up to **50% of proceeds or $5,000/month** (higher) in USD.
- **Tax:** Income Tax Ordinance s.154A — bank deducts at realization: **0.25% final tax** if
  PSEB-registered (extended through tax year 2029 by Finance Act 2026), **1%** otherwise.
  Conditions include filing return/withholding statements and ≥80% of earnings via banking
  channels (confirm current text with accountant). PSEB freelancer registration ~Rs 1,000,
  renewal ~Rs 2,000/yr. Domestic PKR pass revenue is **not** s.154A — normal business income +
  provincial sales-tax-on-services analysis (doc 11).
- **Paper trail per receipt:** ePRC (electronic Proceeds Realization Certificate) from the
  receiving bank with IT/ITeS purpose code; keep biller settlement reports, invoices, contracts.
  Payoneer receipts: get PRC via partner bank (Meezan by email reported). Safepay PKR settlement
  of foreign-card sales: ask Safepay/bank how it's coded — **unverified** whether it qualifies
  as export proceeds for 0.25%; do not assume.
- **Never:** personal wallet routing, hawala/crypto off-ramps, misdeclared purpose codes,
  undeclared foreign accounts. The amounts are small now; the paper trail is the asset.

## 7. Exact setup steps & timeline

**Week 0 (paperwork, start today — long pole):**
1. NTN + FBR filer check; PSEB registration; business bank account + ESFCA request + one-time
   service declaration at bank; ask bank inward-wire charges + ePRC process in writing.
2. Website compliance pack live: terms, privacy, refund/cancellation, pricing, contact,
   18+ gate description, moderation/safety page (gateways check these).

**Weeks 1–2 (applications in parallel):**
3. **Verotel:** apply (Basic; ask Premium/webcam classification), documents: CNIC/passport,
   NTN, business registration if any, bank details (IBAN/SWIFT), website + product description,
   refund policy, age-verification/moderation description. Get written answers on §2.1 questions
   before paying €500. Timeline: days–weeks, support reportedly slow — chase.
4. **Safepay:** apply for domestic + international cards, honest category, safety pack attached.
   Documents: CNIC, NTN, bank maintenance certificate (<3 months), SECP docs if company.
5. **Paddle:** pre-clearance email/application with honest positioning. No build dependency.
6. **Payoneer:** open company/sole-proprietor account, link PK bank (Meezan/HBL for PRC/speed),
   verify name match CNIC/bank exactly.

**Weeks 2–4 (build against abstraction, doc 10 §3):**
7. Implement `verotel` + `safepay` adapters, BillingEvent dedupe, entitlement state machine,
   guest-to-Pro, activating poll, restore-purchase. Sandbox/test-mode end-to-end + webhook replay.
8. Pricing: intl Pro $7.99/mo, $59.99/yr (Verotel-proof); PK passes Rs 199/399/999 (doc 11).

**Launch gate:** no live keys until (a) written category approval from the launching provider,
(b) test payout actually landed in the PK bank and ePRC obtained, (c) chargeback/refund runbook
+ reserve cash buffer in place, (d) fail-closed config (no demo billing in prod).

## 8. Unverified — confirm before signing

- Verotel: Pakistan named acceptance, wire-to-PK fee/support, Basic-vs-Premium classification
  for random video chat, payout timing contradiction (daily vs 14-day).
- Safepay/PayFast: category approval for 18+ stranger chat; export-proceeds coding of
  foreign-card PKR settlement; acquirer FX spread on USD display pricing.
- Paddle: pre-clearance outcome (assume no until written yes); SWIFT fee applicability to PK.
- Payoneer: exact withdrawal % for this account (1.2–4% band vs reported 3%); adult-category
  stance if ever used beyond payout rail.
- Tax: s.154A eligibility of biller/MoR receipts specifically; provincial sales tax on digital
  passes; PSEB category fit for a consumer chat product vs IT services.
- All fees/eligibility: checked Dec 2026 against provider/comparison sources; rates are
  negotiated and change — rate card in writing before pricing around any number here.

## Sources (checked Dec 2026)

- Adult billers compared (fees, reserves, merchant countries): https://tubepress.io/guides/adult-payment-processors ·
  https://www.stagcms.com/blog/best-adult-payment-processors · https://paymentreview.com/reviews/verotel/
- Paddle fees/payouts/Pakistan: https://finzil.com/providers/paddle ·
  https://founderpayouts.com/guides/receive-international-payments-pakistan/
- Stripe Atlas / Mercury / Wise Pakistan blocks: https://foundersetup.com/articles/best-tools-non-us-founders ·
  https://founderpayouts.com/provider/mercury/ · https://saqlyn.com/blog/wise-vs-payoneer-pakistan/
- Payoneer Pakistan fees: https://handlepay.io/blog/payoneer-fees-pakistan/ ·
  https://bankguidepk.com/freelancer-international-payments-pakistan/
- Safepay international cards/PKR settlement: https://paymentreview.com/reviews/safepay/ ·
  https://startupik.com/payment-gateways-for-startups-in-pakistan/
- 2Checkout category/country: https://www.tagada.io/processors/2checkout/supported-countries ·
  https://www.tagada.io/processors/2checkout/requirements
- SBP/FBR/PSEB/PRC: https://tecniforge.com/how-to-receive-international-payments/ ·
  https://legalbycountry.com/pakistan/do-freelancers-have-to-pay-tax-in-pakistan/ ·
  https://www.sbp.org.pk/our-operations/roshan-digital-accounts
- Chargeback thresholds: https://paymentsmastery.com/risk-compliance/monitoring-programs/network-programs
