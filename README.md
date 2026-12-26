# NextRando — Hit Next. Meet someone new.

Formerly VibeBridge (renamed 26 Dec 2026). Brand system: `docs/nextrando-brand.md`,
tokens in `docs/nextrando-tokens.css`/`.json`, assets in `public/brand/`.

**Canonical / domain switch:** the live URL is still https://vibebridge.onrender.com
(Render service + GitHub repo keep the old name so deploys don't break). Canonicals,
OG URLs, sitemap and JSON-LD all derive from `NEXT_PUBLIC_APP_URL`
(`src/lib/seo.ts` `siteUrl()`), which falls back to the onrender URL. The locked
domain `nextrando.chat` is **not bought yet** — never point canonicals at it before
purchase. When it is bought: point DNS at Render, add the custom domain in Render,
set `NEXT_PUBLIC_APP_URL=https://nextrando.chat`, redeploy, and 301 the onrender
host to the domain.

# NextRando v2 — production rebuild

Full engineering-team rebuild (docs/01–14: product, architecture, security, UX,
QA/SRE, DB scale, WhatsApp chat, NextRando design system, security audit,
payments, Pakistan, admin panel, international payouts, SEO).
CEO report: docs/00-ceo-report.md.

Run locally: `npm install && npm run dev` → http://localhost:3000
Admin: http://localhost:3000/admin (dev: admin login via ADMIN_BOOTSTRAP env;
set ADMIN_BOOTSTRAP_EMAIL/PASSWORD in production).
Production refuses to boot without SESSION_SECRET(32+), DATABASE_URL, REDIS_URL,
https NEXT_PUBLIC_APP_URL, demo billing off (ALLOW_LOCAL_MODE=true overrides for
local production-mode testing only).
Tests: `npm test` · Load smoke: `node scripts/load-smoke.mjs http://localhost:3000 40 10`

---

# NextRando

No-signup instant random-to-friend chat: anonymous session on load, age/gender/location
filters with Smart Widen, skip & re-queue, friend requests with persistent threads,
photo sharing, 1:1 WebRTC video calls, optional account sign-up, Pro tier entitlements,
and silent server-side anti-underage risk scoring (scores are never sent to the client).

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS — UI and REST API routes
- Node.js custom server (`server.ts`) + Socket.IO — matching queue, chat, friend events,
  WebRTC signaling, report/block, disconnect cleanup
- Redis (`REDIS_URL`) for queue presence + risk scores, in-memory fallback in local dev (logged)
- PostgreSQL via Prisma (`DATABASE_URL`), in-memory store fallback in local dev (logged)
- S3-compatible storage (AWS S3 / Cloudflare R2) presigned uploads, local `/public/uploads` fallback in dev
- WebRTC (`RTCPeerConnection` + `getUserMedia`) with STUN/TURN from env (`STUN_URL`, `TURN_URL`,
  `TURN_USERNAME`, `TURN_CREDENTIAL` — use coturn for TURN in production)
- Stripe Checkout + webhook for Pro, with a demo upgrade toggle when Stripe keys are absent

## Run locally (zero config)

```bash
npm install
npm run dev
```

Open http://localhost:3000 in **two browser windows** (or one normal + one private/incognito
window so they get separate anonymous sessions), set age/gender/country in each, and click
**Start Chat** in both. That is the whole setup — no database, Redis, S3 or Stripe keys needed
for local testing; each missing service falls back to a clearly-logged local mode.

Production:

```bash
cp .env.example .env.local   # fill in DATABASE_URL, REDIS_URL, S3_*, TURN_*, STRIPE_*, SESSION_SECRET
npm install
npm run db:push              # create Postgres tables from prisma/schema.prisma
npm run build
npm start
```

To test the demo Pro toggle under `npm start` (production mode) without Stripe keys,
run `ALLOW_DEMO_BILLING=true npm start`. In `npm run dev` the demo toggle is on automatically.

Optional Postgres + Redis + coturn TURN: `docker compose up -d` (see `docker-compose.yml`),
then set `DATABASE_URL`, `REDIS_URL` and `TURN_*` in `.env.local` and run `npm run db:push`.

If `prisma generate` cannot reach the Prisma binary CDN on your network, use a mirror:
`PRISMA_ENGINES_MIRROR=https://registry.npmmirror.com/-/binary/prisma npx prisma generate`.

## Tests

```bash
npm test          # risk engine, matchmaking, contracts, live socket integration
npm run typecheck
npm run build
npm run verify:live   # with the server running: 16 end-to-end checks (session, upload,
                      # billing, signup, socket match/chat/photo/call/friend/skip)
```

## How the flows work

1. **Instant chat** — `GET /api/session` issues an anonymous actor + signed token
   (HttpOnly cookie + localStorage backup). Start Chat emits `queue:join`.
2. **Matching** — server queue checks mutual age/gender/country/city filters; Smart Widen
   relaxes city (8s), then country + age range (18s), then all filters (30s). Pro users
   are served first. Blocked pairs never match.
