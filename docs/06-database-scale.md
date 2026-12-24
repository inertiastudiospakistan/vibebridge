# VibeBridge — Database Scale Design (Massive Traffic, Never Slow/Stuck)

Owner: Database Engineer. Requirement from CEO/user: DB planning must handle
massive traffic and data loads; slow/stuck is not optional. This document is
the production Postgres design for the rebuild. It audits
`prisma/schema.prisma` + `src/lib/store.ts` (PrismaStore) against
`docs/02-architecture.md` and `docs/05-qa-sre.md` and specifies exact schema,
index, pooling, replica, Redis, partitioning, sharding, backup, and migration
decisions. Companion docs: 02 (architecture), 03 (security), 05 (QA/SRE).

## 0. Verdict on v1 (why it would get slow/stuck)

The v1 schema is a correct MVP schema and a bad scale schema. Specific
defects, with evidence:

1. **Duplicate conversations are possible.** `Conversation` has only
   `@@index([actorAId, actorBId])` — no unique constraint on
   `(kind, actorAId, actorBId)`. `getOrCreateConversation`
   (`store.ts:376-382`) is check-then-create; two concurrent calls create two
   conversations and split history permanently.
2. **Message write = up to 4 serial queries.** `addMessage` (`store.ts:383-399`)
   calls `getActor` (User query, then AnonymousSession query — `store.ts:246-250`),
   then `message.create`, then `conversation.update` (bumps `updatedAt`).
   All awaited before either client sees the message. At 3,000 msg/s that is
   12,000 queries/s and 3,000 hot-row updates/s on `Conversation` for zero
   user value.
3. **`markRead` is an unbounded `updateMany`** (`store.ts:410-415`) — every
   read receipt rewrites every unread row. Read state must be a cursor, not
   per-message row updates (WhatsApp model: one row per reader).
4. **N+1 actor lookups everywhere.** `listFriends` (`store.ts:364-375`),
   `listFriendRequests`/`requestSummary` (`store.ts:304-350`),
   `createFriendRequest`, `logModeration`, `setTier`, `setRisk`,
   `updateProfile` all call `getActor` per row / before every write. Anon
   actors always pay 2 round-trips (miss on User, hit on Session).
5. **No idempotency.** No `clientMsgId`; a client retry after a socket drop
   duplicates the message. No Stripe event-id table; webhook replays
   re-apply. Friend-request check-then-create races (no unique pending pair).
6. **No partitioning, retention, or archival.** `Message` and
   `ModerationEvent` grow forever; ephemeral stranger chats persist forever
   (privacy + bloat). No index on `AnonymousSession.lastSeenAt` for cleanup.
7. **Polymorphic actorId with dead FK columns.** `Friendship.userAId/userBId`,
   `Block.blockerUserId/blockedUserId`, `AnonymousSession.userId` are never
   written; `actorId` columns have no FK integrity (ADR-5 in doc 02).
8. **No pooling/replica/migration story.** Default Prisma pool per instance,
   `db push` only, no committed migrations, no PgBouncer, no read replica,
   no PITR requirement stated.

Everything below fixes these in a sequence that never requires downtime.

## 1. Load targets (the math we design to)

Design tiers. "Concurrent" = connected sockets. Assumptions, stated so they
can be challenged: 60% of concurrent users are in an active 1:1 chat
(30% of concurrent count = active pairs); an active pair exchanges 1 message
per 10 s on average (bursty: p95 pair = 1 msg / 2 s); 5% of messages carry a
photo (photo bytes in S3, DB stores one row); friend-thread history reads =
0.2 reads/concurrent-user/minute; queue joins/skips = 0.5/concurrent-user/minute.

| Tier | Concurrent sockets | Active pairs | Messages/s (avg) | Messages/s (peak ×3) | DB writes/s* | History reads/s |
|---|---|---|---|---|---|---|
| Launch | 10,000 | 3,000 | 300 | 900 | ~1,200 | 33 |
| Growth | 100,000 | 30,000 | 3,000 | 9,000 | ~12,000 | 333 |
| Massive | 1,000,000 | 300,000 | 30,000 | 90,000 | ~120,000 | 3,333 |

