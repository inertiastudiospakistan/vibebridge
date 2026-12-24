# 07 — WhatsApp-Grade Chat: Feature Matrix & API Design

Chat Systems Engineer → CEO. Scope: "proper chat, WhatsApp quality, all options as in
WhatsApp chat, actual APIs, tested." This document is the implementable spec. It is
grounded in the v1 code as read: `src/lib/events.ts`, `src/lib/types.ts`,
`src/server/socketServer.ts`, `src/components/ChatStage.tsx`, `prisma/schema.prisma`,
`src/lib/store.ts`.

---

## 1. Current state (v1 audit)

| Capability | v1 status | Evidence |
|---|---|---|
| Text send | ✅ | `chat:send {roomId,text}` → `chat:message` |
| Photo send | ✅ | presign upload → `chat:send {imageUrl}`; stranger photos blur-until-tap |
| Typing indicator | ✅ | `chat:typing` / `chat:typing-relay` (boolean only) |
| Read receipts | ◐ | `chat:read` marks whole conversation; UI shows status **word**, not ticks; no delivered-vs-read distinction per message, no timestamps in info |
| Online dot | ◐ | `presence:update {actorId,online}` to friends only; no last-seen |
| Video call | ✅ | `call:invite/accept/decline/end` + WebRTC relay; no audio-only (voice) mode, no busy/timeout |
| History | ◐ | friend thread loads last 100, no pagination, no search |
| Reply, reactions, edit, delete, forward, star, pin | ❌ | no events, no fields |
| Voice notes, documents, location, emoji/stickers, polls | ❌ | composer is text + photo only |
| Mute, clear, export, disappearing | ❌ | no conversation settings at all |
| Date separators, unread divider, message info, multi-select, link preview | ❌ | flat message list, auto-scroll to bottom always |

Structural facts that shape the design:

- `ChatMessage` (types.ts) is `{id, roomId, conversationId, senderActorId, text, imageUrl, createdAt, status}` — no type discriminator, no reply/edit/delete/reaction fields.
- `Message` (Prisma) mirrors that: `text?`, `imageUrl?`, `readAt?`, index `(conversationId, createdAt)`. No `@@unique` on `Conversation(kind, actorAId, actorBId)` (architect finding — fix first, duplicate conversations split every feature below).
- Rooms are in-process (`rooms` Map); a room exists only while both sockets are connected (friend thread: only the opener is guaranteed in-room). **Every new feature must work when the partner is offline** — persist first, emit to actor's sockets if present, deliver on next `friend:open`/history load. This is the single biggest difference from v1's emit-and-hope.
- Risk engine runs on `chat:send` text only. Every new text-bearing path (edit, caption, forward, poll question/options, document filename) **must** run the same assessment, or it becomes a bypass.
- `chat:send` accepts any http(s) `imageUrl` (security finding). All media features below therefore use **server-issued attachment IDs**, never client URLs.

## 2. Design principles (non-negotiable)

1. **Stranger vs friend gating.** WhatsApp assumes known contacts; VibeBridge starts with strangers. Features split:
   - *Both:* reply, reactions, edit, delete, star, pin, search-in-chat, emoji, voice notes, documents, ticks, date separators, unread divider, message info, multi-select, link preview, voice+video call, mute, clear.
   - *Friend-only:* location share, forward targets, last-seen, disappearing messages, export, polls (poll in a 1:1 stranger chat is spam surface; allow in friend threads). Stranger UI hides these; server rejects them (`chat:error` generic) — UI hiding alone is not a control.
