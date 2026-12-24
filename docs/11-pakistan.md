# 11 — Pakistan Market & Localization

**Owner:** Pakistan Market & Localization Lead · **Status:** planning input for the production rebuild
**Boss's order:** *"should be usable in Pakistan"*

> **Honesty note on figures:** gateway fees, settlement times and onboarding rules in Pakistan are
> negotiated per merchant and change often; published sources also disagree with each other.
> Every number below is a planning figure read from published comparisons in Dec 2026 — get the
> rate card **in writing** from the provider before signing or pricing around it.
> **Regulatory section is general information, not legal advice.** A Pakistani lawyer must review
> before launch.

---

## 0. Executive summary

VibeBridge v1 is effectively unusable for a paying Pakistani user today: checkout is Stripe
(which does not onboard Pakistan businesses directly and whose card flow assumes
international-enabled cards most Pakistanis don't have), pricing is not in PKR, the UI is
English-only, city entry is free-text, and nothing is tuned for flaky mobile data or low-end
Android phones — which is how Pakistan will actually arrive.

The fix is not a translation pass. It is five product decisions:

1. **Sell passes, not subscriptions.** JazzCash, Easypaisa and Raast are push payments — there is
   no reliable card-on-file auto-renew for the mass market. Pro = 7 / 30 / 90-day prepaid pass,
   paid by wallet, Raast, PayPak or bank transfer through one local aggregator (PayFast first
   choice, Safepay second). Stripe stays only for diaspora/international cards.
2. **Price in PKR at Pakistani levels:** Rs 199 / week, Rs 399 / month, Rs 999 / quarter as the
   starting ladder (test, don't assume).
3. **Design for 3G moments on a 4G network:** data-saver mode on by default on mobile data,
   client-side image compression, resumable everything, audio-first calls.
4. **Urdu + Roman Urdu UI**, RTL-correct, with English always one tap away. Roman Urdu is how
   Pakistan actually types; Urdu script is how it reads formal UI. Ship both.
5. **Safety defaults tuned for Pakistan:** location hidden by default, gender filter respected
   strictly for women who set it, one-tap block/report/skip always visible, no phone number ever
   shown to a stranger.

---

## 1. Payments Pakistanis can actually use

### 1.1 The rails, honestly

| Rail | Who has it | How the user pays | Notes for VibeBridge |
|---|---|---|---|
| **Easypaisa** | Tens of millions of mobile accounts; strongest in smaller cities/towns | Wallet PIN approval in app, or OTC token paid in cash at an agent shop | Cheapest published wallet MDR (~1% mobile account, ~2% OTC incl. taxes). OTC matters: users with cash and no bank account can still pay. Wallet-centric — card acceptance on its gateway was discontinued years ago. |
| **JazzCash** | Tens of millions; strongest where Jazz SIMs dominate | Wallet approval, OTC voucher, cards on some merchant accounts, QR/Raast | ~2% incl. taxes published across methods, no setup/monthly fee; CNIC + NTN required; sandbox available. |
| **Raast** (SBP instant payment system) | Anyone with a bank or wallet app | Dynamic QR (desktop) or Request to Pay (mobile); free for the payer | Cheapest rail: aggregators quote ~0.6–1.5% merchant fee; SBP framework caps direct P2M merchant charges far lower and forbids charging the customer. Dynamic QR carries amount + order reference — reconciliation is clean. |
| **PayPak debit cards** | Local debit cards issued by Pakistani banks; many are **not** enabled for international/e-commerce transactions by default | Card entry on gateway page | The card most Pakistanis actually hold. Stripe-style checkout fails here twice: no PayPak scheme support and session-not-activated cards. Aggregator must explicitly support PayPak. |
| **Visa/Mastercard (local)** | Smaller, urban, higher-income slice; credit cards rare | Card entry + 3-D Secure / bank OTP | Works via aggregators; expect higher decline rates (inactive e-commerce sessions, limits). |
| **Bank transfer / IBAN** | Banked users | Manual transfer or gateway bank-account debit | Manual transfer = support burden and fake-receipt fraud. Only via gateway (PayFast bank transfer / Raast), never "send screenshot to WhatsApp". |
| **OTC voucher/token** | Cash users, no account needed | Pay cash at JazzCash/Easypaisa agent shop against a token | Slow settlement (Easypaisa OTC ~7 working days) but unlocks the cash economy. Entitlement should activate on gateway confirmation, not on user claim. |

**What will not work as primary:** Stripe (no Pakistan merchant onboarding; diaspora only),
PayPal (not available in Pakistan), Apple Pay/Google Pay as the main path (thin local card
enablement), crypto (regulatory grey zone, not mass-market).

### 1.2 Aggregators / gateways

| Gateway | Methods in one contract | Published/planning fees | Setup | Onboarding reality |
|---|---|---|---|---|
| **PayFast (Premier PayFast, Avanza)** — SBP-licensed PSP | Visa, Mastercard, UnionPay, **PayPak**, bank transfer, JazzCash, Easypaisa, Raast QR + Request to Pay | Raast ~0.6–0.95%, wallets ~2.2%, cards ~2.95% (quoted per merchant) | **Rs 20,000 one-time**, no monthly | NTN mandatory for every merchant incl. individuals; KYC ~3–4 working days claimed, plan 1–2 weeks; settlement ~T+2 |
| **Safepay** — SBP-licensed | Domestic + international cards, wallets, Raast | Cards 2.9% + Rs 30, intl +0.3%, wallets/Raast ~1.5%; dispute Rs 3,000 | None on standard plan | Cleanest published pricing and developer experience; website must pass their checklist (contact page, terms, privacy, refund policy — which we need anyway). The Rs 30 flat fee hurts at Rs 199 price points: that's 15% before the percentage. Push wallet/Raast first in checkout order. |
| **XPay by PostEx** | Cards incl. PayPak, JazzCash, Easypaisa, bank transfer, Google Pay | 0.3% platform fee **on top of** underlying acquirer MDR; custom pricing for non-Shopify | Sales-led | Embedded checkout + dynamic routing can lift success rates; total cost is opaque until quoted. Worth a quote, not a default. |
| **Keenu (Wemsol)** — SBP-licensed EMI | Visa, Mastercard, UnionPay, PayPak, Raast; POS + online | Mostly on-request; Raast reported ~0.95% | Sales-led | Omnichannel/POS heritage; fine as a second quote, less digital-native for a chat app. |
| **Direct JazzCash / Easypaisa merchant accounts** | Own wallet (+ OTC; JazzCash cards on some accounts) | Easypaisa 1%/2%, JazzCash ~2% incl. taxes | Usually none | Cheapest MDR, but two integrations, two KYCs, two reconciliation reports, no PayPak/Raast/bank in the same checkout. Phase 2 optimization once volume justifies it. |
| **Bank gateways (HBL, Bank Alfalah Alfa, UBL, Meezan)** | Cards + some wallets/Raast | ~2.5–3.5% + fixed; setup/annual fees vary, can be large | Bank relationship required | Only if an existing business account makes it trivial. Otherwise slower than aggregators. |

**Recommendation:** launch Pakistan checkout on **PayFast** (only single contract covering
PayPak + both wallets + Raast + bank), get a competing written quote from **Safepay** and
**XPay**, keep **Stripe for diaspora cards only** behind the same entitlement system.
Verify SBP licensing of any provider before signing; never route money through an unlicensed
gateway or a personal wallet account.

**Onboarding checklist (start day one, it's the long pole):** NTN, CNIC, business bank account
in the business name, live website with contact details, terms, privacy policy, refund/
cancellation policy, pricing page. Expect the category question: a stranger-chat/dating-adjacent
app may face extra scrutiny or refusal from conservative acquirers — describe the product
accurately (18+ social chat with moderation), have the safety story (age gate, risk engine,
report/block, moderation queue) in the application pack, and line up the second gateway before
you need it.

### 1.3 Pricing in PKR

Pakistani consumer subscriptions that work are priced like mobile packages, not like US SaaS.
Starting ladder to A/B test (prepaid passes, no auto-renew):

| Pass | Price | Rationale |
|---|---|---|
| Pro 7 days | **Rs 199** | Impulse price; below a typical weekly mobile bundle; wallet-balance friendly |
| Pro 30 days | **Rs 399** | Anchor tier; ~Rs 13/day framing |
| Pro 90 days | **Rs 999** | Committed-user discount; fewer payment frictions |
| Diaspora (Stripe) | US$4.99 / month | Separate price book; do not convert PKR price at FX |

Rules: show PKR first for Pakistan IPs/accounts, taxes included in displayed price, payment
method order = Easypaisa → JazzCash → Raast → PayPak/card (cheapest + most-held first),
one-tap renewal reminder 2 days before expiry (in-app + optional WhatsApp/SMS later),
grace period 24h so a failed renewal doesn't hard-cut a conversation, refund policy written
in Urdu + English (digital pass: refund if unused within 48h, pro-rata goodwill after —
confirm with gateway dispute rules).

**Entitlement design consequence:** `Subscription` becomes *pass* semantics — `startsAt`,
`expiresAt`, `provider`, `providerTxnId`, idempotent webhook/IPN handling, entitlement checked
against expiry, not a boolean that a missed webhook leaves on forever. (Payments engineer owns
the schema; this doc owns the market requirement.)

---

## 2. Performance on Pakistani networks

Reality check: PTA/Opensignal Q4 2025 put national average mobile download at ~18.6 Mbps and
upload at ~5.6 Mbps, with wide city/operator variance and ~93.6% time-on-network — and averages
hide the tail: congested evenings, indoor coverage, load-shedding-driven tower issues, and
users on small data bundles who count megabytes. Design for the tail.

**Budgets (acceptance criteria, not aspirations):**
- First chat screen interactive in **< 3s on a throttled 3G profile** (1.6 Mbps / 300ms RTT) on a
  low-end Android (2–3 GB RAM).
- Text message round-trip perceived instant: optimistic send + server ack, queue-and-retry on
  disconnect — a message must never silently vanish.
- Photo send default ≤ **300 KB** after client compression (data-saver) / ≤ 1 MB (standard).
- Video call adapts down to audio-only automatically instead of dying.

**Implement:**
1. **Data-saver mode** — auto-on when `navigator.connection.saveData` or effectiveType is
   2g/3g/slow-4g, manual toggle in settings, persisted. Effects: image compression harder,
   no auto-download of partner photos (tap to load, blurred placeholder), video starts
   audio-only with "turn camera on", reduced presence/typing chatter.
2. **Client-side image compression** before upload (canvas resize to max 1280px, WebP/JPEG
   quality ~0.75 data-saver / 0.85 standard), strip EXIF (also a safety requirement — GPS),
   upload progress + cancel + retry with the same idempotency key.
3. **Reconnect-resume:** socket reconnect with backoff + jitter, session resume token, missed
   message catch-up by cursor, "reconnecting…" state that doesn't nuke the chat UI, queue
   position preserved across brief drops. Load-shedding and tunnel drops are normal life.
4. **TURN/relay placement:** coturn in a region close to Pakistan (e.g. Singapore/Mumbai-class
   latency; evaluate a Pakistan-adjacent cloud region when available), relay-only option for
   privacy, ephemeral credentials. P2P will fail often behind carrier NAT — TURN is not
   optional here, and its bandwidth cost must be in the unit economics.
5. **Payload discipline:** compress socket payloads, paginate history by cursor (never load
   1,000 messages), lazy-load modals, code-split video, service-worker cache of the app shell
   so repeat opens are instant on bad networks.
6. **Offline queue:** compose offline, send on reconnect; friend threads readable offline from
   local cache (encrypted-at-rest where the platform allows, clear on logout).

---

## 3. Language — Urdu, Roman Urdu, RTL

- **Three UI languages at launch:** English, **Roman Urdu** (Latin script — how Pakistan types
  on WhatsApp), **Urdu** (Nastaliq script, RTL). Language picker on first run + in settings;
  default by browser locale, never forced by IP alone.
- **Roman Urdu is a first-class localization, not a transliteration afterthought:** strings
  written the way people write ("Chat shuru karein", "Agla banda", "Block kar dein?"), reviewed
  by a native speaker. Machine-translating English → Urdu script → Roman produces garbage;
  budget for human review of the ~200 core strings.
- **RTL correctness:** `dir="rtl"` for Urdu, logical CSS properties (margin-inline-start etc.),
  mirrored icons where directional, chat bubbles flip sides correctly, numbers/dates/price in
  Western digits with Rs formatting (Rs 399) unless user chooses Urdu numerals.
- **Fonts:** subsetted Nastaliq webfont (e.g. Noto Nastaliq Urdu) lazy-loaded only when Urdu is
  selected — don't tax every user's data bundle for it. Line-height must accommodate Nastaliq
  ascenders or text clips.
- **Safety copy in all three languages:** age gate, report/block reasons, "chat ended",
  payment errors, refund policy. A user who can't read the report flow doesn't have a report flow.
- **Moderation implication:** risk engine and abuse wordlists need Urdu + Roman Urdu coverage
  (age disclosure, solicitation, harassment terms in Roman Urdu are how it will actually be
  typed). Flag for security/moderation owners.

---

## 4. Local UX & cultural safety

### 4.1 Identity norms
- **Phone number is identity in Pakistan** (WhatsApp/JazzCash/Easypaisa all key on it) — but in
  stranger chat, showing a number is a safety disaster. Offer optional phone verification
  (OTP) as a *trust signal and account recovery* method, **never display the number**, never
  make it required to chat. OTP cost per SMS and SIM-churn/recycled numbers must be in the design.
- Default alias + avatar, no real-name pressure. CNIC verification is **not** appropriate for a
  chat app's mass market (friction + data-protection liability); reserve stronger checks for
  payment disputes/moderation escalation only.

### 4.2 Location & city list
- Free-text city → curated Pakistan list with search: Karachi, Lahore, Islamabad, Rawalpindi,
  Faisalabad, Multan, Peshawar, Quetta, Hyderabad, Gujranwala, Sialkot, Bahawalpur, Sargodha,
  Sukkur, Larkana, Abbottabad, Mardan, Rahim Yar Khan, Sahiwal, Okara, Kasur, Sheikhupura,
  Jhang, Dera Ghazi Khan, Mirpur (AJK), Muzaffarabad, Gilgit, Skardu, Gwadar + "Other / hide".
  Roman + Urdu names searchable.
- **Location hidden by default.** Show region only if the user opts in; never distance in km,
  never a map pin. "Same city" matching is a filter the user chooses, not a disclosure forced
  on them. This matters most for women users and smaller cities where "female, 24, Bahawalpur"
  is identifying.

### 4.3 Safety for women users (design centre, not edge case)
Stranger chat in Pakistan carries real harassment and blackmail risk, disproportionately for
women; photo misuse and screenshot extortion are the known harm patterns. Defaults:
- Gender filter, when set by a woman seeking women-only or specific matching, is **strict** —
  Smart Widen must never silently widen gender. Widen age/city first, ask before widening gender.
- Photos blurred until tap (already in v1), screenshot deterrence messaging, view-once option
  for friend-thread photos, no photo download button in stranger chat.
- **Block / Report / Skip always visible**, one tap, no confirmation dialog slowing escape
  (confirm after, not before). Block = never re-match + device/IP-velocity signals server-side.
- Quick-exit: one gesture returns to a neutral screen.
- No "last seen", no online-now broadcast to strangers, no read-receipt pressure in stranger
  chat (friend threads only, toggleable).
- Urdu/Roman Urdu harassment reporting with categories people recognize, and visible
  consequences ("3 reports = review") without leaking the risk score.
- Family/shared-phone reality: discreet app name/icon option in PWA, PIN lock for friend
  threads, notifications with no message preview by default.

### 4.4 Everyday UX details
- Time format 12-hour, Asia/Karachi default timezone, dates like "24 Dec".
- Prayer-time / Ramadan awareness is a retention nicety (quiet hours), not a launch blocker.
- Load-shedding: "connection lost, your place is saved" beats an error screen.

---

## 5. Regulatory basics (not legal advice)

- **PECA 2016 (amended Jan 2025)** is the operative cybercrime/content law: offences around
  identity misuse, harmful disclosure, spamming, and child sexual abuse material; service
  providers can be required to retain traffic data (s.32, at least one year) and cooperate with
  lawful orders. The 2025 amendment created a Social Media Protection and Regulatory Authority
  with platform enlistment and content-removal powers; implementation was still ramping up
  through 2026, with PTA handling much in practice. **Implication:** build the compliance
  plumbing now — report queue, content-removal workflow with audit log, law-enforcement request
  process, traffic-data retention policy — even if the regulator's portal isn't live.
- **PTA:** telecom licensees are PTA-regulated; a chat app is not a telecom licensee, but PTA is
  the practical point of contact for content complaints and URL blocking risk. A local contact
  point and fast takedown SLA reduce existential risk.
- **Data protection:** as of late 2026 Pakistan still has **no enacted comprehensive data
  protection act** — the Personal Data Protection Bill has been drafted/re-drafted since 2018
  without passage; drafts propose a National Commission and possible localization of "critical"
  personal data. Build to the draft's direction anyway (consent, purpose limitation, deletion,
  breach notice, data inventory) — it is also just good security, and app stores/gateways ask.
- **Age:** 18+ positioning must be real — blocking age gate, underage detection, immediate
  termination + reporting path for CSAM (PECA + international obligations via NCMEC CyberTipline
  reporting runbook). This is the single largest legal/moral exposure of the product category.
- **Payments:** only SBP-licensed PSOs/PSPs/EMIs; NTN and tax registration for the business;
  sales tax on digital services varies by province (e.g. Sindh/Punjab revenue authorities) —
  accountant to confirm treatment of Pro passes.
- **Content norms:** blasphemy, anti-state and obscenity laws create takedown pressure beyond
  Western norms; moderation policy needs a Pakistan annex written with local counsel, and
  moderators who read Roman Urdu.

*None of the above is legal advice. Engage Pakistani counsel before public launch, before
signing a gateway, and before storing identity documents of any kind.*

---

## 6. Distribution — Android-first, low-end, PWA vs Play Store

- Pakistan is an Android market on low-to-mid devices with small storage. **PWA first:**
  installable, offline shell, < 1 MB initial payload target, works on Chrome/Android Go-class
  devices, no Play Store 15–30% cut on Pro passes (critical at Rs 199–399 price points),
  instant updates without review queues.
- **Play Store later, carefully:** Google Play policy on stranger/dating chat is strict
  (age gating, moderation, user-generated content rules) and Play Billing would be required
  for in-app digital goods if distributed there — which reintroduces the card problem.
  If/when listed: free app, Pro sold on web, no in-app purchase steering violations.
  A lightweight TWA wrapper of the PWA is the cheap path.
- **Acquisition reality:** WhatsApp/Instagram/TikTok sharing, Roman Urdu creative, referral
  ("dost ko bulao, dono ko 1 din Pro") beats app-store discovery. Share links must open the
  PWA instantly — every extra step loses half the funnel on mobile data.
- **Device matrix for QA:** 2 GB RAM Android Go, mid-range Samsung/Xiaomi/Infinix/Tecno
  (dominant local brands), Chrome + Samsung Internet, 3G throttle, Urdu RTL on small screens.

---

## 7. Top 10 Pakistan-usability changes to implement now

1. **Pakistan checkout via PayFast** (Easypaisa → JazzCash → Raast → PayPak/card in that order),
   prepaid Pro passes Rs 199/399/999, idempotent IPN/webhook, entitlement by expiry timestamp.
   Start NTN/gateway KYC paperwork immediately — it's the long pole. Stripe remains diaspora-only.
2. **PKR price book + Urdu/Roman Urdu/English checkout and refund copy**, taxes included,
   renewal reminder + 24h grace.
3. **Data-saver mode** (auto on slow/save-data connections): client image compression to
   ≤300 KB, tap-to-load photos, audio-first calls, persisted toggle.
4. **Reconnect-resume + offline send queue** with cursor catch-up; chat UI survives drops.
5. **Roman Urdu + Urdu (RTL) UI** with human-reviewed strings, lazy Nastaliq font, safety copy
   in all three languages.
6. **Safety defaults:** location hidden unless opted in, strict gender filter (Smart Widen never
   widens gender silently), always-visible one-tap Skip/Block/Report, no last-seen/online
   broadcast to strangers, notification previews off by default.
7. **Curated Pakistan city list** (Roman + Urdu searchable, "hide" option) replacing free-text.
8. **TURN relay close to Pakistan** with ephemeral credentials + audio-only fallback; costed
   into Pro pricing.
9. **PWA packaging:** installable, offline app shell, <1 MB initial payload, discreet icon/name
   option, tested on 2 GB RAM Android Go + 3G throttle.
10. **Compliance plumbing:** blocking 18+ age gate, moderation/report queue with Roman Urdu
    coverage, takedown + audit-log workflow, traffic-data retention policy, privacy/terms/refund
    pages in English + Urdu — ready for gateway onboarding, PTA/PECA reality, and app-store review.

---

## Sources consulted (Dec 2026)

- Gateway fees/onboarding comparisons: https://webvisionexpert.com/blog/woocommerce-payment-gateways-pakistan/ ·
  https://www.pixelsproagency.com/blog-payment-gateway-in-pakistan-for-woocommerce.html ·
  https://www.alimcosoft.com/guides/payment-gateways-in-pakistan ·
  https://frinjo.me/blog/cost-to-add-online-payment-to-a-website-in-pakistan-2026 ·
  https://openpay.pk/gateways · https://10xdigitalventures.com/payfast-payment-gateway-integration-pakistan/
- Raast P2M: https://docs.barcoder.ai/docs/payments/PK/raast-p2m-qr ·
  https://yarqat.com/insights/raast-qr-payments-for-merchants ·
  https://rapid-gateway.com/blog/raast-qr-payments-for-merchants
- Network reality: https://www.techjuice.pk/pta-report-shows-mixed-mobile-internet-experience-across-pakistan/ ·
  https://propakistani.pk/2026/02/11/pta-reveals-top-mobile-networks-of-q4-2025/ ·
  https://www.techjuice.pk/pakistans-mobile-subscriber-base-crosses-200-million-4g-users-surge/
- Law status: https://www.recordinglaw.com/world-laws/world-data-privacy-laws/pakistan-data-privacy-laws/ ·
  https://irfanlaw.com/blog/data-protection-peca-businesses-pakistan.html