\* Writes/s ≈ messages + read-cursor upserts (≤ messages, coalesced) +
moderation/risk (≤5% of messages) + queue/friend/report writes. With the
§7 write path (1 insert per message, coalesced read cursors), writes/s ≈
1.3× messages/s, not 4× as in v1.

Storage math: one `Message` row ≈ 200 B heap (ids, timestamps, short text)
+ ~120 B across indexes ≈ 320 B. At Growth peak sustained (3,000 msg/s avg)
that is 259M rows/day ≈ **83 GB/day** if everything is kept — which is why
retention (§4) is a scale feature, not housekeeping: ephemeral messages live
7 days, so steady-state ephemeral storage ≈ 7 × 83 GB × (ephemeral share,
~85%) ≈ 490 GB at Growth tier, on partitioned tables where dropping a week
is a metadata operation. Friend-thread messages are kept; they are the
minority of volume and the product's asset. At Massive tier a single
primary is no longer the plan — §10 sharding is.

Postgres reality check: a single well-tuned primary (NVMe, 16–32 vCPU,
partitioned append-mostly tables, ≤3 indexes on `Message`) sustains
20–50k simple inserts/s. Growth tier (9k msg/s peak) fits one primary with
headroom. Massive tier (90k peak) requires sharding (§10) — designed now,
built when Growth metrics say so, not before.

Latency budgets (DB portion): message insert p95 ≤ 15 ms; history page
(50 msgs, cursor) p95 ≤ 30 ms; actor lookup p95 ≤ 5 ms (cache) / 15 ms (DB);
friend list p95 ≤ 50 ms. End-to-end budgets are in doc 05 §3.1
(chat:send→partner p95 ≤ 250 ms) — the DB gets ≤10% of that.

## 2. Target schema changes (exact)

### 2.1 Unified `Actor` table (kills the double-query and dead columns)

```prisma
enum ActorKind { ANON USER }

model Actor {
  id          String    @id            // time-ordered id, see §2.5
  kind        ActorKind
  alias       String
  age         Int       @default(21)
  gender      Gender    @default(ANY)
  country     String    @default("")
  city        String    @default("")
  tier        Tier      @default(FREE)
  riskScore   Int       @default(0)
  blocked     Boolean   @default(false)
  tokenVersion Int      @default(0)    // revocation (doc 02 ADR-4)
  lastSeenAt  DateTime  @default(now())
  createdAt   DateTime  @default(now())
  updatedAt   DateTime  @updatedAt
  user        User?                   // 1:1, only when kind=USER
  @@index([lastSeenAt])                // anon cleanup sweep
  @@index([country, gender])           // matchmaking fallback queries/admin
}

model User {
  id               String  @id        // = Actor.id
  actor            Actor   @relation(fields: [id], references: [id], onDelete: Cascade)
  email            String  @unique     // citext in SQL, see §2.6
  passwordHash     String
  stripeCustomerId String? @unique
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
  subscription     Subscription?
}
```

`AnonymousSession` is deleted; a guest is an `Actor` with `kind=ANON` and no
`User` row. Guest→account upgrade = insert `User` row with the same id +
flip `kind` in one transaction. `getActor` becomes one PK lookup.
All `*UserId`/`*SessionId` parallel columns are dropped; every `actorId`
becomes a real FK to `Actor`.

### 2.2 Conversation: unique pair, denormalized list fields, no hot updates

```prisma
model Conversation {
  id            String           @id
  kind          ConversationKind
  actorAId      String           // invariant: actorAId < actorBId (app-enforced + CHECK)
  actorBId      String
  actorA        Actor @relation("ConvA", fields: [actorAId], references: [id])
  actorB        Actor @relation("ConvB", fields: [actorBId], references: [id])
  lastMessageAt DateTime?        // updated async/throttled, NOT per message (§7)
  lastMessagePreview String?     // truncated, for chat-list rendering
  createdAt     DateTime @default(now())
  @@unique([kind, actorAId, actorBId])
  @@index([actorAId, lastMessageAt(sort: Desc)])   // "my chats" list, side A
  @@index([actorBId, lastMessageAt(sort: Desc)])   // "my chats" list, side B
}
```

SQL-only additions (migration, not expressible in Prisma):
`CHECK (actor_a_id < actor_b_id)`.

