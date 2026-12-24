# VibeBridge — SEO Strategy & Technical Specification

| Field | Value |
|---|---|
| Owner | SEO Expert, reporting to CEO |
| Status | Draft for CEO approval — gates launch |
| Baseline | v1: one client-rendered page (`/`), metadata = title + description only (`src/app/layout.tsx:4-7`). No robots, sitemap, canonical, OpenGraph, schema, hreflang, or `<h1>` anywhere. SEO today is effectively zero. |
| Order | "Everything from the first variable needs to be SEO optimised" — interpreted as: SEO is an architecture input (routes, rendering, URLs, copy, performance budgets), not a plugin added at launch. |

> **Honest headline:** Random-chat is one of the highest-volume, most brutal SERPs on the
> internet. Head terms ("omegle", "random video chat", "talk to strangers") are owned by
> decade-old domains and app stores; a new domain will not rank for them in year one, full
> stop. The winnable game is (a) long-tail intent clusters, (b) Pakistan + diaspora +
> Roman Urdu/Urdu queries where competition is thin and we have a real product edge,
> (c) "Omegle alternative / sites like Omegle" comparison content, and (d) safety-led
> positioning ("moderated", "no signup", "keep friends") that incumbents can't credibly
> claim. SEO here is a 6–18 month compounding channel, not a launch spike. Anyone promising
> faster in this niche is selling something.

---

## 1. Keyword strategy

### 1.1 Volume framing — read this before trusting any number

No keyword tool was available in this environment, so **no volume below is measured**.
Bands are relative orders of magnitude from category knowledge (Omegle had tens of millions
of monthly visitors pre-shutdown; its brand term remains one of the most-searched chat
queries on earth). Before committing content budget, validate every target in Google
Keyword Planner + Ahrefs/Semrush + Search Console query data, per country (PK, US, GB, AE,
SA, IN) and per language. Treat the bands as prioritisation, not forecasts:

- **Massive** = plausibly 1M+/mo global. **Huge** = 100k–1M. **Large** = 10k–100k.
  **Medium** = 1k–10k. **Niche** = <1k but high intent / low competition.

### 1.2 Intent clusters

| # | Cluster | Example queries | Band | Competition | VibeBridge angle / target page |
|---|---|---|---|---|---|
| K1 | Brand-aftermath | omegle, omegle alternative, sites like omegle, omegle replacement, is omegle back | Massive (brand) / Huge (alternative) | Extreme for brand; high but content-led for "alternative" | `/omegle-alternative` comparison page — honest, safety-led. **Never** imply affiliation; never use Omegle in domain/title as brand. |
| K2 | Core category | random video chat, talk to strangers, chat with strangers, random chat, stranger chat online | Huge | Extreme (OmeTV, Chatroulette, ChatRandom, Azar, app stores) | Homepage long-term; do not expect ranking <12mo. |
| K3 | No-signup | random chat no sign up, talk to strangers without registration, anonymous chat no login | Large | High, but intent matches our #1 feature exactly | `/no-signup-chat` landing + homepage H1 support copy. |
| K4 | Text-first | text chat with strangers, anonymous text chat, chat without camera | Large | Medium-high; video-first incumbents under-serve it | `/text-chat` — text-first is also our safety story. |
| K5 | Filter intent | chat with girls online*, random chat by country, chat with people near me, gender filter chat | Huge | Extreme + policy-sensitive (see §7) | `/chat-by-country/[country]` programmatic (gated, §2.9). *Gender-intent queries: target only with honest, non-objectifying copy; never promise "girls waiting" — deceptive-claims risk + ad-policy violation. |
| K6 | Make friends / loneliness | make friends online, talk to someone when lonely, bored chat, chat when bored | Large | Medium; softer SERPs, content-friendly | `/make-friends-online`, blog/guides. Friend-persistence is our differentiator vs disposable roulette. |
| K7 | Safety / moderated | safe random chat, moderated stranger chat, omegle but safe, random chat without bots | Medium | Low-medium — incumbents can't claim it credibly | `/safety` + comparison content. **Highest-leverage cluster we own.** |
| K8 | Pakistan | random chat pakistan, chat with pakistani girls/boys*, online chat pakistan, talk to strangers pakistan, lahore/karachi chat | Medium (PK geo) | Low-medium; mostly global sites with no local product | `/pk` + `/chat/pakistan/[city]` gated pages. Local payments/Urdu/low-bandwidth = real edge. |
| K9 | Roman Urdu | ajnabi se baat, online dost banana, larki se chat*, muft video chat, anjan logo se baat karo | Medium, almost unmeasured by tools | Very low — almost nobody optimises Roman Urdu | Roman Urdu landing variants (`/ur-roman/...`). Validate via GSC once live; tools undercount this badly. |
| K10 | Urdu script | اجنبی سے بات, آن لائن چیٹ, دوست بنائیں, ویڈیو چیٹ | Medium | Low | `/ur/...` with hreflang ur-PK. |
| K11 | Diaspora | chat with pakistanis abroad, pakistani chat uk/usa/uae/canada, desi chat online, urdu chat | Medium | Low-medium | `/desi-chat`, country pages for GB/US/AE/SA/CA with diaspora copy. Diaspora also pays in USD — highest revenue per user. |
| K12 | Language practice | practice urdu online, chat in urdu, english speaking practice chat | Medium | Medium (Tandem/HelloTalk own formal end) | Guide content; casual-conversation angle. |
| K13 | Competitor comparison | emerald chat alternative, chatrandom alternative, shagle alternative, monkey app alternative, ometv alternative | Medium each | Medium; comparison SERPs reward honest tables | `/compare/[competitor]` — factual, dated, no disparagement, no trademark misuse. |
| K14 | Problem/how-to | how to talk to strangers online safely, is random video chat safe, how to avoid bots on omegle alternatives | Medium | Low-medium, E-E-A-T friendly | Blog/guides feeding K7. |