3. **Skip** — `match:skip` tears down the room (and any call) on both sides and re-queues.
4. **Friends** — `friend:request` / `friend:respond`; accepted friends get a persistent
   thread (`friend:open`) with saved history. Guests can add friends in-session; creating
   an account keeps the same actorId so friends/history carry over.
5. **Photos** — client validates type/size (5MB Free / 15MB Pro), `POST /api/uploads/presign`,
   PUT the file, then `chat:send` with `imageUrl`. Non-friend photos blur until tapped.
6. **Video** — `call:invite` → Accept/Decline banner → `webrtc:offer` / `webrtc:answer` /
   `webrtc:ice-candidate` relayed over Socket.IO; mute, camera toggle, switch camera, end call.
7. **Pro** — `POST /api/billing/checkout` returns a Stripe Checkout URL when configured,
   otherwise demo-upgrades instantly. `POST /api/billing/webhook` verifies Stripe signatures
   and drives the entitlement. Passes $4.99/7d, $9.99/30d, $19.99/90d, non-renewing.
   Pro: Stealth, unlimited gender/location filters (Free: 1 filtered match/day each),
   **Boost** (15 min matched-first + Spotlight; Pro 3/day, Free 1/week; bots never
   boosted, Stealth cannot spotlight, admin kill-switch + daily limit in Admin > System),
   **Reconnect** (people met in last 24h; Pro initiates, other accepts free — mutual
   consent; Free sees the real count only; blocked/stealth-hidden never listed, bots
   labelled AI). Boost/Reconnect/trial/stealth state is server-memory (resets on
   restart) until Prisma columns land — same documented parity gap.
8. **Safety (silent)** — `src/lib/riskEngine.ts` normalizes text (spaced digits, number words,
   leetspeak, `14yo`, `u18`) and scores underage self-disclosure, age-asking and solicitation
   patterns server-side. Medium risk silently blocks media/friend escalations; severe signals
   end the match with only a generic "Chat ended". Scores never reach the client.

## Manual verification checklist

- [ ] Open `/` — header shows NextRando + "Instant Session", no signup wall
- [ ] Two windows → Start Chat in both → matched, partner alias/region/online dot shown
- [ ] Filters button opens modal; sidebar age/gender/country/city + Smart Widen toggle work
- [ ] Send text both ways; typing indicator + timestamps + read status update
- [ ] Photo button: send jpg/png/webp; non-friend photo is blurred until tapped; click opens lightbox
- [ ] Oversized/wrong-type photo is rejected with a clear message (5MB Free)
- [ ] Video Call → other side sees Accept/Decline → accept → both videos show; Mute Mic,
      Camera Off/On, Switch Camera, End Call all work; Decline shows "Call declined"
- [ ] Add Friend → Request Sent; other side Friends badge increments → Accept → "Friends ✓"
- [ ] Friends drawer lists the friend with online dot; Open chat loads saved history
- [ ] Next / Skip ends the chat for the partner ("Chat ended") and re-queues you
- [ ] Report and Block both end the chat; blocked user never re-matches with you
- [ ] Go Pro modal shows Free vs Pro incl. Boost/Reconnect; Go Pro enables Pro badge + 15MB uploads (demo locally)
- [ ] Boost me → countdown shows, Spotlight lists you for other windows; Stealth on → Boost refused with reason
- [ ] After a chat, "People you met today" count is real; Pro Chat again → other side Accept/Pass → rematch
- [ ] Sign In / Account: create account, sign in, and demo account all work; friends persist
- [ ] Narrow filters with Smart Widen on: queue note shows filters widened after ~8–30s
- [ ] Disconnect one window mid-chat: partner sees "Chat ended", no stuck room
- [ ] `GET /api/health` reports database/queue/uploads/billing modes
- [ ] `npm test`, `npm run typecheck`, `npm run build` all pass

## Project structure

```
prisma/schema.prisma        Users, AnonymousSessions, FriendRequests, Friendships,
                            Conversations, Messages, ModerationEvents, Subscriptions, Blocks, Reports
server.ts                   Next.js + Socket.IO on one HTTP server
src/lib/events.ts           Single source of truth for every socket event name
src/lib/types.ts            Shared profile/filter/message types + sanitizers
src/lib/riskEngine.ts       Silent anti-underage / word-flagging scoring
src/lib/matchmaking.ts      Filter compatibility, smart widen, Pro priority
src/lib/store.ts            MemoryStore (dev) + PrismaStore (Postgres), same interface
src/lib/db.ts, redis.ts     Prisma client / Redis with logged in-memory fallbacks
src/lib/turnConfig.ts       STUN/TURN ICE servers from env
src/lib/uploads.ts          Photo type/size validation per tier
src/lib/tokens.ts           Signed session tokens, password hashing
src/lib/auth.ts             API-route session resolution (cookie or Bearer)
src/server/socketServer.ts  Queue, rooms, chat, friends, call signaling, report/block
src/app/api/...             health, session, auth/optional-signup, uploads/presign,
                            uploads/local, friends, billing/checkout, billing/webhook, ice
src/app/page.tsx            Workspace state + socket wiring
src/components/...          Header, Sidebar, ChatStage, Modals, useWebRTC hook
tests/...                   Vitest unit + socket integration suites
```