`getOrCreateConversation` becomes one upsert:
`INSERT ... ON CONFLICT (kind, actor_a_id, actor_b_id) DO UPDATE SET id = conversation.id RETURNING id`
(Prisma `upsert` with the compound unique). Race eliminated by construction.

### 2.3 Message: partitioned, idempotent, cursor-friendly

```prisma
enum MessageType { TEXT IMAGE VOICE FILE LOCATION SYSTEM }

model Message {
  id             String      // time-ordered (§2.5); PK is (createdAt, id) in SQL
  conversationId String
  senderActorId  String
  clientMsgId    String      // client-generated UUID, idempotency (§8)
  type           MessageType @default(TEXT)
  text           String?
  imageUrl       String?     // server-issued object key, never client URL (doc 03)
  replyToId      String?
  editedAt       DateTime?
  deletedAt      DateTime?   // delete-for-everyone tombstone
  createdAt      DateTime    @default(now())
  @@index([conversationId, createdAt(sort: Desc), id(sort: Desc)]) // history pages
  @@index([senderActorId, createdAt(sort: Desc)])                  // moderation/user export
}
```

Partitioning (§4) means the physical PK is `(created_at, id)` and there is
**no FK from Message to Conversation/Actor** (FKs to/from partitioned tables
force partition-key inclusion and block detach/drop). Referential integrity
for messages is enforced by the write path (conversation resolved server-side
from room state, never client-supplied) + a nightly orphan check query.
This is the standard trade at message scale; it is deliberate, not an oversight.

`readAt` is removed from Message. Read state moves to:

```prisma
model ConversationRead {
  conversationId String
  actorId        String
  lastReadAt     DateTime
  lastReadMessageId String?
  updatedAt      DateTime @updatedAt
  @@id([conversationId, actorId])
}
```

One upsert per read-batch (coalesced client-side, §7) instead of rewriting
every unread message row. Unread count = `count(messages where conversation_id
= ? and created_at > last_read_at and sender != me)` served by the history
index, or maintained in Redis (§6) and reconciled.

### 2.4 Social graph, moderation, billing

```prisma
model FriendRequest {
  id String @id
  fromActorId String
  toActorId   String
  status FriendRequestStatus @default(PENDING)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  @@index([toActorId, status, createdAt(sort: Desc)])  // inbox
  @@index([fromActorId, status, createdAt(sort: Desc)])// outbox
}
// SQL partial unique (Prisma cannot express): one pending request per ordered pair
// CREATE UNIQUE INDEX friend_request_pending_uq ON "FriendRequest"(from_actor_id, to_actor_id)
//   WHERE status = 'PENDING';

model Friendship {
  actorAId String  // actorAId < actorBId, CHECK constraint
  actorBId String
  createdAt DateTime @default(now())
  @@id([actorAId, actorBId])
  @@index([actorBId, actorAId])  // reverse lookup; PK covers actorA side
}

model Block {
  blockerId String
  blockedId String
  createdAt DateTime @default(now())
  @@id([blockerId, blockedId])
  @@index([blockedId])           // "who blocked me" / matchmaking symmetry check
}

model Report {
  id String @id
  reporterId String
  reportedId String
  reason String @default("")
  status String @default("OPEN")  // OPEN | ACTIONED | DISMISSED
  createdAt DateTime @default(now())
  @@index([status, createdAt])            // moderation queue (oldest first)
  @@index([reportedId, createdAt(sort: Desc)]) // repeat-offender lookup
  @@unique([reporterId, reportedId, createdAt]) // see dedupe note below
}
// Report dedupe: app-level "one OPEN report per (reporter, reported)" via
// partial unique index WHERE status='OPEN' — stops brigading-by-spam (doc 03).

model ModerationEvent {
  id String
  actorId String
  kind String
  severity Int
  scoreDelta Int
  scoreAfter Int
  detail String @default("")
  createdAt DateTime @default(now())
  @@index([actorId, createdAt(sort: Desc)])
  @@index([severity, createdAt(sort: Desc)])  // severe-event review queue
} // partitioned monthly like Message (§4), PK (created_at, id)

model Subscription {
  id String @id
  userId String @unique
  stripeSubscriptionId String? @unique
  stripeCustomerId String? @unique
  status String @default("active")
  currentPeriodEnd DateTime?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}

model ProcessedWebhookEvent {   // Stripe idempotency (doc 02 §5)
  id String @id                 // Stripe event id
  type String
  processedAt DateTime @default(now())
  @@index([processedAt])        // prune > 90 days
}

model MessageDedupe {           // idempotency ledger, §8 (small, TTL-pruned)
  conversationId String
  clientMsgId String
  messageId String
  createdAt DateTime @default(now())
  @@id([conversationId, clientMsgId])
  @@index([createdAt])
}
```