2. **Persist → ack → relay.** Server writes the row, acks the sender with the canonical message, relays to partner sockets. Client renders optimistically with `clientMsgId` and reconciles on ack. No feature may exist only in socket memory.
3. **Idempotency.** Every mutating client event carries `clientMsgId` (send) or targets an existing `messageId` (edit/delete/react). Retries and double-taps must not duplicate. DB: `@@unique([senderActorId, clientMsgId])`.
4. **Tombstones, not hard deletes.** Delete-for-everyone sets `deletedAt` + clears content; the row remains so replies/reactions/history stay coherent. Delete-for-me is a per-actor hide row.
5. **Risk parity.** Edit/forward/caption/poll text go through `assessMessage` + behaviour scoring exactly like send; severe = same silent termination. Media escalations (voice/document/location) respect `restrictEscalations` like photos do today.
6. **Server-issued media only.** Upload returns `attachmentId`; `chat:send` references it; server resolves URL, type, size, duration. Kills tracking-pixel/hotlink abuse and gives scanning a choke point.
7. **Cursor pagination everywhere.** History/search/starred use `(createdAt, id)` cursors, never OFFSET. Message ordering uses a per-conversation `seq` (monotonic) so ticks/unread/dividers are exact even with clock skew.
8. **Privacy defaults.** Last-seen shown to friends only, with a hide setting; read receipts respect a privacy toggle (off = no blue ticks either way, WhatsApp semantics); location is one-shot, never live-tracking in v2.

## 3. Canonical message model v2 (exact fields)

`ChatMessage` in `src/lib/types.ts` becomes:

```ts
export type MessageType =
  | "text" | "image" | "voice" | "document" | "location"
  | "sticker" | "poll" | "system";

export interface Attachment {
  id: string;
  kind: "image" | "voice" | "document";
  url: string;                 // server-resolved, signed in prod
  mimeType: string;
  sizeBytes: number;
  fileName: string | null;     // documents
  durationMs: number | null;   // voice
  waveform: number[] | null;   // voice, 0..1 peaks, ≤64 values
  width: number | null; height: number | null; // image
}

export interface ReplyPreview {
  messageId: string;
  senderActorId: string;
  type: MessageType;
  snippet: string;             // ≤120 chars, server-generated; "Photo"/"Voice message" for media
  deleted: boolean;
}

export interface ReactionSummary {
  emoji: string;
  count: number;
  actorIds: string[];          // 1:1 chat → max 2
  mine: boolean;
}

export interface ChatMessage {
  id: string;
  clientMsgId: string | null;  // sender-generated idempotency key
  roomId: string;
  conversationId: string;
  seq: number;                 // per-conversation monotonic sequence
  senderActorId: string;
  type: MessageType;
  text: string | null;         // body or caption
  attachment: Attachment | null;
  location: { lat: number; lng: number; label: string | null } | null;
  stickerId: string | null;
  poll: PollState | null;
  replyTo: ReplyPreview | null;
  forwarded: boolean;
  editedAt: string | null;
  deletedAt: string | null;    // tombstone: text/attachment nulled server-side
  expiresAt: string | null;    // disappearing messages
  reactions: ReactionSummary[];
  starredByMe: boolean;
  pinned: boolean;
  linkPreview: { url: string; title: string | null; description: string | null; imageUrl: string | null } | null;
  createdAt: string;
  deliveredAt: string | null;
  readAt: string | null;
  status: "sending" | "sent" | "delivered" | "read" | "failed";
}
```

`imageUrl` is removed in favour of `attachment` (keep a deprecated alias for one release if the client and server cannot deploy atomically — they can, same repo, so remove it).

## 4. Event catalogue (additions to `src/lib/events.ts`)

Existing names unchanged. New client→server:

```ts
chatEdit: "chat:edit",                 // {roomId, messageId, text}
chatDelete: "chat:delete",             // {roomId, messageIds: string[], scope: "everyone"|"me"}
chatReact: "chat:react",               // {roomId, messageId, emoji: string|null}  null = remove
chatStar: "chat:star",                 // {roomId, messageId, starred: boolean}
chatPin: "chat:pin",                   // {roomId, messageId, pinned: boolean}
chatForward: "chat:forward",           // {messageIds: string[], targetActorIds: string[]}
chatDelivered: "chat:delivered",       // {roomId, upToSeq}
chatRecording: "chat:recording",       // {roomId, recording: boolean}  (voice-note indicator)
chatHistory: "chat:history",           // {roomId, beforeSeq?, limit?} + ack callback
conversationMute: "conversation:mute", // {conversationId, mutedUntil: string|null}
conversationClear: "conversation:clear", // {conversationId}
conversationDisappearing: "conversation:disappearing", // {roomId, ttlSeconds: 0|86400|604800|7776000}
pollCreate: "chat:poll-create",        // via chat:send type:"poll" instead — see §6.14
pollVote: "poll:vote",                 // {roomId, messageId, optionIds: string[]}
```

