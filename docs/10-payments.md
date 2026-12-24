# VibeBridge — Payments (Production)

Owner: Payments Engineer · Status: design for CEO approval · Date: 24 Dec 2026
Scope: payment gateway **for users who want to pay** (payer experience first), production level,
owner based in Pakistan, app must be usable **in** Pakistan (Pakistani payers) and worldwide.

> **Honest headline:** the v1 Stripe integration cannot take real money for this owner, for two
> independent reasons: (1) Stripe does not onboard Pakistan-based businesses, and (2) an 18+
> random-chat product sits in the adult/dating category that mainstream processors restrict or
> prohibit. The plan below is built around those two facts instead of pretending otherwise.
> Nothing here requires the payer to care — checkout stays one tap either way.

---

## 1. Gateway options analysis

### 1.1 The two hard constraints

**Constraint A — Pakistan merchant.** Stripe's supported-country list does not include Pakistan;
a Pakistan-registered business cannot open a Stripe merchant account (checked against
stripe.com/global, Dec 2026). A Pakistani *shopper* can pay a foreign Stripe merchant; a
Pakistani *seller* cannot be one. Workarounds (US LLC + EIN + US bank + US Stripe) exist but
add formation cost (~$449+ year 1), annual filings, US tax exposure, and account-closure risk
if the structure looks like a shell. That is a company-formation decision for the CEO, not a
payments shortcut, and it still hits Constraint B.

**Constraint B — category.** VibeBridge is 18+ stranger chat with photo/video. Mainstream
processors treat this as adult/dating:

- **Paddle** (merchant of record) *prohibits* "adult and other age-restricted content and
  services, including … dating services/applications" (AUP, updated 13 Apr 2026).
- **Lemon Squeezy** prohibits adult/dating too — and is **closed to new sign-ups since
  16 Nov 2026, processing stops 31 Mar 2027**. Disqualified entirely.
- **Stripe** prohibits adult live-chat features; generic dating is *restricted* (extra due
  diligence, country bans), not freely allowed.
- **Polar / Creem / Dodo** (newer MoRs) prohibit NSFW/adult content in their AUPs as well.

So the realistic lanes are: **(i)** get written pre-clearance from an MoR by positioning
honestly as a moderated, non-sexual social chat (18+ gate, anti-underage risk engine, report/
block, no erotic content marketing) — approval is *not* guaranteed and must be in writing
before building on it; **(ii)** a high-risk/adult biller (CCBill, Epoch, Segpay, Verotel) that
explicitly accepts this category, at adult rates; **(iii)** local Pakistani gateways for PKR
payers, who underwrite domestically. The architecture in §3 supports all three behind one
entitlement system, so the business decision never becomes a rewrite.

### 1.2 International options compared

| Provider | Type | Fee | Pakistan payout | Category fit | Notes |
|---|---|---|---|---|---|
| Stripe | Processor | 2.9% + 30¢ (US domestic) +1.5% intl +1% FX; Billing +0.7% | **No** — no PK merchant accounts | Adult live-chat prohibited; dating restricted | Best dev UX, wallets, Radar, portal. Only via foreign entity + restricted-category approval. Keep code, don't depend on it. |
| Paddle | MoR | 5% + 50¢ all-in, no monthly | Yes — monthly by 15th, $100 min, wire or Payoneer | **Adult/dating prohibited** | Tax/VAT handled, PayPal + Apple Pay for buyers. Needs written pre-clearance; likely rejection if positioned as adult chat. |
| Polar | MoR | 5% + 50¢ Starter (+1.5% non-US cards); paid plans from 3.4% + 30¢ | Yes — listed, via Stripe Connect Express; manual withdrawals, $10 min, 7-day hold for new orgs | NSFW prohibited | Payout fees passed through (0.25% + 25¢ + cross-border). Same pre-clearance problem. |
| Creem | MoR | 3.9% + 40¢ | Yes, possible bank-partner limits | Adult prohibited | Cheaper, younger, same category issue. |
| Lemon Squeezy | MoR | 5% + 50¢ + surcharges | Was yes | Prohibited + **shutting down** | Closed to new sellers 16 Nov 2026; processing ends 31 Mar 2027. Do not build. |
| CCBill / Epoch / Segpay / Verotel | High-risk billers | ~10.8–15.5% (Epoch 15%→13.25% published; Verotel 15.5%/13–14%; CCBill/Segpay quote-only) + $500–$1,950/yr card-brand registration + rolling reserves (0–10%, ~6 months) | Entity-dependent: CCBill/Epoch/Segpay want US/CA/UK/EU entity; **Verotel accepts merchants worldwide** | **Built for this category** | Weekly payouts, subscription rebilling, chargeback handling. Expensive but actually approvable. Descriptor discretion is a feature for payers. |