Partial indexes (`WHERE status='PENDING'` etc.) cannot be declared in
`schema.prisma`. They live in SQL migrations; the migration must be reviewed
with `prisma migrate diff` so Prisma does not try to drop them, and index
names are pinned. This is a known Prisma limitation — accepted, documented,
tested in CI by applying migrations to a scratch DB.

### 2.5 IDs: time-ordered, not random

`cuid()` is roughly time-ordered; keep it or move to UUIDv7. Either gives
B-tree insert locality (append-mostly right edge) instead of random-UUID
page-split storms. Rule: **no random UUID PKs on high-insert tables.**
Actor/conversation/message ids are all time-ordered. This also makes
`(created_at, id)` a total order for cursor pagination (§9) even within the
same millisecond.

### 2.6 Column-level details

- `User.email`: `citext` extension + unique index (case-insensitive login
  without app-side lowercasing bugs). Fallback: unique index on `lower(email)`.
- Text columns that are only ever read whole (`Message.text` ≤ 2,000 chars
  enforced app-side): `varchar(2000)` / check constraint; avoids TOAST churn.
- `riskScore`/`blocked` stay on `Actor` (DB = truth), mirrored to Redis as
  read cache (§6) — v1 wrote Redis but never read it; that ends.
- Timestamps: `timestamptz` everywhere (Prisma `DateTime` already maps so).
- `fillfactor=90` on `Actor`, `Conversation` (frequent small updates);
  default 100 on append-only `Message` partitions.

## 3. Index strategy (rules, not just list)

1. Every query in `store.ts` must be index-served; CI runs
   `EXPLAIN` smoke checks on the top 10 queries against a seeded DB and
   fails on seq scans over `Message`/`Actor`.
2. `Message` gets **at most 3 indexes** (PK, history, sender). Each extra
   index taxes every insert at 30k/s. New message query patterns go through
   Redis/derived tables first, index second.
3. Composite order = equality columns first, then sort column
   (`conversation_id, created_at DESC, id DESC`).
4. Partial indexes for queue-like access (`WHERE status='OPEN'/'PENDING'`)
   keep hot indexes small.
5. All index creation on live tables: `CREATE INDEX CONCURRENTLY` in its own
   migration (cannot run inside Prisma's migration transaction — use a
   `--create-only` migration edited to run outside a transaction block, or
   apply via the deploy pipeline step documented in §12).
6. `pg_stat_statements` + `auto_explain` (slow > 500 ms) on from day one;
   weekly index review: drop indexes with `idx_scan = 0` (except uniques).

## 4. Partitioning, retention, archival

`Message` and `ModerationEvent`: **range partition by month on `created_at`**
at launch; **hash sub-partition by `conversation_id` (8 sub-partitions)**
added when sustained inserts exceed ~15k/s (Massive tier approach) to spread
index/WAL contention — time-only partitioning concentrates all writes in the
current partition, which is fine (append-mostly, cache-hot) until it isn't.

```sql
CREATE TABLE message (
  id text NOT NULL, conversation_id text NOT NULL, sender_actor_id text NOT NULL,
  client_msg_id text NOT NULL, type text NOT NULL DEFAULT 'TEXT',
  text varchar(2000), image_url text, reply_to_id text,
  edited_at timestamptz, deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (created_at, id)
) PARTITION BY RANGE (created_at);
-- monthly partitions created ahead by pg_partman or a scheduled job:
-- message_2027_01, message_2027_02, ... + a DEFAULT partition that must stay empty
-- (alert if rows land in DEFAULT — means partition creation job failed).
CREATE INDEX ON message (conversation_id, created_at DESC, id DESC);
CREATE INDEX ON message (sender_actor_id, created_at DESC);
```