`chat:send` payload extends to:
`{roomId, clientMsgId, type, text?, attachmentId?, replyToMessageId?, location?, stickerId?, poll?{question, options[], multiSelect}}`
and takes a Socket.IO **ack callback**: `ack({ok:true, message} | {ok:false, error})`.
`chat:read` payload extends to `{roomId, upToSeq}`.
`call:invite` payload extends to `{roomId, mediaType: "video"|"audio"}`.

New server→client:

```ts
chatAck: "chat:ack",                   // also via ack callback; event form for multi-tab sync {clientMsgId, message}
chatEdited: "chat:edited",             // {roomId, messageId, text, editedAt}
chatDeleted: "chat:deleted",           // {roomId, messageIds, scope, byActorId}
chatReaction: "chat:reaction",         // {roomId, messageId, reactions: ReactionSummary[]}
chatPinned: "chat:pinned",             // {roomId, pinnedMessageIds: string[]}
chatDeliveredRelay: "chat:delivered-relay", // {roomId, upToSeq, deliveredAt}
chatRecordingRelay: "chat:recording-relay", // {roomId, recording}
conversationUpdated: "conversation:updated", // {conversationId, mutedUntil?, disappearingTtlSeconds?, clearedAt?}
pollUpdated: "poll:updated",           // {roomId, messageId, poll: PollState}
presence: "presence:update",           // extended {actorId, online, lastSeenAt: string|null}
```