**Recommendation (international):** build the provider abstraction (§3) with **Paddle as
primary if and only if written pre-clearance is obtained** for a moderated non-sexual social
chat; in parallel, quote **Verotel** (worldwide merchants, published rates) as the
category-safe fallback. Do not launch paid Pro on any provider without that approval in
writing — an account frozen after launch with reserves held is the worst outcome. Price Pro
assuming ~5% MoR fees, and keep margin headroom for ~14% if the high-risk lane is the one
that approves (see §6).

### 1.3 Pakistan payers: local gateways (PKR)

Pakistani users mostly pay with mobile wallets, not cards. Local SBP-licensed gateways:

| Gateway | Methods | Published fees | Recurring | Onboarding |
|---|---|---|---|---|
| **Safepay** | Visa/MC/Amex (domestic + intl), JazzCash/Easypaisa wallets, Raast | Domestic cards 2.9% + Rs 30; intl +0.3%; wallets 1.5%; Raast ~1–1.5%; no setup/monthly; disputes Rs 3,000 | **Yes — subscriptions + tokenization** | Self-serve; NTN required |
| **PayFast (Premier PayFast)** | Visa/MC/UnionPay/**PayPak**, bank transfer, JazzCash, Easypaisa, Raast QR + Request-to-Pay | Rs 20,000 one-time setup; MDR quoted per merchant (Raast from ~0.6%); settlement T+2 | Weak — limited tokenization/dunning; workarounds reported | NTN mandatory, 3–4 working days KYC |
| JazzCash direct | JazzCash wallet, cards, OTC voucher | ~2% incl. taxes, no setup | Wallet mandate limits | CNIC + NTN |
| Easypaisa direct | Easypaisa wallet, OTC token | 1% wallet / 2% OTC incl. taxes | Wallet mandate limits | Merchant portal KYC |

**Recommendation (Pakistan): Safepay primary** — published pricing, no setup fee, and crucially
real subscriptions/tokenization, which PayFast lacks. PayFast as secondary if PayPak/bank-
transfer coverage or Raast pricing matters. One integration each behind the same abstraction;
the payer just sees JazzCash / Easypaisa / Raast / card buttons. All local gateways require
NTN + KYC and will review the business category too — same honest-positioning conversation,
domestically. Wallet/Raast payments often can't auto-rebill like cards: design Pro in Pakistan
as **prepaid periods** (e.g. 30-day Pro pass, renew with one tap + reminder) where the method
has no mandate, and true auto-renew only on tokenized cards. Never silently fail a renewal.

### 1.4 How local + international coexist

One entitlement system, multiple rails (§3): the payer's region/method picks the rail
(PK → Safepay/PKR; elsewhere → MoR/high-risk/USD-EUR), but every rail writes to the same
`Subscription` + entitlement state machine via normalized webhook events. A user who paid via
JazzCash and later via card has one Pro status, one expiry, one cancel path. Currency is a
property of the price, not the entitlement.

---

## 2. Payer experience (the point of the gateway)

### 2.1 One-tap checkout from Go Pro

Target: **Go Pro → pay → Pro active, ≤3 taps, no account wall.**

1. User taps **Go Pro** (header or upsell). Modal shows Free vs Pro, price in *their* currency,
   renewal terms in one plain line ("Rs 999/month, renews automatically, cancel anytime" or
   "$6.99/month…"), and the payment buttons their device/region supports.
2. **Guest-to-Pro without signup:** a guest can pay immediately. The checkout session carries
   `actorId` (guest identity) as the reference; entitlement attaches to that actor. After
   payment, one gentle prompt: "Add email + password so Pro survives browser resets" — account
   creation *after* value, never before payment. If they already have an account, it's attached
   automatically. (Risk note: guest Pro on a shared/reset browser can be lost — the prompt and
   restore-purchase §2.5 exist exactly for this; never punish the payer for it.)
3. Payment sheet: Apple Pay / Google Pay first where available (one biometric tap), then
   PayPal (MoR lane), then card; in Pakistan: JazzCash, Easypaisa, Raast, then card/PayPak.
   Hosted/embedded checkout from the provider — card fields never touch our servers.
4. Return to app: Pro badge + features unlock **on webhook confirmation**, with optimistic
   "activating…" state polling entitlement for up to 30s. If webhook is slow, the user sees
   "Payment received — activating Pro" not an error. Success URL alone never grants Pro
   (it's spoofable); it only triggers the poll.

### 2.2 What the payer sees at each step

| Step | Payer sees |
|---|---|
| Go Pro tap | Plan comparison, local price incl. tax note, renewal/cancel line, payment buttons |
| Pay tap | Provider sheet (wallet biometric / wallet PIN / card + 3DS if bank asks) |
| Processing | Spinner with "Confirming payment…" — never a blank page, never double-charge fear: button disabled, idempotency key per attempt |
| Success | "You're Pro ✓" + what unlocked + receipt sent note + optional save-account prompt |
| Cancel/back | Returns to chat, nothing charged, no guilt-trip copy, Go Pro still there |
| Failure | Plain reason ("Card declined — try another method"), retry button, alternative methods surfaced, support link |
| Renewal | Receipt email each cycle; in-app "Pro until <date>" |
| Cancel | One tap in Account → "Pro stays until <date>, then Free" — no retention maze |
| Past due | Grace banner: "Payment failed — update method to keep Pro until <date>" |

### 2.3 Methods users actually have

Cards (Visa/MC/Amex; PayPak in PK), Apple Pay, Google Pay, PayPal (MoR lane), JazzCash,
Easypaisa, Raast (QR + Request-to-Pay), bank transfer (PK). Regional methods (iDEAL, SEPA,
Pix, UPI…) come free with MoR/hosted checkout where supported — enable, don't build. Crypto:
out of scope (PRD), and it doesn't auto-renew.

### 2.4 Pricing display & currency localization

- Price book per region/currency (USD, EUR, GBP, PKR at minimum), set as round local numbers
  (e.g. $6.99 / €6.99 / Rs 999), **not** live FX conversions of one USD price.
- Show tax-inclusive price where the MoR/local law requires it; "incl. VAT" line where relevant.
- Detect region from account/IP, let user switch currency manually; charge in the displayed
  currency — no surprise conversion on the statement.
- Statement descriptor: discreet and recognizable (MoR name or neutral "VIBEBRIDGE PRO") —
  tell the payer exactly what will appear before they pay. For this category, descriptor
  clarity prevents "I don't recognize this" chargebacks.

### 2.5 Receipts, invoices, restore-purchase

- Receipt email + in-app billing history (date, amount, method last-4/wallet, invoice PDF
  link from provider). MoR issues VAT invoices; local gateway issues PKR receipt; we store
  references, not card data.
- **Restore purchase:** "Already paid?" flow — enter checkout email → magic link / code →
  entitlement re-attached to current actor. Works for guest-paid-then-reset and
  paid-on-phone-use-on-desktop. Rate-limited, enumeration-safe.
- Manage subscription (update method, cancel, resume) via provider customer portal where
  available (Stripe/Paddle), else our own screens calling provider APIs (Safepay). Cancel is
  always ≤2 taps from Account.

### 2.6 Failed-payment recovery UX

Smart retries (provider dunning) + grace period (Pro stays on, §4) + in-app banner + email
with one-tap "update payment method" deep link. Card-expiry pre-warning. Never cut Pro
mid-chat-session for a renewal failure; downgrade at grace end with a clear notice.

---

## 3. Target billing architecture

```
Go Pro ──► POST /api/billing/checkout {plan, currency} ──► ProviderAdapter.createCheckout()
                                                              │  (paddle | safepay | stripe | verotel)
Payer ◄── hosted checkout / wallet sheet ◄────────────────────┘
Provider ──► POST /api/billing/webhook/:provider ──► verify signature
           ──► insert BillingEvent (dedupe by provider event id, unique)
           ──► normalize ──► EntitlementService.apply(event)  [state machine, §4]
           ──► Subscription row + actor.tier cache updated in one transaction
App polls GET /api/billing/entitlement after return; socket pushes tier change live.
Nightly reconciliation job: provider subscriptions vs local state → drift report + repair.
```

- **Provider abstraction:** one `BillingProvider` interface (`createCheckout`,
  `createPortalSession`, `cancelSubscription`, `refund`, `verifyWebhook`, `normalizeEvent`).
  Adapters: `paddle`, `safepay`, `stripe` (keep v1 code behind it), `verotel` if needed,
  `demo` (dev only, fail-closed in prod). Provider chosen by region + config, never by client.
- **Entitlement source of truth:** our `Subscription` table + state machine; provider is source
  of truth for *payment facts*, reconciled nightly. `actor.tier` is a denormalized cache,
  written only by EntitlementService. Client-supplied tier is never trusted.
- **Schema additions:** `Subscription` gains `provider`, `providerCustomerId`,
  `providerSubscriptionId` (unique per provider), `plan`, `currency`, `amountMinor`,
  `status` (enum), `currentPeriodStart/End`, `cancelAtPeriodEnd`, `trialEndsAt`,
  `graceEndsAt`; new `BillingEvent` (provider, eventId unique, type, payloadHash, processedAt,
  status) for dedupe/audit; `Invoice` mirror (provider invoice id, amount, currency, pdfUrl,
  status). Drop Stripe-specific column names in favor of provider-neutral ones.
- **Webhook processing:** raw-body signature verify → dedupe insert (unique
  `(provider, eventId)`; duplicate = 200 no-op) → process in transaction → 200 fast, heavy
  work queued. **Out-of-order:** events carry provider timestamps + subscription state;
  apply only if newer than last applied, else record-and-ignore; final state always
  re-fetched from provider API on subscription events (don't trust event payload alone).
  Replay-safe: reprocessing any event is a no-op.
- **Idempotency:** checkout creation keyed by `(actorId, plan, attemptId)`; double-tap /
  retry returns the same session. Refund/cancel calls carry provider idempotency keys.
- **Guest actors:** entitlement attaches to actorId; account upgrade keeps actorId (v1 design
  already does this) so Pro survives signup. Restore-purchase rebinds by verified email.

## 4. Subscription lifecycle

States: `trialing → active → past_due (grace) → canceled (until period end) → expired`,
plus `refunded`/`chargeback` terminal handling.

- **Trial:** optional 3-day trial, card/wallet mandate required, clear "free until <date>,
  then <price>" copy, reminder before first charge. (CEO decision, PRD open item.)
- **Upgrade/downgrade:** plan change with proration where provider supports it (Stripe/Paddle);
  where not (wallet prepaid passes), new period starts at current expiry — never double-charge.
- **Cancel:** cancel-at-period-end default, Pro until period end, one-tap resume before expiry.
- **Dunning:** provider smart retries over ~7–14 days; grace period 7 days Pro-on; banner +
  emails day 0/3/6; downgrade after grace, data/friends untouched.
- **Refunds:** self-serve within 14 days first purchase (goodwill, cuts chargebacks);
  refund → entitlement ends immediately (or period end if partial), recorded on Invoice.
  Note MoR/high-risk fees are generally not returned on refund — price for it.
- **Chargebacks:** webhook → immediate Pro revoke + account flag + evidence pack (usage logs,
  acceptance of terms, descriptor clarity). Chargeback rate is an existential metric in this
  category — target <0.5%, alert at 0.3%.
- **Portal:** provider portal for method update/invoices/cancel; our Account screen mirrors
  status so users never *need* the portal for basics.

## 5. Tax, fraud, PCI

- **Tax/VAT:** MoR lane — provider calculates/collects/remits globally; we keep records.
  Stripe lane — Stripe Tax + registrations are on us (another reason MoR wins). Pakistan lane —
  PKR sales tax/GST handling per FBR rules with local accountant; prices tax-inclusive.
  Owner's own income tax on payouts (PK) is separate — Payoneer/bank trail + NTN, accountant.
- **Fraud:** provider Radar/fraud tools, 3DS where required (EU SCA) and risk-based elsewhere,
  velocity limits on checkout attempts per actor/IP, card-testing defenses (captcha on abuse
  signals, minimum price), ban-evasion signals shared with trust & safety (docs/03).
- **PCI:** hosted checkout / provider elements only — SAQ-A scope. No card numbers, CVV, or
  wallet PINs ever touch our servers or logs. Webhook payloads stored hashed/minimized.

## 6. Pricing & packaging hooks

- Plans: Free / Pro monthly / Pro yearly (2 months free) / PK 30-day pass. Price points are a
  CEO decision (PRD open item); design assumes ~$6.99/mo intl, Rs 999/mo PK as placeholders.
- Fee reality check on $6.99: MoR 5%+50¢ ≈ $0.85 kept $6.14; high-risk ~14% ≈ $0.98 + reserves;
  Safepay wallet on Rs 999 ≈ Rs 15. Yearly plan improves fixed-fee ratio everywhere.
- Hooks: promo codes (provider-native), win-back offer on cancel screen (one, honest),
  regional pricing, student/PPP pricing later. Safety features are never paywalled (PRD).

## 7. Testing plan

- Provider sandboxes: Paddle sandbox, Safepay sandbox, Stripe test mode (existing code path).
- **Test clocks** (Stripe) / simulated renewals for trial→paid, renewal, past-due→grace→expire.
- **Webhook replay:** recorded event fixtures (success, duplicate, out-of-order, refund,
  chargeback, cancel) replayed against the endpoint in CI; assert entitlement state each time.
- Contract tests per adapter (normalizeEvent mapping), idempotency tests (double checkout,
  double webhook), guest-pay→signup→Pro-survives e2e, restore-purchase e2e, PK wallet flow in
  Safepay sandbox, failure UX (declined card, abandoned checkout) e2e.
- Reconciliation job dry-run against sandbox; alert test (drift injected → alert fires).

## 8. Exact bugs in v1 billing code

1. **Downgrades never apply** — webhook reads `metadata.actorId` on subscription events
   (`webhook/route.ts:40-41,53-62`) but checkout never sets `subscription_data.metadata`
   (`checkout/route.ts:19-27`); only the Checkout Session carries it. Cancelled users keep
   Pro forever.
2. **No `payment_status` check** — `checkout.session.completed` grants Pro even for unpaid/
   async sessions (`webhook/route.ts:44-51`).
3. **No webhook dedupe/idempotency** — replayed events re-apply; no event-id table
   (`webhook/route.ts` whole file).
4. **No idempotency key on checkout creation** — double-tap creates two sessions/subscriptions
   (`checkout/route.ts:19`).
5. **Trusts client-adjacent metadata as identity** — `client_reference_id`/`metadata.actorId`
   accepted without verifying the actor exists or matches a stored customer
   (`webhook/route.ts:40-41`); no `stripeCustomerId` lookup path at all.
6. **Guest Pro is silently second-class** — guest checkout works, but subscription row only
   written for registered users (`webhook/route.ts:47`, `checkout/route.ts:38-40`); no
   restore-purchase, so a guest who pays and resets loses Pro with no recovery.
7. **DELETE downgrade is a hole** — any signed-in user can self-downgrade outside production
   checks; in prod with Stripe unset it still works (`checkout/route.ts:45-51`). Demo paths
   must be impossible in prod (FR-28), and `.env.example:31` ships `ALLOW_DEMO_BILLING=true`.
8. **No lifecycle handling** — no `invoice.payment_failed`, refund, chargeback, trial,
   cancel-at-period-end, portal, or `currentPeriodEnd` ever written (`schema.prisma:160-171`
   has the column; nothing populates it). `status` is free-text, not an enum.
9. **Success URL is the UX contract** — `?pro=success` (`checkout/route.ts:23`) with no
   entitlement poll; user can pay, land back, and still see Free until reload — or fake the
   URL and see success UI. (Entitlement itself is webhook-driven, which is correct.)
10. **Stripe-only, single price, USD-assumed** — one `STRIPE_PRICE_ID`, no currency/region
    routing, no PK methods, no provider abstraction (`checkout/route.ts:16-27`). And per §1,
    the owner cannot open the Stripe account this code assumes.
11. **No rate limiting** on checkout creation (card-testing / session spam) and errors leak
    provider messages to the client (`checkout/route.ts` unhandled throw → 500 with detail).

## 9. Rollout order

1. Provider abstraction + schema + BillingEvent dedupe + entitlement state machine (fixes §8.1–8.5, 8.8).
2. Payer UX: one-tap sheet, guest-to-Pro, activating poll, failure/recovery, restore-purchase.
3. Safepay adapter (PKR, JazzCash/Easypaisa/Raast/cards) — first real revenue lane, domestic.
4. International adapter per approval outcome (Paddle if pre-cleared, else Verotel).
5. Portal/manage/cancel, receipts/history, dunning emails, reconciliation + alerts.
6. Sandbox e2e + webhook replay suite in CI; only then live keys, fail-closed config (FR-28/30).

*Provider facts checked Dec 2026 against provider/comparison sources; fees and eligibility
change — confirm in writing before signing. Category approval is the gating item, not code.*