Prisma does not model partitioned tables natively. Approach: Prisma schema
declares `Message` as a normal model for client generation; the partition
DDL lives in SQL migrations that replace the Prisma-created table. Queries
through Prisma Client work unchanged against the partitioned parent.
`prisma migrate` drift checks must whitelist these tables (documented in the
migration README). This is the one place raw SQL owns the schema — accepted
cost of partitioning with Prisma.

Retention (enforced by partition detach/drop + jobs, never mass `DELETE`):

| Data | Retention | Mechanism |
|---|---|---|
| Ephemeral (stranger) messages | 7 days | monthly partition + weekly job deletes ephemeral rows in oldest partition before detach; or separate ephemeral table partitioned weekly — preferred at Growth (see below) |
| Friend messages | Until user deletes | tombstone (`deleted_at`), hard-delete job after 30 days |
| Moderation events | 24 months | detach + export to S3 (Parquet) + drop |
| Reports | 24 months | status-based prune job |
| Anonymous actors | 30 days after `lastSeenAt`, if no friends/messages | batched delete (1k/batch) via `lastSeenAt` index |
| Photos (ephemeral) | 7 days | S3 lifecycle rule (doc 02) |
| Webhook/dedupe ledgers | 90 days / 7 days | prune jobs on `processedAt`/`createdAt` index |
| Legal hold | Indefinite, flagged rows exempt from all above | `legal_hold` boolean checked by every prune job |

Refinement at Growth tier: split `Message` into `message_ephemeral`
(weekly partitions, drop whole partition at 7 days — zero delete cost) and
`message_friend` (monthly partitions, kept). The write path already knows
the conversation kind. This makes the 83 GB/day firehose cost ~nothing to
expire and keeps the friend table small and cache-resident.

Archival: detached partitions → `pg_dump`/COPY to S3 as Parquet via a
scheduled job → drop. Restore path documented and drilled (§11).

## 5. Connection pooling (PgBouncer + Prisma sizing)

The failure mode: N app instances × Prisma default pool (num_cpus×2+1)
exhausts Postgres `max_connections` and every query queues behind connection
waits — the classic "DB is stuck" that is actually pool starvation.

Topology: App instances → **PgBouncer (transaction pooling)** → Postgres.
Migrations and advisory locks use a direct connection (`DIRECT_URL`).

```ini
; pgbouncer.ini (production)
pool_mode = transaction
max_client_conn = 5000
default_pool_size = 40          ; server connections per (user, db) pair
reserve_pool_size = 10
server_idle_timeout = 600
server_lifetime = 3600
ignore_startup_parameters = extra_float_digits, options
```

Prisma side: `DATABASE_URL=postgresql://...pgbouncer:6432/vibebridge?pgbouncer=true&connection_limit=10&pool_timeout=10`
and `DIRECT_URL=postgresql://...postgres:5432/vibebridge` with
`directUrl = env("DIRECT_URL")` in the datasource block.

Sizing math: Postgres server connections ≈ 2× vCPU for OLTP (16 vCPU → ~32–50
active). `default_pool_size=40` + reserve 10. Each app instance gets
`connection_limit=10` client-side; 50 instances = 500 client connections into
PgBouncer, multiplexed onto 40 server connections. Transaction pooling
forbids session state: no `LISTEN/NOTIFY`, no session advisory locks, no
prepared-statement reliance (`pgbouncer=true` makes Prisma safe). If a
feature needs session features, it gets its own small direct pool — named
and budgeted, never the default.

Rules: `pool_timeout` set (fail fast, never hang); statement timeout
(`statement_timeout=5s` app role, `30s` migration role); idle-in-transaction
timeout 10 s. Slow/stuck is prevented by timeouts + load shedding, not hope.

## 6. Redis roles (separate concerns, separate failure domains)

One Redis is a single point of contention for five different jobs. Split by
role (separate instances/clusters at Growth; separate DBs/keyspaces with
documented eviction at Launch):

| Role | Data | Eviction | Persistence | If down |
|---|---|---|---|---|
| Socket.IO adapter pub/sub | room broadcasts | n/a (pub/sub) | none | cross-instance emits stop → readiness fail |
| Match queue | sorted sets per bucket (gender×country), member=actorId, score=join time/tier | noeviction | AOF | matching pauses; chat continues |
| Presence | hash actorId→{instance, lastBeat}, TTL 30 s heartbeat | volatile-ttl | none (rebuilds) | presence shows stale ≤30 s |
| Rate limits | token buckets per actor/IP (Lua) | volatile-ttl | none | fail closed on auth/upload, open on typing |
| Cache | actor profile/tier/risk (TTL 60 s), friend lists (TTL 30 s), unread counts | allkeys-lru | none | DB absorbs, latency rises |
| Locks/dedupe | clientMsgId SET NX (24 h), matcher leader lock | noeviction | AOF | dedupe falls to DB ledger (§8) |