REST additions (actual APIs, all auth'd, rate-limited):

```
POST /api/uploads/presign        extend: kind image|voice|document → {attachmentId, uploadUrl}
POST /api/uploads/complete       {attachmentId, durationMs?, waveform?} → attachment record (scan hook)
GET  /api/conversations/:id/messages?beforeSeq=&limit=50     cursor history
GET  /api/conversations/:id/search?q=&cursor=                in-chat search
GET  /api/conversations/:id/export?format=txt                friend-only, streamed
GET  /api/starred?cursor=                                    starred across chats
GET  /api/link-preview?url=                                  server unfurl, SSRF-guarded, cached
PATCH /api/privacy                                           {showLastSeen, readReceipts}
```

## 5. Data model changes (Prisma)

```prisma
enum MessageType { TEXT IMAGE VOICE DOCUMENT LOCATION STICKER POLL SYSTEM }

model Message {
  // existing fields kept; add:
  clientMsgId   String?
  seq           Int
  type          MessageType @default(TEXT)
  attachmentId  String?  @unique
  attachment    Attachment? @relation(...)
  replyToId     String?
  replyTo       Message? @relation("Reply", fields:[replyToId], references:[id], onDelete:SetNull)
  replies       Message[] @relation("Reply")
  forwarded     Boolean @default(false)
  editedAt      DateTime?
  deletedAt     DateTime?
  expiresAt     DateTime?
  deliveredAt   DateTime?
  locationLat   Float?  locationLng Float?  locationLabel String?
  stickerId     String?
  poll          Poll?
  reactions     MessageReaction[]
  stars         MessageStar[]
  hides         MessageHide[]
  @@unique([senderActorId, clientMsgId])
  @@unique([conversationId, seq])
  @@index([conversationId, seq])
  @@index([expiresAt])               // disappearing sweeper
}

model Attachment {
  id String @id @default(cuid())
  ownerActorId String
  kind String            // image|voice|document
  storageKey String      // never a client URL
  mimeType String
  sizeBytes Int
  fileName String?
  durationMs Int?
  waveform Json?
  width Int?  height Int?
  scanStatus String @default("pending") // pending|ok|quarantined
  createdAt DateTime @default(now())
  message Message?
}

model MessageReaction {
  messageId String; actorId String; emoji String; createdAt DateTime @default(now())
  @@id([messageId, actorId])         // one reaction per actor per message, WhatsApp-style
}
model MessageStar  { messageId String; actorId String; createdAt DateTime @default(now()); @@id([messageId, actorId]) @@index([actorId, createdAt]) }
model MessageHide  { messageId String; actorId String; @@id([messageId, actorId]) }  // delete-for-me + clear-chat watermark alternative
model ConversationPin { conversationId String; messageId String; pinnedByActorId String; createdAt DateTime @default(now()); @@id([conversationId, messageId]) }
model ConversationSetting {
  conversationId String; actorId String
  mutedUntil DateTime?
  clearedBeforeSeq Int @default(0)
  lastReadSeq Int @default(0)
  @@id([conversationId, actorId])
}
model Poll {
  id String @id @default(cuid()); messageId String @unique
  question String; multiSelect Boolean @default(false)
  options PollOption[]; votes PollVote[]
}
model PollOption { id String @id @default(cuid()); pollId String; text String; position Int }
model PollVote   { pollId String; optionId String; actorId String; @@id([pollId, optionId, actorId]) }
```

`Conversation` adds: `disappearingTtlSeconds Int @default(0)`, `nextSeq Int @default(1)`
(seq allocated transactionally), and the missing `@@unique([kind, actorAId, actorBId])`.
`User`/`AnonymousSession` add `lastSeenAt` (session already has it; user does not),
`showLastSeen Boolean @default(true)`, `readReceipts Boolean @default(true)`.
Search: `pg_trgm` GIN index on `Message.text` via migration SQL (Prisma can't express it);
MemoryStore falls back to substring scan. Link previews cached in Redis/KV by URL hash, 24h.

Store interface (`src/lib/store.ts`) grows matching methods in **both** MemoryStore and
PrismaStore: `addMessage` (extended input), `editMessage`, `deleteMessages`,
`setReaction`, `setStar`, `setPin`, `listMessagesBefore`, `searchMessages`,
`getConversationSetting/upsertConversationSetting`, `createAttachment/getAttachment`,
`createPoll/votePoll`, `sweepExpiredMessages`. A shared contract test suite must run
against both stores (QA finding) — every feature below is tested through the socket
integration suite the same way v1's flows are.

## 6. Feature matrix

Priority: **MUST** = this rebuild, **SHOULD** = next, **COULD** = later.

| # | Feature | Event / API | Data | UI behavior | Pri |
|---|---|---|---|---|---|
| 1 | Reply/quote | `chat:send {replyToMessageId}` | `replyToId`, server-built `ReplyPreview` | swipe/hover-reply, quoted block in bubble, tap quote scrolls to original + flash | MUST |
| 2 | Reactions | `chat:react` → `chat:reaction` | `MessageReaction` (1/actor) | long-press/hover emoji bar (❤️😂😮😢🙏👍 + picker), pill under bubble, tap own to remove | MUST |
| 3 | Edit | `chat:edit` → `chat:edited` | `editedAt`; 15-min window, own text only | composer prefilled, "edited" label; risk re-assessed | MUST |
| 4 | Delete for everyone | `chat:delete {scope:"everyone"}` → `chat:deleted` | tombstone `deletedAt`, content nulled; own msgs, 48h window (WhatsApp ≈60h; pick 48) | "This message was deleted" italic tombstone both sides | MUST |
| 5 | Delete for me | `chat:delete {scope:"me"}` | `MessageHide` rows | vanishes locally + on reload; partner unaffected | MUST |
| 6 | Forward | `chat:forward {messageIds,targetActorIds}` | new message, `forwarded=true`, attachment re-referenced | friend picker sheet, "Forwarded" label; friend targets only; risk re-assessed | MUST |
| 7 | Star | `chat:star` | `MessageStar`; `GET /api/starred` | star in message menu + starred view | MUST |
| 8 | Pin | `chat:pin` → `chat:pinned` | `ConversationPin`, max 3/conversation | pinned banner under thread bar, tap jumps to message | MUST |
| 9 | Search in chat | `GET …/search?q=` | trgm index / substring | search bar, highlight, prev/next jump | MUST |
| 10 | Voice notes | presign kind=voice + `chat:send {type:"voice",attachmentId}`; `chat:recording` | `Attachment{durationMs,waveform}` | hold-to-record / tap-lock, waveform player, speed toggle 1×/1.5×/2×, played = blue mic | MUST |
| 11 | Documents | presign kind=document + `chat:send {type:"document"}` | `Attachment{fileName,sizeBytes}`; allowlist pdf/doc/xls/ppt/txt/zip, magic-byte check | attach menu, file card with icon/size, download | MUST |
| 12 | Location | `chat:send {type:"location",location}` | lat/lng/label on message | attach → map-pin card, opens maps link; **friend-only**, one-shot | MUST |
| 13 | Emoji picker | client only | — | composer emoji button, recent row | MUST |
| 14 | Stickers | `chat:send {type:"sticker",stickerId}` | static pack manifest in repo | sticker tab in emoji panel, large render, no bubble bg | SHOULD |
| 15 | Polls | `chat:send {type:"poll",poll}` + `poll:vote` → `poll:updated` | `Poll/Option/Vote` | create sheet (2–12 options), vote bars + %; **friend-only** | SHOULD |
| 16 | Mute | `conversation:mute` | `ConversationSetting.mutedUntil` | thread menu: 8h/1w/always; no sound/badge while muted | MUST |
| 17 | Clear chat | `conversation:clear` | `clearedBeforeSeq` watermark | confirm sheet; history hidden for me only, thread stays | MUST |
| 18 | Export chat | `GET …/export` | streamed txt from messages | thread menu download; **friend-only** | MUST |
| 19 | Disappearing | `conversation:disappearing {ttlSeconds}` | `Conversation.disappearingTtlSeconds`, `Message.expiresAt`, sweeper job | timer picker (off/24h/7d/90d), system message on change; **friend-only** | SHOULD |
| 20 | Last seen / online | `presence:update {online,lastSeenAt}` | `lastSeenAt` updated on disconnect; privacy flags | "online" / "last seen today at 14:32" / "typing…" / "recording…" in thread bar; friends only | MUST |
| 21 | Ticks | `chat:delivered {upToSeq}`, `chat:read {upToSeq}` | `deliveredAt`, `readAt`, `lastReadSeq` | ✓ sent, ✓✓ delivered, blue ✓✓ read; clock while sending, ! failed + retry | MUST |
| 22 | Date separators | client, from `createdAt` | — | Today/Yesterday/weekday/date pill between days | MUST |
| 23 | Unread divider | client, from `lastReadSeq` at open | `ConversationSetting.lastReadSeq` | "N unread messages" divider, scroll lands there, ↓ jump-to-bottom FAB with count | MUST |
| 24 | Message info | client + fields | `deliveredAt/readAt/editedAt` | long-press → Info sheet: sent/delivered/read times | MUST |
| 25 | Multi-select | client + bulk `chat:delete/star/forward` | — | long-press enters select mode, bulk bar (delete/star/forward/copy) | MUST |
| 26 | Link preview | `GET /api/link-preview?url=` | KV cache 24h | preview card above link text; SSRF-guarded server unfurl | SHOULD |
| 27 | Voice + video call | `call:invite {mediaType}` | — | separate voice/video buttons; audio-only stage (avatar + timer); busy + 45s ring timeout + ICE restart | MUST |
| 28 | History pagination | `chat:history`/REST cursor | `seq` cursor | scroll-up loads older 50, position preserved | MUST |
| 29 | Copy / select text | client | — | message menu Copy | MUST |
| 30 | Chat wallpaper / theme | client pref | localStorage | SHOULD→COULD; unique palette is a CEO priority, ship 3–4 curated chat backgrounds | COULD |

### Notes on the hard ones

- **Ticks done properly (§21).** v1 marks status `delivered` at emit time — a lie. v2: `sent` on server persist (ack), `delivered` when partner client emits `chat:delivered {upToSeq}` (on receipt, even if thread not open), `read` on `chat:read {upToSeq}` (thread open + visible). Offline partner: stays ✓ until they connect and history syncs, then ✓✓. Read-receipt privacy off → server never relays read, sender caps at ✓✓ grey.
- **Voice notes (§10).** `MediaRecorder` (audio/webm;opus, Safari audio/mp4 fallback), client computes ≤64 waveform peaks + duration, uploads via existing presign flow as `kind:"voice"`, `POST /api/uploads/complete` registers duration/waveform. Playback: single shared `<audio>`, progress over waveform, speed toggle, "played" state stored per actor (`MessageHide`-style `VoicePlayed` row or reuse reaction table — use a small `MessageReceipt` extension; simplest: `playedAt` per actor in `MessageStar`-shaped table). Recording indicator reuses typing plumbing (`chat:recording`).
- **Edit/delete windows** enforced server-side (edit 15 min, delete-everyone 48 h, own messages only, tombstones can't be edited/reacted-to). Edited text re-runs risk engine; a severe edit terminates the match exactly like a severe send.
- **Forward (§6)** creates new messages in target friend conversations (persist + emit if online), copies attachment reference (no re-upload), sets `forwarded=true`, strips reply context. Rate-limit: max 5 targets, max 10 messages per forward action.
- **Search (§9)** searches only conversations the actor belongs to, excludes tombstones and cleared-before watermark, returns message IDs + snippets; client jumps via history pagination until the target `seq` is loaded.
- **Link preview (§26)** is the SSRF risk: server fetches only http(s), blocks private/loopback/link-local IPs after DNS resolution, 3s timeout, 512KB cap, HTML content-type only, strips to title/description/og:image. Cache 24h. Never fetch on stranger-chat render without the sender having sent the link (fetch at send time, store on message).
- **Disappearing (§19)** sweeper: interval job deletes rows where `expiresAt < now` (hard delete + attachment cleanup), emits `chat:deleted`. Changing TTL posts a `system` message both sides see. Stranger chats are already ephemeral — feature is friend-thread only.
- **Calls (§27).** `mediaType:"audio"` = `getUserMedia({audio:true})`, no video track, avatar stage with call timer. Add: busy signal (partner already in call → `call:declined {reason:"busy"}`), 45s ring timeout both sides, ICE restart on `disconnected` before giving up, call duration + missed/declined system message in thread ("Missed voice call · 14:32").

## 7. Must-have set to implement now (exact contract)

Events to add to `EVENTS`: `chatEdit, chatEdited, chatDelete, chatDeleted, chatReact,
chatReaction, chatStar, chatPin, chatPinned, chatForward, chatDelivered,
chatDeliveredRelay, chatRecording, chatRecordingRelay, chatHistory, chatAck,
conversationMute, conversationClear, conversationUpdated` (strings in §4).
Extend payloads: `chat:send` (+`clientMsgId,type,attachmentId,replyToMessageId,location`,
ack callback), `chat:read` (+`upToSeq`), `call:invite` (+`mediaType`),
`presence:update` (+`lastSeenAt`).

Message fields to add: `clientMsgId, seq, type, attachment, location, replyTo,
forwarded, editedAt, deletedAt, deliveredAt, reactions, starredByMe, pinned`
(+ `expiresAt, stickerId, poll, linkPreview` when SHOULD items land).

Features: #1–13, #16–18, #20–25, #27–29 from the matrix (reply, reactions, edit,
delete both scopes, forward, star, pin, search, voice notes, documents, location
[friend-only], emoji, mute, clear, export [friend-only], last-seen [friends],
proper ticks, date separators, unread divider, message info, multi-select,
voice+video call, history pagination, copy).
SHOULD next: stickers, polls, disappearing, link preview. COULD: wallpaper/themes,
live location, status/stories, communities — out of scope for 1:1 stranger chat.

## 8. Acceptance tests (extend `tests/socket.integration.test.ts` pattern)

Each MUST feature gets a two-client socket test + store contract test:
reply preview survives original deletion; reaction replace/remove + one-per-actor;
edit inside/outside window + risk-severe edit ends match generically; delete-everyone
tombstone both sides + delete-for-me isolation; forward to friend creates forwarded
message, forward to stranger rejected; star/pin persistence across reconnect; search
finds only own conversation; voice/document attachment round-trip + wrong-magic-byte
rejection; location rejected in stranger room, accepted in friend room; mute/clear
watermark respected on history load; ticks transition sent→delivered→read with offline
partner; duplicate `clientMsgId` send produces one message; history cursor pages without
gaps/dupes; audio call invite carries `mediaType` and busy/timeout paths fire.
Plus the existing live-verify script extended with one pass over the new events.