### 1.3 Competitor teardown (where they win, where we can)

| Competitor | Strength | Weakness we exploit |
|---|---|---|
| OmeTV | Massive crowd, mobile-first, instant match | Safety reputation, app-store removals in some markets, disposable matches, no friend persistence |
| Chatroulette | Original brand, huge recognition | Dated UX, coin-gated filters, safety perception |
| ChatRandom | Long-running, rooms + filters, SEO-deep (years of landing pages) | Ad-heavy, cluttered, weak mobile UX |
| Shagle | Gender/country filters, clean pitch | Filters paywalled hard, thin safety story |
| Emerald Chat | Interest matching, moderation/community pitch, fewer bots | **Requires account** — we win K3 (no-signup) head-on; text mode buried |
| Monkey | Mobile-native, 15-second mechanic, young-skewing brand | App-only, teen-adjacent perception = trust problem for adults |
| Azar / HOLLA | Polished apps, translation, huge in Asia/MENA | Account + profile required, dating-adjacent, paid gems economy |
| CamSurf | "Clean/moderated" positioning | Smaller crowd, slower matching |
| Omegle clones (name-borrowers) | Capture brand spillover | Thin, scammy, camera-permission harvesting — our trust contrast |

**Where VibeBridge wins:** no-signup + text-first + filters that bind + friend persistence
(stranger → friend is a feature nobody above leads with) + Pakistan/diaspora localisation
(Urdu/Roman Urdu, PKR passes, low-bandwidth) + provable safety (age gate, silent risk
engine, blurred photos, one-tap block). Every landing page must sell one of those, or it
doesn't ship.

### 1.4 What we will NOT do

- No "omegle" in domain, app name, or implied affiliation (trademark + trust).
- No fake "X girls online now" counters, fake profiles, or deceptive gender bait.
- No doorway/thin programmatic pages (see quality gates §2.9).
- No keyword-stuffed footers, hidden text, or link schemes — this niche is full of
  penalised sites; clean is a competitive advantage.
- No targeting under-18 intent in any form, ever. All copy is adults-only.

---

## 2. Technical SEO — from the first variable

### 2.1 Rendering strategy: marketing shell vs app shell (the core decision)

v1's `/` is one `"use client"` component: crawlers get an empty shell, no headings, no
copy. That page can never rank. Split the surface:

- **Indexable marketing layer (SSG/SSR, server components):** `/` becomes a server-rendered
  landing (H1, value props, how-it-works, safety, FAQ, footer links) with the chat
  workspace mounted as a client island below/inside it — or, cleaner, landing at `/` and
  app at `/chat`. **Recommendation: `/` = landing + embedded "Start Chat" that routes to
  `/chat` (age gate first).** Landing is static, fast, crawlable; `/chat` is
  `noindex` app shell. This also fixes age-gate UX: search traffic lands on copy, not a
  camera prompt.