Rules: Redis is never the system of record for money, identity, or messages.
Risk score: DB truth, Redis read-cache with write-through on change.
Queue/presence loss must be recoverable by clients re-joining (doc 02 §7).
`maxmemory` set on every instance; alerts at 80%.

## 7. Write path optimization (the hot path, redesigned)

`chat:send` today: 4 serial DB queries before relay. Target: **1 insert**,
relay not blocked on anything else.

```
chat:send → validate (zod, in-memory) → risk assess (in-memory)
  → INSERT INTO message (...) VALUES (...) RETURNING id, created_at   [1 query]
  → emit to room (sender ack + partner)                               [no DB]
  → async, off-path: conversation lastMessageAt/preview (throttled ≤1/5s/conv,
    via Redis dirty-set flushed by worker), risk write + ModerationEvent
    (only on flags), unread counter increment (Redis)
```

- Sender kind/profile come from socket state (already authenticated), never
  re-fetched. `addMessage` takes `senderActorId` only.
- Ephemeral vs friend: both insert synchronously at Launch/Growth (durability
  for moderation). Write-behind queue for ephemeral only if insert p95
  breaches budget at Massive tier — decision recorded then, with data.
- Read receipts: client coalesces (send `chat:read` at most 1/s, carrying
  last message id); server does one `ConversationRead` upsert. Partner sees
  ticks from the cursor, WhatsApp-style.
- Typing/presence/call signaling: **never touch Postgres.** Redis/socket only.
- Friend respond / guest upgrade / tier change: single `$transaction`,
  2–3 writes, off hot path.
- Batching: moderation events and analytics via in-process buffer flushed
  every 1 s with `createMany` (skipDuplicates) — never one insert per event
  on the chat path.
- Backpressure: per-socket token bucket (doc 03/05); if DB insert p95 >
  100 ms sustained, shed new queue joins (503 + retry-after) before chat
  latency degrades. Protect the hot path first.

## 8. Idempotency (retries must be safe everywhere)

- **Messages:** client generates `clientMsgId` (UUID) per send attempt;
  retries reuse it. Fast path: Redis `SET dedupe:{conv}:{clientMsgId} NX EX 86400`.
  Durable path: `MessageDedupe` PK insert in the same transaction as the
  message insert (or `ON CONFLICT DO NOTHING` + fetch existing). Duplicate
  delivery returns the original message, not an error.
  (A unique index on the partitioned `Message` table itself cannot enforce
  this — partition uniques must include `created_at` — hence the ledger.)
- **Friend requests:** partial unique pending pair (§2.4); create = upsert,
  returns existing pending request.
- **Conversations:** compound unique + upsert (§2.2).
- **Stripe webhooks:** `ProcessedWebhookEvent` insert-first; if PK conflict,
  ack 200 and skip. Checkout creation uses Stripe idempotency key =
  `actorId + priceId + day`.
- **Blocks/friendships:** composite PKs; `createMany(skipDuplicates)` semantics.
- **Uploads:** presign binds object key to actor + conversation; `chat:send`
  accepts only server-issued keys (doc 03), so replaying a send cannot
  attach someone else's photo.

## 9. Read path: cursor pagination, replicas, caching

**Cursor (keyset) pagination everywhere; OFFSET is banned** on Message,
ModerationEvent, Report, FriendRequest:

```sql
-- history page: newest 50, then page backwards
SELECT * FROM message
WHERE conversation_id = $1
  AND (created_at, id) < ($2, $3)          -- cursor = last row of prev page
ORDER BY created_at DESC, id DESC
LIMIT 50;
```

Served entirely by `(conversation_id, created_at DESC, id DESC)`. Stable
under concurrent inserts (new messages never shift old pages). API returns
`nextCursor` (opaque base64 of `(created_at, id)`).

**Read replicas** (1 at Growth, 2+ at Massive; async streaming):

| Query | Where | Why |
|---|---|---|
| Message insert, read cursor, auth, billing, friend respond | Primary | writes / read-your-writes |
| Friend history pages (older than 5 min), chat list | Replica | bulk reads, lag-tolerant |
| Friend list, profile/alias lookups | Replica or Redis cache | lag-tolerant, cache-first |
| Moderation queue, analytics, exports, admin search | Replica (dedicated at Massive) | heavy scans never touch primary |
| Matchmaking eligibility (blocks, risk) | Redis cache, DB fallback primary | latency-critical, must not read stale block state |

Replica lag is monitored (`pg_stat_replication`, alert > 5 s); replica reads
carry a "max staleness" contract per query above. Read-your-writes cases
(just-sent message history refresh) pin to primary for 5 s via session flag.

**Caching:** actor profile/tier/risk in Redis (60 s TTL, invalidate on
write); friend lists 30 s; conversation metadata 60 s. Cache stampede
protection: single-flight lock per key on miss. Negative caching for
unknown actor ids (30 s) against enumeration scans.

**N+1 elimination:** `listFriends` = 1 query (friendships) + 1 `findMany`
actors by id set (or one JOIN); `listFriendRequests` = 1 query + 1 batched
actor fetch; `requestSummary` never queries. Contract test asserts query
counts per store method (doc 05 §2.2).

## 10. Hot partitions, celebrity problem, sharding path

Hot spots in this product, named:

1. **Current-month message partition** — all writes land there. Mitigation:
   append-mostly + time-ordered ids = right-edge inserts; hash sub-partition
   by `conversation_id` at >15k inserts/s (§4). Index bloat controlled by
   ≤3 indexes + autovacuum tuning (§13).
2. **Celebrity actor** — a popular user with 100k friends: presence fan-out,
   friend-list reads, block-list checks. Mitigations: presence via Redis
   pub/sub channels (subscribers pull, no per-friend emit loop), friend list
   cached + cursor-paginated, block check = Redis set membership with DB
   fallback, matchmaking reads block set from Redis.
3. **Hot conversation row** — eliminated by removing per-message
   `conversation.update` (§7); `lastMessageAt` flushed throttled by worker.
4. **Queue bucket skew** — one country/gender bucket dominates matching.
   Matcher partitions by bucket with work-stealing widen merges (doc 02 §4);
   DB is not in the matching loop at all (Redis only).
5. **Risk-score row contention** — one actor flagged repeatedly: score
   updates are async, coalesced per actor (≤1 write/5 s), Redis holds the
   live value.

**Sharding (Massive tier, >1M concurrent / >30k msg/s sustained):**

- Shard key: **`conversation_id`** for messages/conversations/reads
  (all chat queries are conversation-scoped); **`actor_id`** for
  actor/friendship/block/request (all social queries are actor-scoped).
  These two keys conflict — a conversation's two actors may live on
  different actor shards. Resolution: keep actor/social data on a
  replicated "directory" cluster (it is small: 1M actors ≈ 1–2 GB, fits
  one primary + replicas for a long time) and shard only the message
  firehose by `conversation_id` hash across N Postgres nodes (Citus or
  app-level routing with a `conversation_shard` directory table cached in
  Redis). Friend conversation creation writes directory + target shard;
  no cross-shard transactions on the chat path.
- Consistent hashing with virtual nodes; shard count power of two;
  resharding = add nodes, move partition ranges (hash partitions detach/
  attach), dual-write during move, verify row counts + checksums.
- Cross-shard queries (admin search, analytics) run on replicas/warehouse
  (logical replication → columnar store), never scatter-gather on primaries.
- Trigger to start: primary CPU >70% sustained at peak, or insert p95
  breach, or WAL > 200 GB/day — measured, not guessed.

## 11. Backup, PITR, disaster recovery

- Managed Postgres with **continuous WAL archiving + PITR**, RPO ≤ 1 min,
  RTO ≤ 1 h (Launch) / ≤ 15 min (Growth, hot standby with auto-failover).
- Daily base backups retained 35 days; monthly retained 12 months;
  backups encrypted, cross-region copy.
- **Restore drills quarterly** into a scratch environment; a backup that
  has never been restored is a hope, not a backup. Drill verifies row
  counts, partition integrity, and app boot against restored DB.