- **App/auth/admin routes:** `noindex, nofollow` via metadata + robots disallow
  (`/chat`, `/account`, `/admin`, `/auth/*`, `/api/*`). No index bloat, no thin app URLs
  in the index, no session URLs leaking into SERPs.
- **Content routes (SSG):** `/safety`, `/pro`, `/omegle-alternative`, `/compare/*`,
  `/guides/*`, `/pk`, `/ur/*`, legal pages. All static with ISR only where prices change.

### 2.2 Metadata API — per route, from one source

Create `src/lib/seo.ts` exporting `siteUrl`, `defaultMetadata`, and a `pageMetadata()`
helper (title template `%s | VibeBridge`, description, canonical, OG, Twitter, robots,
alternates/hreflang). Every route exports `metadata` or `generateMetadata` from it — no
hand-rolled tags per page. Rules:

- Title ≤ 60 chars, primary keyword first, brand last. Description 140–160 chars, benefit +
  differentiator + honest 18+ note where relevant. Unique per indexable URL — no duplicates.
- `metadataBase` from `NEXT_PUBLIC_APP_URL`; canonical absolute on every indexable page
  (self-referencing; locale variants canonical to themselves + hreflang cluster).
- Homepage title example: `Talk to Strangers Online — Free Random Chat, No Sign-Up | VibeBridge`.
  (Validate against K2/K3; do not keyword-stuff.)
- Age/rating meta: **do not** add `rating: adult` site-wide — SafeSearch filters out all
  pages carrying it regardless of content, nuking non-explicit pages too. Keep marketing
  copy non-explicit so pages classify as general-audience; 18+ is stated in copy and
  enforced by the age gate, not by an adult rating tag. (Revisit only if a page ever hosts
  explicit content — it must not.)

### 2.3 OpenGraph / Twitter / social

- `openGraph` + `twitter: summary_large_image` on every indexable page via the helper.
- Generated OG images with `next/og` (`opengraph-image.tsx` per route group): brand
  gradient, page title, no people/photos of users, no racy imagery (share-safe in Pakistan
  family-phone reality + ad-policy safe). 1200×630, <300 KB.
- WhatsApp is the share channel in PK: OG title/description must read well in a WhatsApp
  preview; test every template there.

### 2.4 Structured data (JSON-LD)

Server-rendered `<script type="application/ld+json">` from `src/lib/seo.ts` builders:

- `Organization` + `WebSite` (home), `WebApplication` (home + `/pro`: category
  `SocialNetworkingApplication`, `operatingSystem: Web`, offers with PKR + USD price —
  must match real prices or it's a manual-action risk).
- `FAQPage` only where visible FAQ copy exists verbatim on the page (landing, safety,
  compare pages). No invented Q&A, no FAQ spam on every URL.
- `BreadcrumbList` on guides/compare/city pages. `Article` on guides with real author/date.
- Validate in Rich Results Test pre-launch; schema that doesn't match visible content is
  worse than no schema.

### 2.5 robots.txt + sitemap.xml

- `src/app/robots.ts`: allow `/`, disallow `/chat`, `/account`, `/admin`, `/auth/`,
  `/api/`, `/not-available`; declare sitemap URL. No `Crawl-delay` games.
- `src/app/sitemap.ts`: generated from the route registry (static pages + guides + compare
  + approved programmatic pages only), with `lastModified`, `changeFrequency`, priority,
  and hreflang alternates. Programmatic pages enter the sitemap only after passing §2.9
  gates. Split sitemaps (`sitemap-pages.xml`, `sitemap-guides.xml`, `sitemap-geo.xml`)
  once URLs > 5k.
- `noindex` beats robots-disallow for app pages that might get linked (disallowed pages can
  still index as bare URLs). Use both correctly: robots for crawl budget, meta noindex for
  index control.

### 2.6 Semantic HTML & headings

- Exactly one `<h1>` per indexable page (v1 has zero), logical h2/h3 outline, landmarks
  (`header/nav/main/footer`), descriptive link text (never "click here"), lists for
  features/FAQ, `alt` text on every marketing image (user photos stay `alt=""`-ish generic
  and are never indexable assets).
- Footer with internal links: Safety, Pro, Omegle Alternative, Guides, Pakistan/Urdu,
  Terms/Privacy/Guidelines — crawlable on every marketing page.

### 2.7 Core Web Vitals budget (SEO + Pakistan reality = same budget)

Field targets (75th percentile, mobile, PK network): **LCP ≤ 2.0s, INP ≤ 200ms, CLS ≤ 0.05**
(stricter than Google's 2.5s/200ms/0.1 — low-end Android + 3G tail per docs/11).
Budgets enforced in CI (Lighthouse CI on landing + one guide + `/pk`):

- Landing JS ≤ 120 KB gzipped initial (app island lazy-loaded on intent/route change —
  Socket.IO + WebRTC code must never ship in landing bundle).
- Hero: no video autoplay, no stock-photo carousel; CSS gradient + type. Fonts: subset,
  `font-display: swap`, Nastaliq lazy-loaded only on `/ur`.
- Images: `next/image` everywhere marketing; AVIF/WebP, explicit sizes, priority only on
  LCP element. Fix `next.config.ts` wildcard `remotePatterns: **` — allowlist own CDN/S3
  host only (security + prevents optimizer abuse).
- No layout shift from age-gate/modal mounts: reserve space, overlay doesn't reflow.
- Third parties: zero on landing at launch (analytics deferred/self-hosted; no chat widgets,
  no ad tags — ads are restricted in this category anyway, §7).

### 2.8 URL structure

- Lowercase, hyphenated, keyword-readable, shallow: `/omegle-alternative`, `/text-chat`,
  `/no-signup-chat`, `/make-friends-online`, `/safety`, `/pro`, `/guides/[slug]`,
  `/compare/[competitor]`, `/chat/pakistan`, `/chat/pakistan/lahore`, `/pk`, `/ur/...`,
  `/ur-roman/...`.
- Locale strategy: subdirectories (`/ur/`, `/ur-roman/`), English at root. hreflang:
  `en`, `ur-PK`, `x-default` → English. Roman Urdu has no ISO code — serve as `ur-PK`
  alternate only if it's the Urdu-script version's sibling; otherwise treat Roman Urdu
  pages as English-locale content targeting Roman queries and do not fake an hreflang code.
  (Decide once, document in `seo.ts`.)
- No trailing-slash duplicates (Next default + canonical), no query-param indexables,
  filters/UTMs canonicalised away.

### 2.9 Programmatic pages — quality gates (thin-content penalty defence)

City/country/language pages are where this niche wins or gets penalised. A programmatic
page ships only if **all** gates pass:

1. **Real local value:** unique copy (≥300 words genuinely local: language, cities, payment
   methods, safety notes), localised FAQ, local currency where relevant. Find-replace city
   name = doorway page = do not ship.
2. **Live product truth:** page only exists for places we actually match users in; no
   "chat with people in [city]" if the queue there is empty — start with Pakistan cities
   (Karachi, Lahore, Islamabad, Rawalpindi, Faisalabad, Multan, Peshawar, Quetta) +
   diaspora hubs, expand on queue data.
3. **Demand evidence:** query data (GSC/Keyword Planner) or strategic locale reason on file.
4. **Internal linking:** hub page (`/chat/pakistan`) links down; city pages link up +
   sideways to 3–5 siblings max. No orphan programmatic pages.
5. **Indexation control:** launch programmatic sets in batches ≤50, watch GSC
   "Crawled — currently not indexed" + quality signals for 4 weeks before next batch.
   Pages that don't index or get impressions in 90 days get merged or noindexed.

### 2.10 Internal linking architecture

Hub-and-spoke: Home → {No-Signup, Text Chat, Make Friends, Omegle Alternative, Safety,
Pro, Pakistan hub} → guides/compare/city spokes → back to hub + Start Chat CTA. Every
guide links to exactly one money page + safety. Anchor text descriptive and varied.
Breadcrumbs on all spokes.

---

## 3. Content plan

### 3.1 Landing page (`/`) copy structure — server-rendered, in order

1. **H1** (K2/K3): "Talk to strangers online — free, instant, no sign-up" + subhead with
   differentiators (filters, text-first, keep friends, 18+ moderated). Primary CTA
   "Start Chat" → age gate → `/chat`. Secondary: "How it works".
2. **Trust strip:** 18+ only · moderated · no signup · block/report one tap. (Only claims
   that are true at launch — no invented user counts.)
3. **How it works** (3 steps) → **Features** (filters/Smart Widen, text+photo+video,
   add-friend persistence, safety) → **Why not disposable roulette** (comparison mini-table
   vs typical Omegle clones) → **Pakistan/diaspora section** (Urdu/Roman Urdu, JazzCash/
   Easypaisa Pro passes, low-bandwidth) → **Pro teaser** (PKR + USD, honest) → **FAQ**
   (6–8 real questions, FAQPage schema) → footer hub links.
4. Copy rules: plain words, Roman-Urdu-aware English for PK section, no dating/hookup
   framing (positioning + ad-policy + payment-category survival), no gender bait.

### 3.2 Guide/blog topics (first 12, mapped to clusters)

1. Omegle is gone: what actually replaced it (K1) · 2. Is random video chat safe? An honest
guide (K7/K14) · 3. How to talk to strangers online without getting scammed (K14) ·
4. Text chat vs video chat with strangers: which is safer (K4) · 5. How to make friends
online as an adult (K6) · 6. Random chat in Pakistan: Urdu, Roman Urdu and staying safe
(K8/K9) · 7. Ajnabi se online baat — Roman Urdu guide (K9) · 8. Emerald Chat vs VibeBridge
(K13) · 9. ChatRandom alternatives compared (K13) · 10. Why random chat is full of bots
and how moderation actually works (K7) · 11. Practice Urdu/English by chatting with real
people (K12) · 12. Lonely at 2am: healthier ways to talk to someone (K6, careful,
non-exploitative tone + resources).

Cadence: 2/month quality > weekly thin. Each guide: one cluster, one money-page link,
author + date, updated stamp, FAQ block only if real.

### 3.3 FAQ (landing/safety — visible copy = schema copy)

Is VibeBridge free? Do I need an account? Is it 18+ only and how is that enforced? Can I
chat by text without camera? How do filters/Smart Widen work? How do I block/report? What
happens to my photos? How do I keep a friend? How do I pay for Pro in Pakistan (JazzCash/
Easypaisa)? Is my location shown? (Answer: city only if you choose it, never exact.)

## 4. Local / Pakistan SEO

- `/pk` hub (English + Roman Urdu sections) and `/ur/` mirror; hreflang `ur-PK`; PKR prices
  in copy + `WebApplication` offers; JazzCash/Easypaisa/Raast named — these are search
  terms and trust signals locally.
- City pages per §2.9 gates, Roman + Urdu city names in copy (searchable both scripts).
- Google Business Profile: **not applicable** (no physical premises; do not fake one).
  Local SEO here = geo landing pages + PK geo-targeting in Search Console + local-language
  content + local backlinks (PK tech blogs, university/creator mentions, app directories).
- Diaspora: `/desi-chat` + GB/US/AE/SA/CA pages in English with Urdu/Roman Urdu sections;
  these users search in English and pay in hard currency — treat as first-class, not an
  afterthought.
- Performance is local SEO: PK field CWV on low-end Android decides rankings there (§2.7).

## 5. Measurement

- **Search Console** (domain property) + Bing Webmaster from day one; verify via DNS.
  Watch: index coverage, "Crawled — currently not indexed" (programmatic quality signal),
  queries by country/language (validates K8/K9/K10 where tools are blind), CWV field data.
- **Analytics:** privacy-respecting (Plausible/self-hosted or GA4 with consent), events:
  landing → age-gate pass → queue join → first match → Pro view → checkout. SEO judged on
  matches and revenue per landing page, not sessions.
- **Rank tracking:** weekly, ~60 queries across clusters × {PK, US, GB, AE} × {EN, Roman
  Urdu, Urdu}. Report cluster-level movement, not vanity head terms.
- **Content review:** quarterly prune/merge pages with zero impressions; refresh compare
  pages (competitor facts rot fast — date every claim).

## 6. SEO acceptance checklist (launch gate)

- [ ] `/` server-renders H1 + full copy with JS disabled; `/chat` noindexed
- [ ] Unique title/description/canonical/OG/Twitter on every indexable URL (crawl-verified)
- [ ] robots.txt + sitemap.xml live, sitemap submitted in GSC, zero app/admin URLs in index
- [ ] JSON-LD validates (Rich Results Test); FAQ schema matches visible copy exactly
- [ ] hreflang EN/UR cluster validates; canonicals self-referencing per locale
- [ ] CWV lab + budget: landing LCP ≤2.0s (Moto G/4G throttle), JS ≤120 KB gz, CLS ≤0.05
- [ ] One h1/page, landmarks, alt text, descriptive anchors (automated crawl check in CI)
- [ ] OG previews verified in WhatsApp + X + Facebook debuggers
- [ ] No adult-rating meta, no explicit/racy imagery or copy on marketing pages
- [ ] Programmatic batch 1 passed all §2.9 gates; batch size ≤50
- [ ] GSC + Bing verified; rank tracker + analytics events firing
- [ ] 404 page helpful + linked; redirects map for any renamed URL (301, no chains)

## 7. 18+ category restrictions — honest notes

- **Google Ads:** dating/companionship ads need advertiser certification (Mar 2025 policy);
  "livestream or chat apps whose primary focus is meeting new people" sit in this bucket,
  and dating/companionship ads are **not eligible to serve in Pakistan** (also SA/AE-adjacent
  restrictions apply by country list). Sexually suggestive live chat is restricted
  (age/SafeSearch/query-gated). Translation: paid search is largely unavailable to us in PK
  and constrained elsewhere — **SEO + organic/social sharing is the acquisition channel**,
  which is why this document exists. Keep marketing copy non-sexual to stay in the
  "general dating/companionship" bucket and out of "sexual entertainment."
- **SafeSearch:** explicit-content classification suppresses pages on non-explicit queries.
  Non-explicit marketing copy + no adult rating tag (§2.2) keeps us visible on general
  queries; we will still be filtered for some users/queries — unavoidable in this category.
- **App stores / social ads:** TikTok/Meta heavily restrict dating/live-chat; Play Store
  treats random-chat harshly (OmeTV removals). PWA + web SEO avoids store gatekeepers
  (aligns with docs/11).
- **Payments knock-on:** category classification by gateways (docs/10) is influenced by
  public copy. SEO copy that reads "hookup" endangers acquiring; copy that reads
  "moderated social chat for adults" protects it. Same words, three audiences: Google,
  users, risk teams.
- **Age-gating vs crawling:** age gate must not block crawlers from marketing copy (no
  interstitial over indexable content for bots; gate lives on `/chat` entry, not on `/`).
  Cloaking (different content for bots) is prohibited — same copy for everyone, gate is a
  user-flow step, not a content swap.

## 8. Top 12 SEO implementations — do now

1. **Split landing vs app** — server-rendered `/` landing (H1, copy, FAQ, footer) + noindex
   `/chat` app shell. Files: `src/app/page.tsx` (becomes server component),
   `src/app/chat/page.tsx` (moves workspace), `src/components/landing/*`.
2. **`src/lib/seo.ts` metadata system** — `metadataBase`, title template, canonical, OG/
   Twitter, robots, hreflang helper; wire into `src/app/layout.tsx` + every route.
3. **`src/app/robots.ts` + `src/app/sitemap.ts`** — disallow app/admin/api, generated
   sitemap from route registry.
4. **JSON-LD builders** in `seo.ts` (Organization, WebSite, WebApplication, FAQPage,
   BreadcrumbList) rendered server-side on landing/safety/pro/guides.
5. **OG image generation** — `src/app/opengraph-image.tsx` (+ per-section variants) via
   `next/og`, share-safe templates.
6. **Money landing pages** — `/omegle-alternative`, `/no-signup-chat`, `/text-chat`,
   `/make-friends-online`, `/safety`, `/pro` (SSG, unique copy per §3).
7. **Pakistan hub + locale scaffold** — `/pk`, `/ur/`, `/ur-roman/` with hreflang wiring in
   `seo.ts`; Roman Urdu landing copy human-reviewed.
8. **Programmatic geo framework with gates** — `/chat/pakistan/[city]` template + data file
   with per-city unique copy fields; batch-1 cities only; sitemap inclusion flag per page.
9. **Guides engine** — `/guides/[slug]` MDX/static content, Article schema, author/date,
   internal-link rules; publish first 4 guides from §3.2 at launch.
10. **Compare pages** — `/compare/[competitor]` (Emerald, ChatRandom, Shagle, Monkey,
    OmeTV) factual dated tables, trademark-safe.
11. **Performance budget in CI** — Lighthouse CI (landing/pk/guide), bundle-size gate
    (landing JS ≤120 KB gz, socket/WebRTC code split out), `next.config.ts` image
    `remotePatterns` allowlist (kill `**`).
12. **Measurement wiring** — GSC/Bing verification meta/DNS, privacy-respecting analytics
    with funnel events, rank-tracker query set (§5), SEO crawl check script in CI
    (titles/canonicals/h1/noindex assertions).

*Sources checked Dec 2026: Omegle shutdown 8 Nov 2023 and successor landscape
(socialhub365, chatwhenbored, jawna roundups); Google Ads dating/companionship +
sexual-content policies (support.google.com). Keyword bands are unmeasured estimates —
validate in Keyword Planner/Ahrefs/GSC before budget commitment (§1.1).*