- Redis: AOF (`appendfsync everysec`) on queue/locks instances; cache/
  presence instances disposable by design.
- S3: versioning on photo bucket; lifecycle rules per §4; cross-region
  replication for friend photos at Growth.
- Failover runbook: primary loss → promote standby → PgBouncer repoints →
  app readiness gates traffic → verify match/chat/write path → post-incident
  review. Practiced in staging before launch.

## 12. Migration plan from v1 (expand → migrate → contract, zero downtime)

Phase A — integrity first (no schema shape change):
1. Dedupe existing conversations (merge messages into oldest per
   `(kind, actorAId, actorBId)`), then add `@@unique` + CHECK constraints.
2. Add partial unique pending friend-request index (dedupe pendings first).
3. Add missing indexes CONCURRENTLY: `AnonymousSession(lastSeenAt)`,
   `User(stripeCustomerId)`, `Message(senderActorId, createdAt)`,
   `FriendRequest(fromActorId, status)`, `Block(blockedId)`,
   `Report(status, createdAt)`.
4. Commit baseline migration; ban `db push` outside local dev.

Phase B — Actor unification:
5. Create `Actor`; backfill from `User` + `AnonymousSession` in batches
   (5k rows, throttled); dual-write in store layer behind flag; verify
   counts/checksums; switch reads; drop parallel FK columns + `AnonymousSession`.

Phase C — hot-path redesign:
6. Add `Message.clientMsgId/type/replyToId/editedAt/deletedAt` (nullable,
   backfill defaults), `MessageDedupe`, `ConversationRead`,
   `ProcessedWebhookEvent`; ship idempotent write path + read cursors;
   stop per-message `conversation.update`; remove `Message.readAt` after
   client rollout.
7. PgBouncer in front; `connection_limit`/`pool_timeout` set; `DIRECT_URL`
   for migrations. Load-test pool behavior (doc 05).

Phase D — partitioning + retention:
8. Create partitioned `message_new`; dual-write or logical-replication
   copy; cut over in a maintenance-light swap (rename), old table retained
   7 days as rollback. Same for `ModerationEvent`.
9. Retention jobs + partition-creation job + DEFAULT-partition alert;
   ephemeral/friend split when volume warrants (§4).

Phase E — scale-out (metrics-triggered):
10. Read replica + query routing table (§9); Redis role split (§6);
    hash sub-partitioning; message sharding (§10) only on trigger metrics.

Every phase: backward-compatible with previous app version (rollback =
redeploy old image, doc 05 §7), tested on staging snapshot, `EXPLAIN`
checks on top queries, load smoke at tier target before prod.

## 13. Postgres tuning baseline

```
shared_buffers = 25% RAM          effective_cache_size = 75% RAM
work_mem = 32MB                   maintenance_work_mem = 1GB
wal_compression = on              checkpoint_timeout = 15min
max_wal_size = 16GB               random_page_cost = 1.1 (NVMe)
autovacuum_vacuum_scale_factor = 0.05   (message partitions: 0.02)
autovacuum_analyze_scale_factor = 0.02
statement_timeout = 5s (app role) idle_in_transaction_session_timeout = 10s
log_min_duration_statement = 500ms  pg_stat_statements enabled
```

Per-table: `fillfactor=90` on Actor/Conversation; aggressive autovacuum on
`MessageDedupe`/`ConversationRead` (high churn). Monitor: cache hit ratio
(>99% target), dead tuples, replication lag, WAL rate, pool wait queue,
top queries by total time weekly.

## 14. Acceptance gates (DB is "done" when these pass)

- Load test at Growth tier shape (100k sockets simulated at store/socket
  layer, 3k msg/s sustained 1 h): insert p95 ≤ 15 ms, zero pool timeouts,
  no seq scans on Message/Actor in `pg_stat_statements` top 20.
- Kill primary in staging: failover ≤ RTO, no message loss beyond RPO,
  clients reconnect and re-queue.
- Restore drill from PITR to a timestamp; verify counts.
- Duplicate-send test: same `clientMsgId` ×100 concurrent → 1 message row.
- Concurrent `getOrCreateConversation` ×100 → 1 conversation row.
- Partition job failure drill: DEFAULT partition alert fires.
- Rollback drill: previous app image runs against new schema.
