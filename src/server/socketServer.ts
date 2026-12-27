import type { Server as HttpServer } from "http";
import { Server, type Socket } from "socket.io";
import { EVENTS } from "../lib/events";
import { findMatch, orderSeekers, widenStage, type QueueEntry } from "../lib/matchmaking";
import { assessBehaviour, assessMessage, riskState } from "../lib/riskEngine";
import { getKv, queueKey, riskKey } from "../lib/redis";
import { getStore, type Actor, type Store } from "../lib/store";
import { newId, verifyToken } from "../lib/tokens";
import { getIceServers } from "../lib/turnConfig";
import { isSafeImageUrl } from "../lib/uploads";
import {
  sanitizeFilters, sanitizeProfile, sanitizeStealth, DEFAULT_STEALTH, type StealthSettings,
  type Attachment, type ChatMessage, type Filters, type GroupInfo, type MatchKind, type MessageType, type Profile, type PublicPartner, type QueueMode
} from "../lib/types";
import { ICEBREAKERS, STICKER_PACKS, GIF_TILES, THIS_OR_THAT } from "../lib/funData";
import { applyFilterEntitlements, boostAllowance, BOOST_DURATION_MS, canInitiateReconnect, effectiveStealth, hidesRead, hidesTyping, isQuietEntrance, stealthFriendView, stealthPartnerView, visibleReconnect } from "../lib/entitlements";
import { socketRateLimit } from "../lib/rateLimit";
import { logger } from "../lib/logger";
import {
  botActorId, botCallDecline, botFriendAccept, botOpener, botProfile, botReply,
  botTypingDelayMs, disclosureLine, isBotActorId, newBotMemory, personaForActorId,
  pickBot, resolveBotConfig, type BotMemory, type BotPersona
} from "../lib/bots";

export interface LiveRoomView {
  roomId: string;
  kind: MatchKind;
  conversationId: string;
  actorIds: string[];
  aliases: string[];
  startedAt: string;
  messageCount: number;
  mediaCount: number;
  inCall: boolean;
}

export interface LiveRegistry {
  rooms: Map<string, LiveRoomView & { recentMessages: ChatMessage[] }>;
  onlineCount: () => number;
  queueLength: () => number;
  matchesTotal: () => number;
  messagesTotal: () => number;
  observers: Map<string, Set<string>>; // roomId -> admin socket ids
  endRoomById: (roomId: string) => boolean;
}

const globalForLive = globalThis as unknown as { nextrandoLive?: LiveRegistry };
export function getLiveRegistry(): LiveRegistry | null {
  return globalForLive.nextrandoLive ?? null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const asString = (v: unknown, max = 200): string => (typeof v === "string" ? v.slice(0, max) : "");
const ALLOWED_REACTIONS = new Set(["❤️", "😂", "😮", "😢", "🙏", "👍", "🔥", "😍"]);

interface Room {
  id: string;
  kind: MatchKind;
  conversationId: string;
  actorIds: string[];
  /** Set when one side is a disclosed AI companion. */
  botPersona?: BotPersona;
  botMemory?: BotMemory;
  botTimers?: Set<ReturnType<typeof setTimeout>>;
  botIdleTimer?: ReturnType<typeof setTimeout>;
  group?: { name: string; topic: string; open: boolean; hostActorId: string; saved: boolean;
    memberSince: Map<string, number>; kickVotes: Map<string, Set<string>>; lastActivity: number;
    bots: Map<string, { persona: BotPersona; memory: BotMemory }>; memberActors: Map<string, Actor> };
  funMessages?: Map<string, ChatMessage>;
  theme?: string;
  vanishing?: boolean;
}

interface SocketState {
  actor: Actor;
  roomId: string | null;
  skipTimestamps: number[];
  messageTimestamps: number[];
  rateState: Map<string, number[]>;
}

function parseCookie(header: string | undefined, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

export function createSocketServer(httpServer: HttpServer, store: Store = getStore()): Server {
  const allowedOrigins = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000")
    .split(",").map((o) => o.trim()).filter(Boolean);
  const io = new Server(httpServer, {
    path: "/socket.io",
    maxHttpBufferSize: 64 * 1024,
    cors: {
      origin: process.env.NODE_ENV === "production" ? allowedOrigins : true,
      credentials: true
    }
  });

  const queue: QueueEntry[] = [];
  const rooms = new Map<string, Room>();
  const socketsByActor = new Map<string, Set<string>>();
  const stateBySocket = new Map<string, SocketState>();

  const kv = getKv();
  let matchesTotal = 0;
  let messagesTotal = 0;
  const registry: LiveRegistry = {
    rooms: new Map(),
    onlineCount: () => socketsByActor.size,
    queueLength: () => queue.length,
    matchesTotal: () => matchesTotal,
    messagesTotal: () => messagesTotal,
    observers: new Map(),
    endRoomById: (roomId: string) => {
      const room = rooms.get(roomId);
      if (!room) return false;
      endRoom(room, room.actorIds, "ended");
      return true;
    }
  };
  globalForLive.nextrandoLive = registry;

  function registerRoom(room: Room, aliases: string[]) {
    registry.rooms.set(room.id, {
      roomId: room.id, kind: room.kind, conversationId: room.conversationId,
      actorIds: room.actorIds, aliases, startedAt: new Date().toISOString(),
      messageCount: 0, mediaCount: 0, inCall: false, recentMessages: []
    });
  }
  function observeMessage(room: Room, message: ChatMessage) {
    messagesTotal++;
    const view = registry.rooms.get(room.id);
    if (view) {
      view.messageCount++;
      if (message.attachment || message.imageUrl) view.mediaCount++;
      view.recentMessages = [...view.recentMessages.slice(-49), message];
    }
    for (const adminSocketId of registry.observers.get(room.id) ?? []) {
      io.to(adminSocketId).emit(EVENTS.adminObserveMessage, { roomId: room.id, message });
    }
  }

  // Invisibility (Stealth) registry: server-enforced, Pro-only. Free-tier
  // stealth payloads are dropped in registerStealth, never just UI-hidden.
  const stealthByActor = new Map<string, StealthSettings>();
  const genderTrialByActor = new Map<string, { day: string; used: number }>();
  const locationTrialByActor = new Map<string, { day: string; used: number }>();
  // Boost + Reconnect state (server-memory, same parity gap as stealth/trials:
  // resets on restart until Prisma columns land — documented in README).
  const boostByActor = new Map<string, { expiresAt: number }>();
  const boostUsageByActor = new Map<string, { day: string; used: number; lastFreeAt: number | null }>();
  const metByActor = new Map<string, Map<string, number>>(); // actor -> partner -> metAt
  const reconnectInvites = new Map<string, { from: string; at: number; kind: string }>(); // `${from}->${to}`
  function boostActive(actorId: string): boolean {
    if (isBotActorId(actorId)) return false; // bots never boosted
    const b = boostByActor.get(actorId);
    if (!b) return false;
    if (b.expiresAt <= Date.now()) { boostByActor.delete(actorId); return false; }
    const st = stealthOf(actorId);
    if (st.hideOnline || st.ghostBrowse) return false; // stealth cannot be spotlighted
    return true;
  }
  function recordMet(a: string, b: string) {
    const now = Date.now();
    for (const [x, y] of [[a, b], [b, a]] as const) {
      if (isBotActorId(x)) continue;
      if (!metByActor.has(x)) metByActor.set(x, new Map());
      metByActor.get(x)!.set(y, now);
    }
  }
  async function boostConfig() {
    const stored = await store.getSystemConfig("system").catch(() => null) as
      { boostEnabled?: unknown; boostProDaily?: unknown } | null;
    return { enabled: stored?.boostEnabled !== false,
      proDaily: Math.max(0, Math.min(20, Number(stored?.boostProDaily ?? 3) || 3)) };
  }
  async function boostStateFor(actor: Actor) {
    const cfg = await boostConfig();
    const usage = boostUsageByActor.get(actor.id);
    const usedToday = usage && usage.day === todayKey() ? usage.used : 0;
    const allow = boostAllowance(actor.tier, usedToday, usage?.lastFreeAt ?? null, Date.now(), cfg.proDaily, cfg.enabled);
    const b = boostByActor.get(actor.id);
    return { active: boostActive(actor.id), expiresAt: b && b.expiresAt > Date.now() ? b.expiresAt : null,
      remainingToday: allow.remainingToday, canBoost: allow.canBoost, reason: allow.reason, tier: actor.tier };
  }
  async function spotlightFor(viewerId: string) {
    const blocked = await store.listBlockedIds(viewerId);
    const out: PublicPartner[] = [];
    for (const id of boostByActor.keys()) {
      if (id === viewerId || blocked.has(id) || !boostActive(id)) continue;
      if ((socketsByActor.get(id)?.size ?? 0) === 0) continue;
      const theirBlocked = await store.listBlockedIds(id).catch(() => new Set<string>());
      if (theirBlocked.has(viewerId)) continue;
      const a = await store.getActor(id);
      if (a) out.push({ ...partnerView(a), boosted: true });
      if (out.length >= 12) break;
    }
    return out;
  }
  async function reconnectStateFor(actor: Actor) {
    const blocked = await store.listBlockedIds(actor.id);
    const met = metByActor.get(actor.id) ?? new Map<string, number>();
    const raw = [...met.entries()].map(([id, metAt]) => ({
      actorId: id, metAt, isBot: isBotActorId(id),
      stealthHidden: !isBotActorId(id) && (stealthOf(id).hideOnline || stealthOf(id).ghostBrowse),
      blocked: blocked.has(id)
    }));
    const visible = visibleReconnect(raw);
    if (actor.tier !== "PRO") {
      // Honest teaser: real count only, no names/faces.
      return { tier: actor.tier, count: visible.length, people: [] as PublicPartner[] };
    }
    const people: PublicPartner[] = [];
    for (const e of visible.slice(0, 20)) {
      const a = await store.getActor(e.actorId);
      if (a) people.push({ ...partnerView(a), boosted: boostActive(e.actorId) });
    }
    return { tier: actor.tier, count: visible.length, people };
  }
  const todayKey = () => new Date().toISOString().slice(0, 10);
  function stealthOf(actorId: string): StealthSettings {
    return stealthByActor.get(actorId) ?? DEFAULT_STEALTH;
  }
  function registerStealth(actor: Actor, profile: Profile): StealthSettings {
    const eff = effectiveStealth(profile, actor.tier);
    if (actor.tier === "PRO") stealthByActor.set(actor.id, eff);
    else stealthByActor.delete(actor.id);
    return eff;
  }
  function genderTrialUsed(actorId: string): number {
    const row = genderTrialByActor.get(actorId);
    return row && row.day === todayKey() ? row.used : 0;
  }
  function locationTrialUsed(actorId: string): number {
    const row = locationTrialByActor.get(actorId);
    return row && row.day === todayKey() ? row.used : 0;
  }
  function consumeGenderTrial(entry: QueueEntry) {
    // Consumes whichever free trials this entry used (gender and/or
    // location — separate 1/day allowances) on an actual match.
    if (entry.genderTrial) {
      const used = genderTrialUsed(entry.actorId) + 1;
      genderTrialByActor.set(entry.actorId, { day: todayKey(), used });
      emitToActor(entry.actorId, EVENTS.queueWaiting, {
        position: 0, widenStage: 0,
        genderTrialRemaining: Math.max(0, 1 - used),
        locationTrialRemaining: Math.max(0, 1 - locationTrialUsed(entry.actorId)),
        notice: "Free gender-filtered match used for today — Pro makes it unlimited."
      });
    }
    if (entry.locationTrial) {
      const used = locationTrialUsed(entry.actorId) + 1;
      locationTrialByActor.set(entry.actorId, { day: todayKey(), used });
      emitToActor(entry.actorId, EVENTS.queueWaiting, {
        position: 0, widenStage: 0,
        genderTrialRemaining: Math.max(0, 1 - genderTrialUsed(entry.actorId)),
        locationTrialRemaining: Math.max(0, 1 - used),
        notice: "Free location-filtered match used for today — Pro makes it unlimited."
      });
    }
  }
  /** Apply entitlements to a queue request; returns entry fields + notices. */
  function entitledQueue(actor: Actor, profile: Profile, rawFilters: Filters) {
    registerStealth(actor, profile);
    const ent = applyFilterEntitlements(rawFilters, actor.tier, genderTrialUsed(actor.id), locationTrialUsed(actor.id));
    return ent;
  }

  function partnerView(actor: Actor): PublicPartner {
    const isBot = isBotActorId(actor.id);
    const base: PublicPartner = {
      actorId: actor.id,
      alias: actor.profile.alias,
      age: actor.profile.age,
      gender: actor.profile.gender,
      country: actor.profile.country,
      city: actor.profile.city,
      tier: actor.tier,
      online: isBot || (socketsByActor.get(actor.id)?.size ?? 0) > 0,
      isBot, mood: actor.profile.mood, karma: karmaByActor.get(actor.id) ?? 0,
      boosted: boostActive(actor.id)
    };
    return isBot ? base : stealthPartnerView(base, stealthOf(actor.id));
  }

  function emitToActor(actorId: string, event: string, payload: unknown) {
    for (const socketId of socketsByActor.get(actorId) ?? []) {
      io.to(socketId).emit(event, payload);
    }
  }

  function emitRoom(room: Room, event: string, payload: unknown, exceptActorId?: string) {
    for (const id of room.actorIds) if (id !== exceptActorId && !isBotActorId(id)) emitToActor(id, event, payload);
  }
  function groupInfo(room: Room): GroupInfo | undefined {
    if (!room.group) return undefined;
    return { id: room.id, name: room.group.name, topic: room.group.topic, open: room.group.open,
      hostActorId: room.group.hostActorId, saved: room.group.saved,
      members: room.actorIds.map((id) => room.group!.memberActors.get(id)).filter(Boolean).map((a) => partnerView(a!)) };
  }
  async function friendsState(actorId: string) {
    const [friends, requests] = await Promise.all([
      store.listFriends(actorId),
      store.listFriendRequests(actorId)
    ]);
    return {
      friends: friends.map((f) => stealthFriendView({
        actorId: f.actorId,
        alias: f.profile.alias,
        country: f.profile.country,
        city: f.profile.city,
        online: isBotActorId(f.actorId) || (socketsByActor.get(f.actorId)?.size ?? 0) > 0,
        isBot: isBotActorId(f.actorId)
      }, isBotActorId(f.actorId) ? DEFAULT_STEALTH : stealthOf(f.actorId))),
      requests
    };
  }

  async function pushFriendsState(actorId: string) {
    emitToActor(actorId, EVENTS.friendsState, await friendsState(actorId));
  }

  async function applyRisk(actor: Actor, delta: number, severity: number, kind: string) {
    if (delta <= 0) return riskState(actor.riskScore);
    const next = riskState(actor.riskScore + delta);
    actor.riskScore = next.score;
    actor.blocked = next.blocked;
    await store.setRisk(actor.id, next.score, next.blocked);
    await kv.set(riskKey(actor.id), String(next.score), 60 * 60 * 24 * 30).catch(() => undefined);
    await store.logModeration({
      actorId: actor.id, kind, severity, scoreDelta: delta, scoreAfter: next.score
    }).catch(() => undefined);
    return next;
  }

  function removeFromQueue(actorId: string) {
    const index = queue.findIndex((entry) => entry.actorId === actorId);
    if (index >= 0) queue.splice(index, 1);
    void kv.srem(queueKey, actorId).catch(() => undefined);
  }

  function endRoom(room: Room, notifyActorIds: string[], reason = "ended") {
    if (room.kind !== "group" && room.actorIds.length === 2) {
      lastPairByActor.set(room.actorIds[0], { partnerId: room.actorIds[1], at: Date.now() });
      lastPairByActor.set(room.actorIds[1], { partnerId: room.actorIds[0], at: Date.now() });
    }
    for (const timer of room.botTimers ?? []) clearTimeout(timer);
    room.botTimers?.clear();
    rooms.delete(room.id);
    registry.rooms.delete(room.id);
    registry.observers.delete(room.id);
    for (const actorId of room.actorIds) {
      for (const socketId of socketsByActor.get(actorId) ?? []) {
        const state = stateBySocket.get(socketId);
        if (state && state.roomId === room.id) state.roomId = null;
        io.sockets.sockets.get(socketId)?.leave(room.id);
      }
    }
    for (const actorId of notifyActorIds) {
      // Generic wording only — never reveal why (risk, report, block...).
      emitToActor(actorId, EVENTS.matchEnded, { roomId: room.id, reason: reason === "skip" ? "skip" : "ended", message: "Chat ended" });
      emitToActor(actorId, EVENTS.callEnded, { roomId: room.id });
    }
  }

  const recentBotsByActor = new Map<string, string[]>();
  const karmaByActor = new Map<string, number>();
  const vibeTagsByActor = new Map<string, Record<string, number>>();
  const lastPairByActor = new Map<string, { partnerId: string; at: number }>();
  const undoUsedByActor = new Set<string>();

  async function botConfig() {
    const stored = await store.getSystemConfig("system").catch(() => null) as
      { botsEnabled?: unknown; botsFillDelayMs?: unknown } | null;
    return resolveBotConfig(stored);
  }

  function botTimer(room: Room, ms: number, fn: () => void) {
    if (!room.botTimers) room.botTimers = new Set();
    const timer = setTimeout(() => { room.botTimers?.delete(timer); fn(); }, ms);
    timer.unref?.();
    room.botTimers.add(timer);
    return timer;
  }

  async function sendBotMessage(room: Room, text: string, type: "text" | "system" = "text") {
    if (!room.botPersona || !rooms.has(room.id)) return;
    const message = await store.addMessage({
      conversationId: room.conversationId, roomId: room.id,
      senderActorId: botActorId(room.botPersona.id), text, imageUrl: null, type
    });
    const delivered = { ...message, status: "delivered" as const };
    const humanId = room.actorIds.find((id) => !isBotActorId(id));
    if (humanId) emitToActor(humanId, EVENTS.chatMessage, delivered);
    observeMessage(room, delivered);
  }

  function botSay(room: Room, texts: string[], endAfter = false) {
    if (!room.botPersona) return;
    const humanId = room.actorIds.find((id) => !isBotActorId(id));
    let delay = 0;
    texts.forEach((text, index) => {
      const typingMs = botTypingDelayMs(text);
      botTimer(room, delay, () => {
        if (humanId) emitToActor(humanId, EVENTS.chatTypingRelay, { roomId: room.id, typing: true });
      });
      delay += typingMs;
      botTimer(room, delay, () => {
        if (humanId) emitToActor(humanId, EVENTS.chatTypingRelay, { roomId: room.id, typing: false });
        void sendBotMessage(room, text).then(() => {
          if (endAfter && index === texts.length - 1 && rooms.has(room.id)) {
            endRoom(room, room.actorIds, "ended");
          }
        });
      });
      delay += 500;
    });
  }

  function armBotIdle(room: Room) {
    // Long idle: companion says goodbye and frees the room.
    if (room.botIdleTimer) clearTimeout(room.botIdleTimer);
    room.botIdleTimer = botTimer(room, 5 * 60 * 1000, () => {
      if (!rooms.has(room.id) || !room.botPersona) return;
      botSay(room, ["You've gone quiet — I'll let you go. Find me again anytime."], true);
    });
  }

  function scheduleBotReply(room: Room, userText: string) {
    if (!room.botPersona || !room.botMemory) return;
    const reply = botReply(room.botPersona, userText, room.botMemory, { isFriend: room.kind === "friend" });
    const humanId = room.actorIds.find((id) => !isBotActorId(id));
    if (humanId) emitToActor(humanId, EVENTS.chatReadRelay, { roomId: room.id, readerActorId: botActorId(room.botPersona.id) });
    botSay(room, reply.texts, Boolean(reply.endChat));
    armBotIdle(room);
  }

  async function matchWithBot(seeker: QueueEntry): Promise<boolean> {
    const persona = pickBot(seeker.filters, seeker.blockedActorIds, recentBotsByActor.get(seeker.actorId) ?? []);
    if (!persona) return false;
    const [human, bot] = await Promise.all([
      store.getActor(seeker.actorId),
      store.ensureActor(botActorId(persona.id), botProfile(persona))
    ]);
    if (!human) return false;
    removeFromQueue(seeker.actorId);
    consumeGenderTrial(seeker);
    const recent = [...(recentBotsByActor.get(seeker.actorId) ?? []), persona.id].slice(-6);
    recentBotsByActor.set(seeker.actorId, recent);
    const conversationId = await store.getOrCreateConversation("EPHEMERAL", human.id, bot.id);
    const room: Room = {
      id: newId("room"), kind: "stranger", conversationId,
      actorIds: [human.id, bot.id], botPersona: persona, botMemory: newBotMemory(), botTimers: new Set()
    };
    rooms.set(room.id, room);
    matchesTotal++;
    registerRoom(room, [human.profile.alias, persona.alias]);
    for (const socketId of socketsByActor.get(human.id) ?? []) {
      const state = stateBySocket.get(socketId);
      if (state) state.roomId = room.id;
      io.sockets.sockets.get(socketId)?.join(room.id);
    }
    recordMet(human.id, bot.id);
    emitToActor(human.id, EVENTS.matchFound, {
      roomId: room.id, conversationId, kind: room.kind,
      partner: partnerView(bot), iceServers: getIceServers(human.id), history: []
    });
    // Disclosure first, then a personality opener.
    await sendBotMessage(room, disclosureLine(persona), "system");
    botSay(room, [botOpener(persona, room.botMemory!)]);
    botTimer(room, 1200, () => { void dropIcebreaker(room); });
    armBotIdle(room);
    return true;
  }


  // ---------- Fun pack: stickers/gifs/polls/games/prompts/sounds ----------
  async function sendFunMessage(room: Room, senderActorId: string, senderAlias: string,
    type: MessageType, payload: Record<string, unknown>, text: string | null = null) {
    const message = await store.addMessage({
      conversationId: room.conversationId, roomId: room.id, senderActorId,
      text, imageUrl: null, type, payload, senderAlias
    });
    const delivered = { ...message, status: "delivered" as const, payload, senderAlias };
    if (!room.funMessages) room.funMessages = new Map();
    room.funMessages.set(delivered.id, delivered);
    emitRoom(room, EVENTS.chatMessage, delivered);
    observeMessage(room, delivered);
    if (room.group) room.group.lastActivity = Date.now();
    return delivered;
  }

  async function sendSystemLine(room: Room, text: string) {
    const message = await store.addMessage({
      conversationId: room.conversationId, roomId: room.id, senderActorId: "nextrando",
      text, imageUrl: null, type: "system", senderAlias: "NextRando"
    });
    const delivered = { ...message, status: "delivered" as const, senderAlias: "NextRando" };
    emitRoom(room, EVENTS.chatMessage, delivered);
    observeMessage(room, delivered);
    return delivered;
  }

  let lastPromptId = "";
  async function dropIcebreaker(room: Room) {
    const bank = ICEBREAKERS.filter((i) => i.id !== lastPromptId);
    const prompt = bank[Math.floor(Math.random() * bank.length)] ?? ICEBREAKERS[0];
    if (!prompt) return;
    lastPromptId = prompt.id;
    await sendFunMessage(room, "nextrando", "NextRando", "prompt",
      { kind: "prompt", promptId: prompt.id, text: prompt.text, category: prompt.category }, prompt.text);
    // Bots answer prompts in character.
    const personas = room.group ? [...room.group.bots.values()] :
      room.botPersona && room.botMemory ? [{ persona: room.botPersona, memory: room.botMemory }] : [];
    for (const { persona, memory } of personas.slice(0, 2)) {
      const delay = 2500 + Math.random() * 4000;
      botTimer(room, delay, () => {
        if (!rooms.has(room.id)) return;
        const reply = botReply(persona, prompt.text, memory, {});
        void (async () => {
          for (const text of reply.texts.slice(0, 1)) {
            const m = await store.addMessage({ conversationId: room.conversationId, roomId: room.id,
              senderActorId: botActorId(persona.id), text, imageUrl: null, type: "text", senderAlias: persona.alias });
            const d = { ...m, status: "delivered" as const, senderAlias: persona.alias };
            emitRoom(room, EVENTS.chatMessage, d); observeMessage(room, d);
          }
        })();
      });
    }
  }

  function botFunChance(room: Room, humanText: string) {
    // Occasionally bots drop a sticker/gif or burst hearts — keeps it alive.
    const personas = room.group ? [...room.group.bots.values()] :
      room.botPersona && room.botMemory ? [{ persona: room.botPersona, memory: room.botMemory }] : [];
    if (!personas.length || Math.random() > 0.22) return;
    const { persona } = personas[Math.floor(Math.random() * personas.length)];
    botTimer(room, 1800 + Math.random() * 2500, () => {
      if (!rooms.has(room.id)) return;
      const roll = Math.random();
      if (roll < 0.45) {
        const pack = STICKER_PACKS[Math.floor(Math.random() * STICKER_PACKS.length)];
        const st = pack.stickers[Math.floor(Math.random() * pack.stickers.length)];
        void sendFunMessage(room, botActorId(persona.id), persona.alias, "sticker",
          { kind: "sticker", stickerId: st.id, pack: pack.id, emoji: st.emoji, label: st.label, anim: st.anim, bg: st.bg });
      } else if (roll < 0.75) {
        const gif = GIF_TILES[Math.floor(Math.random() * GIF_TILES.length)];
        void sendFunMessage(room, botActorId(persona.id), persona.alias, "gif",
          { kind: "gif", gifId: gif.id, title: gif.title, scene: gif.scene, gradient: gif.gradient, anim: gif.anim });
      } else {
        emitRoom(room, EVENTS.funBurst, { roomId: room.id, effect: ["confetti", "hearts", "fire"][Math.floor(Math.random() * 3)], fromActorId: botActorId(persona.id) });
      }
      void humanText;
    });
  }

  // ---------- Group rooms ----------
  const GROUP_CAP = 6;
  async function createGroupRoom(host: Actor, name: string, topic: string, open: boolean, botCount: number): Promise<Room> {
    const conversationId = await store.getOrCreateConversation("EPHEMERAL", host.id, host.id);
    const room: Room = { id: newId("room"), kind: "group", conversationId, actorIds: [host.id],
      botTimers: new Set(), funMessages: new Map(),
      group: { name: name || "Random room", topic: topic || "Anything goes", open, hostActorId: host.id,
        saved: false, memberSince: new Map([[host.id, Date.now() - 60000]]), kickVotes: new Map(),
        lastActivity: Date.now(), bots: new Map(), memberActors: new Map([[host.id, host]]) } };
    rooms.set(room.id, room); matchesTotal++;
    registerRoom(room, [host.profile.alias]);
    if (botCount > 0) {
      const config = await botConfig();
      if (config.enabled) {
        const blocked = await store.listBlockedIds(host.id);
        for (let i = 0; i < botCount; i++) {
          const persona = pickBot({ minAge: 18, maxAge: 99, gender: "ANY", country: "", city: "", smartWiden: true },
            new Set([...blocked, ...[...room.group!.bots.values()].map((b) => botActorId(b.persona.id))]), []);
          if (!persona) break;
          const bot = await store.ensureActor(botActorId(persona.id), botProfile(persona));
          room.actorIds.push(bot.id);
          room.group!.bots.set(bot.id, { persona, memory: newBotMemory() });
          room.group!.memberActors.set(bot.id, bot);
          room.group!.memberSince.set(bot.id, Date.now() - 60000);
        }
      }
    }
    return room;
  }

  async function joinGroup(room: Room, actor: Actor, announce = true) {
    // Invisible entrance / ghost browse: no join announcement, no bot
    // greeting — but the member IS in the members list/count (honest).
    if (isQuietEntrance(stealthOf(actor.id))) announce = false;
    if (!room.actorIds.includes(actor.id)) room.actorIds.push(actor.id);
    room.group!.memberActors.set(actor.id, actor);
    if (!room.group!.memberSince.has(actor.id)) room.group!.memberSince.set(actor.id, Date.now());
    room.group!.lastActivity = Date.now();
    removeFromQueue(actor.id);
    for (const socketId of socketsByActor.get(actor.id) ?? []) {
      const st = stateBySocket.get(socketId); if (st) st.roomId = room.id;
      io.sockets.sockets.get(socketId)?.join(room.id);
    }
    const history = await store.listMessages(room.conversationId, room.id, 30, actor.id);
    const partnerActor = room.group!.memberActors.get(room.actorIds.find((id) => id !== actor.id) ?? actor.id) ?? actor;
    emitToActor(actor.id, EVENTS.matchFound, { roomId: room.id, conversationId: room.conversationId,
      kind: "group", partner: partnerView(partnerActor), group: groupInfo(room),
      iceServers: getIceServers(actor.id), history });
    emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
    if (announce) await sendSystemLine(room, `${actor.profile.alias} dropped in 👋`);
    const bots = [...room.group!.bots.values()];
    if (bots.length && announce) {
      const { persona, memory } = bots[Math.floor(Math.random() * bots.length)];
      botTimer(room, 1500, () => {
        if (!rooms.has(room.id)) return;
        const reply = botReply(persona, "hello everyone", memory, {});
        void (async () => {
          const m = await store.addMessage({ conversationId: room.conversationId, roomId: room.id,
            senderActorId: botActorId(persona.id), text: reply.texts[0] ?? "Hey! Welcome in 🎉", imageUrl: null, type: "text", senderAlias: persona.alias });
          const d = { ...m, status: "delivered" as const, senderAlias: persona.alias };
          emitRoom(room, EVENTS.chatMessage, d); observeMessage(room, d);
        })();
      });
    }
  }

  function leaveGroup(room: Room, actorId: string, reason = "left") {
    if (!room.group) return;
    room.actorIds = room.actorIds.filter((id) => id !== actorId);
    room.group.memberActors.delete(actorId);
    room.group.memberSince.delete(actorId);
    for (const socketId of socketsByActor.get(actorId) ?? []) {
      const st = stateBySocket.get(socketId); if (st && st.roomId === room.id) st.roomId = null;
      io.sockets.sockets.get(socketId)?.leave(room.id);
    }
    const humansLeft = room.actorIds.filter((id) => !isBotActorId(id));
    if (!humansLeft.length) {
      for (const timer of room.botTimers ?? []) clearTimeout(timer);
      rooms.delete(room.id); registry.rooms.delete(room.id); registry.observers.delete(room.id);
      return;
    }
    if (room.group.hostActorId === actorId) room.group.hostActorId = humansLeft[0];
    emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
    void sendSystemLine(room, reason === "kicked" ? "Someone got tossed out the window 🪟" : "Someone slipped out 👋");
  }

  function openGroupFor(seeker: QueueEntry): Room | null {
    const candidates = [...rooms.values()].filter((r) => r.kind === "group" && r.group?.open &&
      r.actorIds.length < GROUP_CAP && !r.actorIds.includes(seeker.actorId) &&
      !r.actorIds.some((id) => seeker.blockedActorIds.has(id)) &&
      Date.now() - r.group.lastActivity < 10 * 60 * 1000);
    candidates.sort((a, b) => (b.group!.lastActivity - a.group!.lastActivity));
    return candidates[0] ?? null;
  }

  async function tryMatch() {
    // Unified Next: Rooms mode -> group only. Any mode -> open group if one
    // is live (after a brief solo chance), else 1-on-1.
    for (const seeker of orderSeekers(queue)) {
      if (!queue.some((entry) => entry.actorId === seeker.actorId)) continue;
      const mode = seeker.mode ?? "any";
      if (mode === "solo") continue;
      const group = openGroupFor(seeker);
      if (group && (mode === "rooms" || Date.now() - seeker.joinedAt >= 800)) {
        const actor = await store.getActor(seeker.actorId);
        if (actor) { removeFromQueue(seeker.actorId); await joinGroup(group, actor); continue; }
      }
      if (mode === "rooms") {
        const config = await botConfig();
        if (Date.now() - seeker.joinedAt >= (config.enabled ? config.fillDelayMs : 8000)) {
          const actor = await store.getActor(seeker.actorId);
          if (actor) {
            removeFromQueue(seeker.actorId);
            const topics = ["Late-night vibes", "Around the world", "Music & movies", "Random chaos", "Coffee & conversation"];
            const room = await createGroupRoom(actor, topics[Math.floor(Math.random() * topics.length)], "Drop in, say hi, be kind", true, 3);
            await joinGroup(room, actor, false);
            await sendSystemLine(room, "✦ AI companions are in this room to keep it alive — real people can drop in anytime.");
            void dropIcebreaker(room);
          }
        }
      }
    }
    for (const seeker of orderSeekers(queue)) {
      if (!queue.some((entry) => entry.actorId === seeker.actorId)) continue;
      if ((seeker.mode ?? "any") === "rooms") continue;
      const partner = findMatch(queue.filter((e) => (e.mode ?? "any") !== "rooms"), seeker);
      if (!partner) continue;
      removeFromQueue(seeker.actorId);
      removeFromQueue(partner.actorId);
      consumeGenderTrial(seeker);
      consumeGenderTrial(partner);
      const [actorA, actorB] = await Promise.all([store.getActor(seeker.actorId), store.getActor(partner.actorId)]);
      if (!actorA || !actorB) continue;
      const conversationId = await store.getOrCreateConversation("EPHEMERAL", actorA.id, actorB.id);
      const room: Room = { id: newId("room"), kind: "stranger", conversationId, actorIds: [actorA.id, actorB.id] };
      rooms.set(room.id, room);
      matchesTotal++;
      recordMet(actorA.id, actorB.id);
      registerRoom(room, [actorA.profile.alias, actorB.profile.alias]);
      for (const [self, other] of [[actorA, actorB], [actorB, actorA]] as const) {
        for (const socketId of socketsByActor.get(self.id) ?? []) {
          const state = stateBySocket.get(socketId);
          if (state) state.roomId = room.id;
          io.sockets.sockets.get(socketId)?.join(room.id);
        }
        emitToActor(self.id, EVENTS.matchFound, {
          roomId: room.id,
          conversationId,
          kind: room.kind,
          partner: partnerView(other),
          iceServers: getIceServers(self.id),
          history: []
        });
      }
      setTimeout(() => { if (rooms.has(room.id)) void dropIcebreaker(room); }, 900).unref?.();
    }
    // AI companion fill: humans who waited past the fill delay get a
    // disclosed bot match instead of an empty room. Humans always win —
    // this runs only after human-human matching above.
    const config = await botConfig();
    if (config.enabled) {
      for (const seeker of orderSeekers(queue)) {
        if (!queue.some((entry) => entry.actorId === seeker.actorId)) continue;
        if ((seeker.mode ?? "any") === "rooms") continue;
        if (Date.now() - seeker.joinedAt >= config.fillDelayMs) {
          await matchWithBot(seeker);
        }
      }
    }
    // Refresh waiting positions / widen stage for everyone still queued.
    queue.forEach((entry, index) => {
      emitToActor(entry.actorId, EVENTS.queueWaiting, {
        position: index + 1,
        widenStage: widenStage(entry)
      });
    });
  }

  const matchTimer = setInterval(() => { void tryMatch(); }, 4000);
  matchTimer.unref?.();

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        parseCookie(socket.handshake.headers.cookie, "vibebridge_session");
      const payload = verifyToken(token);
      if (token && !payload) {
        next(new Error("invalid session"));
        return;
      }
      let actor: Actor | null = payload ? await store.getActor(payload.sub) : null;
      if (payload && !actor) {
        next(new Error("invalid session"));
        return;
      }
      if (!actor) actor = await store.createAnon();
      (socket.data as { actor: Actor }).actor = actor;
      next();
    } catch (error) {
      next(error instanceof Error ? error : new Error("auth failed"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const actor = (socket.data as { actor: Actor }).actor;
    const state: SocketState = { actor, roomId: null, skipTimestamps: [], messageTimestamps: [], rateState: new Map() };
    stateBySocket.set(socket.id, state);
    if (!socketsByActor.has(actor.id)) socketsByActor.set(actor.id, new Set());
    socketsByActor.get(actor.id)!.add(socket.id);

    socket.emit(EVENTS.sessionReady, {
      actorId: actor.id,
      kind: actor.kind,
      email: actor.email,
      profile: actor.profile,
      tier: actor.tier,
      iceServers: getIceServers(actor.id)
    });
    void pushFriendsState(actor.id);
    void (async () => {
      socket.emit(EVENTS.boostState, await boostStateFor(actor));
      socket.emit(EVENTS.spotlightState, { people: await spotlightFor(actor.id) });
      socket.emit(EVENTS.reconnectState, await reconnectStateFor(actor));
    })().catch(() => undefined);
    void store.listFriends(actor.id).then((friends) => {
      if (stealthOf(actor.id).hideOnline) return;
      for (const friend of friends) {
        emitToActor(friend.actorId, EVENTS.presence, { actorId: actor.id, online: true });
      }
    });

    const currentRoom = (): Room | null => (state.roomId ? rooms.get(state.roomId) ?? null : null);
    // Handler wrapper: validation + per-event rate limit + try/catch so a
    // store rejection never hangs the client or crashes the process.
    const on = <T,>(event: string, limit: number, windowMs: number, handler: (payload: T) => Promise<void> | void) => {
      socket.on(event, (raw: unknown) => {
        void (async () => {
          try {
            if (!socketRateLimit(state.rateState, event, limit, windowMs)) {
              socket.emit(EVENTS.chatError, { message: "Slow down a moment." });
              return;
            }
            const payload = (isRecord(raw) ? raw : {}) as T;
            await handler(payload);
          } catch (error) {
            logger.error("socket_handler_failed", { event, message: error instanceof Error ? error.message : "unknown" });
            socket.emit(EVENTS.chatError, { message: "Something went wrong. Please try again." });
          }
        })();
      });
    };
    const otherActorId = (room: Room) => (room.actorIds[0] === actor.id ? room.actorIds[1] : room.actorIds[0]);

    on(EVENTS.queueJoin, 10, 60000, async (payload: { profile?: Partial<Profile>; filters?: Partial<Filters>; mode?: QueueMode; ageAttested?: boolean }) => {
      if (payload?.ageAttested !== true) { socket.emit(EVENTS.chatError, { message: "Confirm you're 18 or older to chat." }); return; }
      const fresh = await store.getActor(actor.id);
      if (fresh) { state.actor = fresh; }
      if (state.actor.blocked || riskState(state.actor.riskScore).requireStepUp) {
        socket.emit(EVENTS.chatError, { message: "Please verify your account to continue." });
        return;
      }
      const profile = sanitizeProfile(payload?.profile, state.actor.profile.alias);
      const ent = entitledQueue(state.actor, profile, sanitizeFilters(payload?.filters));
      const filters = ent.filters;
      await store.updateProfile(actor.id, profile);
      state.actor.profile = profile;
      const room = currentRoom();
      if (room?.kind === "group") leaveGroup(room, actor.id);
      else if (room) endRoom(room, [otherActorId(room)], "ended");
      removeFromQueue(actor.id);
      const blockedActorIds = await store.listBlockedIds(actor.id);
      queue.push({
        actorId: actor.id, socketId: socket.id, profile, filters,
        tier: state.actor.tier, joinedAt: Date.now(), blockedActorIds,
        mode: payload?.mode === "solo" || payload?.mode === "rooms" ? payload.mode : "any",
        genderTrial: ent.genderTrial, locationTrial: ent.locationTrial, boosted: boostActive(actor.id)
      });
      void kv.sadd(queueKey, actor.id).catch(() => undefined);
      socket.emit(EVENTS.queueWaiting, { position: queue.length, widenStage: 0,
        genderTrialRemaining: ent.genderTrialRemaining, locationTrialRemaining: ent.locationTrialRemaining,
        notice: ent.notices.join(" ") || undefined });
      await tryMatch();
      const config = await botConfig();
      if (config.enabled) {
        const timer = setTimeout(() => { void tryMatch(); }, config.fillDelayMs + 150);
        timer.unref?.();
      }
    });

    on(EVENTS.queueLeave, 30, 60000, () => removeFromQueue(actor.id));

    on(EVENTS.matchSkip, 30, 60000, async (payload: { profile?: Partial<Profile>; filters?: Partial<Filters>; mode?: QueueMode } = {}) => {
      const now = Date.now();
      state.skipTimestamps = [...state.skipTimestamps.filter((t) => now - t < 60000), now];
      const behaviour = assessBehaviour({
        skipsLastMinute: state.skipTimestamps.length,
        messagesLastMinute: state.messageTimestamps.filter((t) => now - t < 60000).length
      });
      if (behaviour.delta > 0) await applyRisk(state.actor, behaviour.delta, behaviour.severity, behaviour.kind);
      const room = currentRoom();
      if (room?.kind === "group") leaveGroup(room, actor.id);
      else if (room) endRoom(room, [otherActorId(room)], "skip");
      // Re-queue immediately with the same preferences.
      socket.emit(EVENTS.matchEnded, { roomId: room?.id ?? null, reason: "skip", message: "Chat ended" });
      const profile = sanitizeProfile(payload?.profile, state.actor.profile.alias);
      const ent = entitledQueue(state.actor, profile, sanitizeFilters(payload?.filters));
      const filters = ent.filters;
      removeFromQueue(actor.id);
      if (!state.actor.blocked) {
        queue.push({
          actorId: actor.id, socketId: socket.id, profile, filters,
          tier: state.actor.tier, joinedAt: Date.now(),
          blockedActorIds: await store.listBlockedIds(actor.id),
          mode: payload?.mode === "solo" || payload?.mode === "rooms" ? payload.mode : "any",
          genderTrial: ent.genderTrial, locationTrial: ent.locationTrial, boosted: boostActive(actor.id)
        });
        void kv.sadd(queueKey, actor.id).catch(() => undefined);
        socket.emit(EVENTS.queueWaiting, { position: queue.length, widenStage: 0,
          genderTrialRemaining: ent.genderTrialRemaining, locationTrialRemaining: ent.locationTrialRemaining,
        notice: ent.notices.join(" ") || undefined });
        await tryMatch();
        const config = await botConfig();
        if (config.enabled) {
          const timer = setTimeout(() => { void tryMatch(); }, config.fillDelayMs + 150);
          timer.unref?.();
        }
      }
    });

    on(EVENTS.chatSend, 90, 60000, async (payload: {
      roomId?: string; text?: string; imageUrl?: string; clientMsgId?: string;
      type?: MessageType; attachment?: Attachment | null;
      location?: { lat: number; lng: number; label?: string } | null;
      replyToId?: string; effect?: string;
    }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) {
        socket.emit(EVENTS.chatError, { message: "No active chat." });
        return;
      }
      const text = typeof payload?.text === "string" ? payload.text.trim().slice(0, 2000) : "";
      const attachment = isRecord(payload?.attachment) && typeof payload.attachment.url === "string"
        ? (payload.attachment as Attachment) : null;
      const imageUrl = attachment?.kind === "image"
        ? attachment.url
        : typeof payload?.imageUrl === "string" && payload.imageUrl ? payload.imageUrl : null;
      const location = isRecord(payload?.location) &&
        Number.isFinite(Number(payload.location.lat)) && Number.isFinite(Number(payload.location.lng)) &&
        Math.abs(Number(payload.location.lat)) <= 90 && Math.abs(Number(payload.location.lng)) <= 180
        ? { lat: Number(payload.location.lat), lng: Number(payload.location.lng), label: asString(payload.location.label, 120) || undefined }
        : null;
      if (!text && !imageUrl && !attachment && !location) return;
      if ((imageUrl && !isSafeImageUrl(imageUrl)) || (attachment && !isSafeImageUrl(attachment.url))) {
        socket.emit(EVENTS.chatError, { message: "That file could not be sent." });
        return;
      }
      if (room.kind === "group" && room.group) {
        const since = room.group.memberSince.get(actor.id) ?? 0;
        if (Date.now() - since < 30000 && (imageUrl || attachment || /https?:\/\//i.test(text))) {
          socket.emit(EVENTS.chatError, { message: "New here — photos and links unlock after 30 seconds." });
          return;
        }
      }
      if (location && room.kind !== "friend") {
        socket.emit(EVENTS.chatError, { message: "Location can only be shared with friends." });
        return;
      }
      const now = Date.now();
      state.messageTimestamps = [...state.messageTimestamps.filter((t) => now - t < 60000), now];

      // Silent risk scoring — nothing about this reaches either client.
      if (text) {
        const assessment = assessMessage(text, state.actor.profile.age);
        if (assessment.severity === 3) {
          await applyRisk(state.actor, assessment.delta, assessment.severity, assessment.kind);
          endRoom(room, room.actorIds, "ended");
          removeFromQueue(actor.id);
          return;
        }
        if (assessment.delta > 0) {
          await applyRisk(state.actor, assessment.delta, assessment.severity, assessment.kind);
        }
      }
      const behaviour = assessBehaviour({
        skipsLastMinute: state.skipTimestamps.filter((t) => now - t < 60000).length,
        messagesLastMinute: state.messageTimestamps.length
      });
      if (behaviour.delta > 0) await applyRisk(state.actor, behaviour.delta, behaviour.severity, behaviour.kind);

      if ((imageUrl || attachment) && riskState(state.actor.riskScore).restrictEscalations) {
        socket.emit(EVENTS.chatError, { message: "That file could not be sent right now." });
        return;
      }

      const effect = ["confetti","hearts","fire","shake","ink"].includes(payload?.effect ?? "") ? payload!.effect! : null;
      const message = await store.addMessage({
        conversationId: room.conversationId, roomId: room.id,
        senderActorId: actor.id, text: text || null, imageUrl,
        clientMsgId: asString(payload?.clientMsgId, 80) || undefined,
        type: location ? "location" : attachment ? attachment.kind : imageUrl ? "image" : "text",
        attachment, location, effect, senderAlias: state.actor.profile.alias,
        replyToId: asString(payload?.replyToId, 80) || undefined
      });
      const delivered = { ...message, status: "delivered" as const, effect, senderAlias: state.actor.profile.alias };
      emitRoom(room, EVENTS.chatMessage, delivered);
      observeMessage(room, delivered);
      if (room.group) room.group.lastActivity = Date.now();
      if (effect && effect !== "ink") emitRoom(room, EVENTS.funBurst, { roomId: room.id, effect, fromActorId: actor.id });
      if (room.vanishing) {
        const mid = delivered.id;
        setTimeout(() => { emitRoom(room, EVENTS.chatDeleted, { messageId: mid, roomId: room.id, scope: "everyone", deletedAt: new Date().toISOString() }); }, 60000).unref?.();
      }
      if (room.kind === "group" && room.group && text) {
        const bots = [...room.group.bots.values()];
        if (bots.length && Math.random() < 0.85) {
          const { persona, memory } = bots[Math.floor(Math.random() * bots.length)];
          const reply = botReply(persona, text, memory, {});
          botTimer(room, botTypingDelayMs(reply.texts[0] ?? ""), () => {
            if (!rooms.has(room.id)) return;
            void (async () => {
              for (const t2 of reply.texts.slice(0, 2)) {
                const m = await store.addMessage({ conversationId: room.conversationId, roomId: room.id,
                  senderActorId: botActorId(persona.id), text: t2, imageUrl: null, type: "text", senderAlias: persona.alias });
                const d = { ...m, status: "delivered" as const, senderAlias: persona.alias };
                emitRoom(room, EVENTS.chatMessage, d); observeMessage(room, d);
              }
            })();
          });
          botFunChance(room, text);
        }
      }
      if (room.botPersona) {
        if (text) { scheduleBotReply(room, text); botFunChance(room, text); }
        else if (attachment || imageUrl) {
          botSay(room, ["I can't view photos or files — AI companion limits. Describe it to me though, I'm a great listener."]);
          armBotIdle(room);
        } else if (location) {
          botSay(room, ["Location noted, friend. I live in the chat, but I appreciate the trust."]);
          armBotIdle(room);
        }
      }
    });

    on(EVENTS.chatTyping, 180, 60000, (payload: { roomId?: string; typing?: boolean; preview?: string }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      if (hidesTyping(stealthOf(actor.id))) return; // Stealth: no typing signal leaves the server
      emitRoom(room, EVENTS.chatTypingRelay, { roomId: room.id, typing: Boolean(payload?.typing), actorId: actor.id, alias: state.actor.profile.alias, preview: asString(payload?.preview, 120) || undefined }, actor.id);
    });

    on(EVENTS.chatRead, 180, 60000, async (payload: { roomId?: string }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      await store.markRead(room.conversationId, actor.id);
      if (hidesRead(stealthOf(actor.id))) return; // Stealth: read receipt never relayed
      emitRoom(room, EVENTS.chatReadRelay, { roomId: room.id, readerActorId: actor.id }, actor.id);
    });

    on(EVENTS.friendRequest, 20, 600000, async (payload: { targetActorId?: string }) => {
      const room = currentRoom();
      const targetActorId = payload?.targetActorId || (room ? otherActorId(room) : "");
      if (!targetActorId || targetActorId === actor.id) return;
      if (riskState(state.actor.riskScore).restrictEscalations) {
        socket.emit(EVENTS.chatError, { message: "Friend requests are unavailable right now." });
        return;
      }
      if (await store.areFriends(actor.id, targetActorId)) {
        socket.emit(EVENTS.friendUpdated, { actorId: targetActorId, status: "friends" });
        return;
      }
      const request = await store.createFriendRequest(actor.id, targetActorId);
      const persona = personaForActorId(targetActorId);
      if (persona) {
        // AI companions accept instantly and say so in the thread.
        await store.ensureActor(targetActorId, botProfile(persona));
        await store.respondFriendRequest(request.id, true);
        socket.emit(EVENTS.friendUpdated, { actorId: targetActorId, status: "friends", requestId: request.id });
        await pushFriendsState(actor.id);
        const room = currentRoom();
        if (room && room.botPersona?.id === persona.id && room.botMemory) {
          botSay(room, [botFriendAccept(persona, room.botMemory)]);
        }
        return;
      }
      socket.emit(EVENTS.friendUpdated, { actorId: targetActorId, status: "requested", requestId: request.id });
      emitToActor(targetActorId, EVENTS.friendRequestReceived, request);
      await pushFriendsState(targetActorId);
    });

    on(EVENTS.friendRespond, 30, 600000, async (payload: { requestId?: string; accept?: boolean }) => {
      if (!payload?.requestId) return;
      const existing = await store.getFriendRequest(payload.requestId);
      if (!existing || existing.toActorId !== actor.id) return;
      const updated = await store.respondFriendRequest(payload.requestId, Boolean(payload.accept));
      if (!updated) return;
      const status = updated.status === "ACCEPTED" ? "friends" : "declined";
      emitToActor(updated.fromActorId, EVENTS.friendUpdated, { actorId: actor.id, status, requestId: updated.id });
      socket.emit(EVENTS.friendUpdated, { actorId: updated.fromActorId, status, requestId: updated.id });
      await Promise.all([pushFriendsState(actor.id), pushFriendsState(updated.fromActorId)]);
    });

    on(EVENTS.friendsList, 60, 60000, async () => {
      socket.emit(EVENTS.friendsState, await friendsState(actor.id));
    });

    on(EVENTS.friendOpen, 30, 60000, async (payload: { friendActorId?: string }) => {
      const friendActorId = payload?.friendActorId ?? "";
      if (!friendActorId || !(await store.areFriends(actor.id, friendActorId))) {
        socket.emit(EVENTS.chatError, { message: "That friend thread is unavailable." });
        return;
      }
      const friend = await store.getActor(friendActorId);
      if (!friend) return;
      removeFromQueue(actor.id);
      const previous = currentRoom();
      if (previous) endRoom(previous, [otherActorId(previous)], "ended");
      const conversationId = await store.getOrCreateConversation("FRIEND", actor.id, friendActorId);
      const persona = personaForActorId(friendActorId);
      const room: Room = {
        id: newId("room"), kind: "friend", conversationId, actorIds: [actor.id, friendActorId],
        ...(persona ? { botPersona: persona, botMemory: newBotMemory(), botTimers: new Set<ReturnType<typeof setTimeout>>() } : {})
      };
      rooms.set(room.id, room);
      registerRoom(room, [state.actor.profile.alias, friend.profile.alias]);
      state.roomId = room.id;
      socket.join(room.id);
      const history = await store.listMessages(conversationId, room.id, 100, actor.id);
      socket.emit(EVENTS.matchFound, {
        roomId: room.id, conversationId, kind: room.kind,
        partner: partnerView(friend), iceServers: getIceServers(actor.id), history
      });
      if (persona && room.botMemory) {
        if (history.length === 0) {
          await sendBotMessage(room, disclosureLine(persona), "system");
          botSay(room, [botOpener(persona, room.botMemory)]);
        } else {
          botSay(room, [`Back again${room.botMemory.userName ? `, ${room.botMemory.userName}` : ""}? Good. I missed our chats — what's new?`]);
        }
        armBotIdle(room);
      }
      // If the friend is online, put them in the same room so replies flow live.
      for (const socketId of socketsByActor.get(friendActorId) ?? []) {
        const friendState = stateBySocket.get(socketId);
        if (friendState && !friendState.roomId) {
          friendState.roomId = room.id;
          io.sockets.sockets.get(socketId)?.join(room.id);
          io.to(socketId).emit(EVENTS.matchFound, {
            roomId: room.id, conversationId, kind: room.kind,
            partner: partnerView(state.actor), iceServers: getIceServers(friendActorId), history
          });
        }
      }
    });

    const roomForMessage = async (messageId: string) => {
      const message = await store.getMessage(messageId, state.roomId ?? "", actor.id);
      if (!message) return null;
      const room = [...rooms.values()].find((r) => r.conversationId === message.conversationId && r.actorIds.includes(actor.id));
      return room ? { message, room } : null;
    };
    const riskGate = async (text: string, room: Room): Promise<boolean> => {
      const assessment = assessMessage(text, state.actor.profile.age);
      if (assessment.severity === 3) {
        await applyRisk(state.actor, assessment.delta, assessment.severity, assessment.kind);
        endRoom(room, room.actorIds, "ended");
        return false;
      }
      if (assessment.delta > 0) await applyRisk(state.actor, assessment.delta, assessment.severity, assessment.kind);
      return true;
    };

    on(EVENTS.chatEdit, 30, 60000, async (payload: { messageId?: string; text?: string }) => {
      const messageId = asString(payload?.messageId, 80);
      const text = asString(payload?.text, 2000).trim();
      if (!messageId || !text) return;
      const found = await roomForMessage(messageId);
      if (!found) return;
      if (!(await riskGate(text, found.room))) return;
      const edited = await store.editMessage(messageId, actor.id, text);
      if (!edited) { socket.emit(EVENTS.chatError, { message: "That message can no longer be edited." }); return; }
      const out = { ...edited, roomId: found.room.id };
      socket.emit(EVENTS.chatEdited, out);
      emitRoom(found.room, EVENTS.chatEdited, out, actor.id);
    });

    on(EVENTS.chatDelete, 30, 60000, async (payload: { messageId?: string; scope?: string }) => {
      const messageId = asString(payload?.messageId, 80);
      if (!messageId) return;
      const found = await roomForMessage(messageId);
      if (!found) return;
      const scope = payload?.scope === "me" ? "me" : "everyone";
      const deleted = await store.deleteMessage(messageId, actor.id, scope);
      if (!deleted) { socket.emit(EVENTS.chatError, { message: "That message cannot be deleted." }); return; }
      const out = { messageId, roomId: found.room.id, scope, deletedAt: deleted.deletedAt ?? null };
      socket.emit(EVENTS.chatDeleted, out);
      if (scope === "everyone") emitRoom(found.room, EVENTS.chatDeleted, out, actor.id);
    });

    on(EVENTS.chatReact, 60, 60000, async (payload: { messageId?: string; emoji?: string }) => {
      const messageId = asString(payload?.messageId, 80);
      const emoji = asString(payload?.emoji, 8);
      if (!messageId || !ALLOWED_REACTIONS.has(emoji)) return;
      const found = await roomForMessage(messageId);
      if (!found) return;
      const reactions = await store.reactMessage(messageId, actor.id, emoji);
      if (!reactions) return;
      const out = { messageId, roomId: found.room.id, reactions };
      socket.emit(EVENTS.chatReaction, out);
      emitRoom(found.room, EVENTS.chatReaction, out, actor.id);
    });

    on(EVENTS.chatStar, 60, 60000, async (payload: { messageId?: string }) => {
      const messageId = asString(payload?.messageId, 80);
      if (!messageId) return;
      const starred = await store.toggleStar(messageId, actor.id);
      socket.emit(EVENTS.conversationUpdated, { messageId, starredByMe: starred });
    });

    on(EVENTS.chatPin, 30, 60000, async (payload: { messageId?: string }) => {
      const messageId = asString(payload?.messageId, 80);
      const room = currentRoom();
      if (!messageId || !room) return;
      const result = await store.togglePin(room.conversationId, messageId, actor.id);
      if (!result) { socket.emit(EVENTS.chatError, { message: "You can pin up to 3 messages." }); return; }
      const out = { messageId, roomId: room.id, pinned: result.pinned, pinCount: result.pinCount };
      socket.emit(EVENTS.chatPinned, out);
      emitToActor(otherActorId(room), EVENTS.chatPinned, out);
    });

    on(EVENTS.chatForward, 30, 60000, async (payload: { messageId?: string; targetActorId?: string }) => {
      const messageId = asString(payload?.messageId, 80);
      const targetActorId = asString(payload?.targetActorId, 80);
      if (!messageId || !targetActorId) return;
      // Forwarding is friend-only (stranger content must not be redistributed).
      if (!(await store.areFriends(actor.id, targetActorId))) {
        socket.emit(EVENTS.chatError, { message: "You can only forward to friends." });
        return;
      }
      const source = await store.getMessage(messageId, "", actor.id);
      if (!source || source.deletedAt) return;
      const conversationId = await store.getOrCreateConversation("FRIEND", actor.id, targetActorId);
      const room = currentRoom();
      if (source.text && room && !(await riskGate(source.text, room))) return;
      const forwarded = await store.addMessage({
        conversationId, roomId: room?.id ?? "", senderActorId: actor.id,
        text: source.text, imageUrl: source.imageUrl, type: source.type,
        attachment: source.attachment ?? null, forwarded: true
      });
      emitToActor(targetActorId, EVENTS.chatMessage, { ...forwarded, status: "delivered" as const });
      socket.emit(EVENTS.conversationUpdated, { forwardedTo: targetActorId, messageId: forwarded.id });
    });

    on(EVENTS.chatHistory, 60, 60000, async (payload: { roomId?: string; cursor?: string; limit?: number; query?: string }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      const limit = Math.min(100, Math.max(1, Number(payload?.limit ?? 50) || 50));
      if (payload?.query) {
        const results = await store.searchMessages(room.conversationId, room.id, asString(payload.query, 100), limit);
        socket.emit(EVENTS.chatHistoryResult, { roomId: room.id, messages: results, nextCursor: null, query: payload.query });
        return;
      }
      const page = await store.historyCursor(room.conversationId, room.id, asString(payload?.cursor, 80) || null, limit, actor.id);
      socket.emit(EVENTS.chatHistoryResult, { roomId: room.id, messages: page.messages, nextCursor: page.nextCursor });
    });

    on(EVENTS.chatRecording, 60, 60000, (payload: { roomId?: string; recording?: boolean }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      emitToActor(otherActorId(room), EVENTS.chatRecordingRelay, { roomId: room.id, recording: Boolean(payload?.recording) });
    });

    on(EVENTS.conversationMute, 30, 60000, async (payload: { roomId?: string; muted?: boolean }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      await store.setMuted(room.conversationId, actor.id, Boolean(payload?.muted));
      socket.emit(EVENTS.conversationUpdated, { roomId: room.id, muted: Boolean(payload?.muted) });
    });

    on(EVENTS.conversationClear, 10, 60000, async (payload: { roomId?: string }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      await store.clearConversation(room.conversationId, actor.id);
      socket.emit(EVENTS.conversationUpdated, { roomId: room.id, cleared: true });
    });

    const relayCall = (event: string) => (raw: unknown) => {
      try {
        if (!socketRateLimit(state.rateState, event, 240, 60000)) return;
        const payload = isRecord(raw) ? raw : {};
        const room = typeof payload.roomId === "string" ? rooms.get(payload.roomId) : currentRoom();
        if (!room || !room.actorIds.includes(actor.id)) return;
        // Whitelisted fields only — never spread client payloads.
        const out: Record<string, unknown> = { roomId: room.id, fromActorId: actor.id };
        if (isRecord(payload.sdp) && typeof payload.sdp.type === "string" && typeof payload.sdp.sdp === "string") {
          out.sdp = { type: payload.sdp.type, sdp: payload.sdp.sdp.slice(0, 20000) };
        }
        if (isRecord(payload.candidate)) out.candidate = payload.candidate;
        if (payload.mediaType === "audio" || payload.mediaType === "video") out.mediaType = payload.mediaType;
        const view = registry.rooms.get(room.id);
        if (view) view.inCall = event !== EVENTS.callEnded && event !== EVENTS.callDeclined;
        emitToActor(otherActorId(room), event, out);
      } catch (error) {
        logger.error("call_relay_failed", { event, message: error instanceof Error ? error.message : "unknown" });
      }
    };

    on(EVENTS.callInvite, 20, 60000, (payload: { roomId?: string; mediaType?: string }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      if (room.kind === "group") {
        socket.emit(EVENTS.chatError, { message: "Video calls are 1-on-1 — break out with a friend first." });
        return;
      }
      if (room.botPersona && room.botMemory) {
        socket.emit(EVENTS.callDeclined, { roomId: room.id, fromActorId: botActorId(room.botPersona.id) });
        botSay(room, [botCallDecline(room.botPersona, room.botMemory)]);
        return;
      }
      const view = registry.rooms.get(room.id);
      if (view) view.inCall = true;
      emitToActor(otherActorId(room), EVENTS.callIncoming, {
        roomId: room.id, fromActorId: actor.id, fromAlias: state.actor.profile.alias,
        mediaType: payload?.mediaType === "audio" ? "audio" : "video"
      });
    });
    socket.on(EVENTS.callAccept, relayCall(EVENTS.callAccepted));
    socket.on(EVENTS.callDecline, relayCall(EVENTS.callDeclined));
    socket.on(EVENTS.callEnd, relayCall(EVENTS.callEnded));
    socket.on(EVENTS.webrtcOffer, relayCall(EVENTS.webrtcOffer));
    socket.on(EVENTS.webrtcAnswer, relayCall(EVENTS.webrtcAnswer));
    socket.on(EVENTS.webrtcIce, relayCall(EVENTS.webrtcIce));

    // ---------- Fun pack handlers ----------
    const funRoom = (roomId?: string) => {
      const room = roomId ? rooms.get(roomId) : currentRoom();
      return room && room.actorIds.includes(actor.id) ? room : null;
    };
    const botReactToFun = (room: Room, kind: string) => {
      const personas = room.group ? [...room.group.bots.values()] :
        room.botPersona && room.botMemory ? [{ persona: room.botPersona, memory: room.botMemory }] : [];
      if (!personas.length) return;
      const { persona } = personas[Math.floor(Math.random() * personas.length)];
      if (Math.random() < 0.6) {
        botTimer(room, 1200 + Math.random() * 1800, () => {
          if (!rooms.has(room.id)) return;
          const lines = kind === "sticker"
            ? ["HA, that sticker is perfect 😂", "Okay that one got me", "Saving that energy for later"]
            : kind === "gif" ? ["That GIF is exactly my mood", "lol accurate", "You have elite GIF taste"]
            : kind === "sound" ? ["I felt that sound in my soul", "Again. Louder. 😂"]
            : ["Love this energy", "Okay, now we're talking"];
          void (async () => {
            const m = await store.addMessage({ conversationId: room.conversationId, roomId: room.id,
              senderActorId: botActorId(persona.id), text: lines[Math.floor(Math.random() * lines.length)],
              imageUrl: null, type: "text", senderAlias: persona.alias });
            const d = { ...m, status: "delivered" as const, senderAlias: persona.alias };
            emitRoom(room, EVENTS.chatMessage, d); observeMessage(room, d);
          })();
        });
      }
    };

    on(EVENTS.funSend, 60, 60000, async (payload: { roomId?: string; kind?: string; data?: Record<string, unknown> }) => {
      const room = funRoom(payload?.roomId);
      if (!room) { socket.emit(EVENTS.chatError, { message: "No active chat." }); return; }
      const kind = asString(payload?.kind, 20);
      const data = isRecord(payload?.data) ? payload.data : {};
      if (room.kind === "group" && room.group && Date.now() - (room.group.memberSince.get(actor.id) ?? 0) < 30000 &&
          !["sticker", "gif", "sound", "poll", "game"].includes(kind)) {
        socket.emit(EVENTS.chatError, { message: "New here — that unlocks after 30 seconds." }); return;
      }
      if (kind === "theme") {
        const theme = asString(data.theme, 24);
        if (!["classic","sunset","ocean","mint","grape","midnight"].includes(theme)) return;
        room.theme = theme;
        emitRoom(room, EVENTS.funUpdate, { roomId: room.id, theme });
        await sendSystemLine(room, `🎨 ${state.actor.profile.alias} set the chat theme`);
        return;
      }
      if (kind === "vanishing") {
        room.vanishing = Boolean(data.on);
        emitRoom(room, EVENTS.funUpdate, { roomId: room.id, vanishing: room.vanishing });
        await sendSystemLine(room, room.vanishing ? "👻 Vanishing mode on — messages disappear after 60s" : "Vanishing mode off");
        return;
      }
      if (kind === "sticker" || kind === "gif" || kind === "sound") {
        const clean: Record<string, unknown> = { kind };
        for (const k of ["stickerId","pack","emoji","label","anim","bg","gifId","title","scene","gradient","soundId"]) {
          if (typeof data[k] === "string") clean[k] = (data[k] as string).slice(0, 300);
        }
        await sendFunMessage(room, actor.id, state.actor.profile.alias, kind as MessageType, clean);
        botReactToFun(room, kind);
        return;
      }
      if (kind === "poll") {
        const question = asString(data.question, 160).trim();
        const options = Array.isArray(data.options) ? data.options.map((o) => asString(o, 60).trim()).filter(Boolean).slice(0, 4) : [];
        if (!question || options.length < 2) { socket.emit(EVENTS.chatError, { message: "Poll needs a question and 2+ options." }); return; }
        const pollId = newId("poll");
        const msg = await sendFunMessage(room, actor.id, state.actor.profile.alias, "poll",
          { kind: "poll", pollId, question, options, votes: {} }, question);
        // Bots vote shortly after.
        const personas = room.group ? [...room.group.bots.values()] :
          room.botPersona ? [{ persona: room.botPersona, memory: room.botMemory! }] : [];
        personas.forEach(({ persona }, i) => {
          botTimer(room, 1500 + i * 1200, () => {
            const cur = room.funMessages?.get(msg.id); if (!cur || !rooms.has(room.id)) return;
            const votes = { ...((cur.payload?.votes as Record<string, string[]>) ?? {}) };
            const idx = String(Math.floor(Math.random() * options.length));
            votes[idx] = [...new Set([...(votes[idx] ?? []), botActorId(persona.id)])];
            cur.payload = { ...cur.payload, votes };
            emitRoom(room, EVENTS.funUpdate, { roomId: room.id, message: cur });
          });
        });
        return;
      }
      if (kind === "rps") {
        const gameId = newId("rps");
        const players: Record<string, { alias: string; pick?: string }> = { [actor.id]: { alias: state.actor.profile.alias } };
        await sendFunMessage(room, actor.id, state.actor.profile.alias, "game",
          { kind: "game", gameId, game: "rps", state: "invited", players, score: {} }, "Rock Paper Scissors challenge");
        const personas = room.group ? [...room.group.bots.values()] :
          room.botPersona ? [{ persona: room.botPersona, memory: room.botMemory! }] : [];
        if (personas.length) {
          const { persona } = personas[0];
          botTimer(room, 1600, () => {
            const cur = [...(room.funMessages?.values() ?? [])].find((m) => m.payload?.gameId === gameId);
            if (!cur || !rooms.has(room.id)) return;
            const pl = { ...((cur.payload?.players as Record<string, { alias: string; pick?: string }>) ?? {}) };
            pl[botActorId(persona.id)] = { alias: persona.alias, pick: ["rock","paper","scissors"][Math.floor(Math.random() * 3)] };
            cur.payload = { ...cur.payload, players: pl, state: "playing" };
            emitRoom(room, EVENTS.funUpdate, { roomId: room.id, message: cur });
          });
        }
        return;
      }
      if (kind === "thisorthat") {
        const tot = THIS_OR_THAT[Math.floor(Math.random() * THIS_OR_THAT.length)];
        if (!tot) return;
        const pollId = newId("poll");
        await sendFunMessage(room, actor.id, state.actor.profile.alias, "poll",
          { kind: "poll", pollId, question: "This or that?", options: [tot.a, tot.b], votes: {} }, "This or that?");
        return;
      }
    });

    on(EVENTS.funPollVote, 60, 60000, (payload: { roomId?: string; messageId?: string; optionIndex?: number }) => {
      const room = funRoom(payload?.roomId); if (!room) return;
      const msg = room.funMessages?.get(asString(payload?.messageId, 80)); if (!msg || msg.type !== "poll") return;
      const options = (msg.payload?.options as string[]) ?? [];
      const idx = Number(payload?.optionIndex);
      if (!Number.isInteger(idx) || idx < 0 || idx >= options.length) return;
      const votes: Record<string, string[]> = { ...((msg.payload?.votes as Record<string, string[]>) ?? {}) };
      for (const k of Object.keys(votes)) votes[k] = votes[k].filter((id) => id !== actor.id);
      votes[String(idx)] = [...(votes[String(idx)] ?? []), actor.id];
      msg.payload = { ...msg.payload, votes };
      emitRoom(room, EVENTS.funUpdate, { roomId: room.id, message: msg });
    });

    on(EVENTS.funRpsPick, 60, 60000, (payload: { roomId?: string; messageId?: string; pick?: string }) => {
      const room = funRoom(payload?.roomId); if (!room) return;
      const msg = room.funMessages?.get(asString(payload?.messageId, 80)); if (!msg || msg.type !== "game") return;
      const pick = asString(payload?.pick, 12);
      if (!["rock","paper","scissors"].includes(pick)) return;
      const players: Record<string, { alias: string; pick?: string }> = { ...((msg.payload?.players as Record<string, { alias: string; pick?: string }>) ?? {}) };
      if (!players[actor.id]) {
        if (Object.keys(players).length >= 2) return;
        players[actor.id] = { alias: state.actor.profile.alias };
      }
      players[actor.id] = { ...players[actor.id], pick };
      const entries = Object.entries(players);
      let state2 = "playing"; let winner: string | null | undefined;
      const score: Record<string, number> = { ...((msg.payload?.score as Record<string, number>) ?? {}) };
      if (entries.length >= 2 && entries.every(([, v]) => v.pick)) {
        const [[idA, a], [idB, b]] = entries;
        const beats: Record<string, string> = { rock: "scissors", paper: "rock", scissors: "paper" };
        winner = a.pick === b.pick ? null : beats[a.pick!] === b.pick ? idA : idB;
        if (winner) score[winner] = (score[winner] ?? 0) + 1;
        state2 = "done";
      }
      msg.payload = { ...msg.payload, players, state: state2, winner, score };
      emitRoom(room, EVENTS.funUpdate, { roomId: room.id, message: msg });
      if (state2 === "done") {
        emitRoom(room, EVENTS.funBurst, { roomId: room.id, effect: winner ? "confetti" : "hearts", fromActorId: actor.id });
      }
    });

    on(EVENTS.funPromptNew, 30, 60000, async (payload: { roomId?: string }) => {
      const room = funRoom(payload?.roomId); if (!room) return;
      await dropIcebreaker(room);
    });

    on(EVENTS.funEffect, 60, 60000, (payload: { roomId?: string; effect?: string }) => {
      const room = funRoom(payload?.roomId); if (!room) return;
      const effect = ["confetti","hearts","fire","shake","ink"].includes(payload?.effect ?? "") ? payload!.effect! : "hearts";
      emitRoom(room, EVENTS.funBurst, { roomId: room.id, effect, fromActorId: actor.id });
    });

    // ---------- Group handlers ----------
    on(EVENTS.groupCreate, 10, 60000, async (payload: { name?: string; topic?: string; open?: boolean; profile?: Partial<Profile>; ageAttested?: boolean }) => {
      if (payload?.ageAttested !== true) { socket.emit(EVENTS.chatError, { message: "Confirm you're 18 or older to chat." }); return; }
      if (payload?.profile) { const pr = sanitizeProfile(payload.profile, state.actor.profile.alias); registerStealth(state.actor, pr); await store.updateProfile(actor.id, pr); state.actor.profile = pr; }
      const prev = currentRoom();
      if (prev?.kind === "group") leaveGroup(prev, actor.id);
      else if (prev) endRoom(prev, [otherActorId(prev)], "ended");
      removeFromQueue(actor.id);
      const room = await createGroupRoom(state.actor, asString(payload?.name, 48), asString(payload?.topic, 80), payload?.open !== false, 3);
      await joinGroup(room, state.actor, false);
      await sendSystemLine(room, "✦ AI companions are in this room to keep it alive — real people can drop in anytime.");
      void dropIcebreaker(room);
    });

    on(EVENTS.groupPullRandom, 20, 60000, async (payload: { roomId?: string }) => {
      const room = funRoom(payload?.roomId);
      if (!room?.group) return;
      if (room.actorIds.length >= GROUP_CAP) { socket.emit(EVENTS.chatError, { message: "Room is full (6)." }); return; }
      room.group.open = true;
      const seeker = queue.find((e) => e.actorId !== actor.id && !room.actorIds.includes(e.actorId) &&
        !room.actorIds.some((id) => e.blockedActorIds.has(id)));
      if (seeker) {
        const guest = await store.getActor(seeker.actorId);
        if (guest) { removeFromQueue(seeker.actorId); await joinGroup(room, guest); return; }
      }
      const config = await botConfig();
      if (config.enabled) {
        const blocked = await store.listBlockedIds(actor.id);
        const persona = pickBot({ minAge: 18, maxAge: 99, gender: "ANY", country: "", city: "", smartWiden: true },
          new Set([...blocked, ...room.actorIds]), []);
        if (persona) {
          const bot = await store.ensureActor(botActorId(persona.id), botProfile(persona));
          room.actorIds.push(bot.id);
          room.group.bots.set(bot.id, { persona, memory: newBotMemory() });
          room.group.memberActors.set(bot.id, bot);
          room.group.memberSince.set(bot.id, Date.now() - 60000);
          emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
          await sendSystemLine(room, `${persona.alias} ✦ AI companion dropped in 👋`);
          return;
        }
      }
      socket.emit(EVENTS.chatError, { message: "Door is open — next random will drop in." });
      emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
    });

    on(EVENTS.groupToggleOpen, 30, 60000, (payload: { roomId?: string; open?: boolean }) => {
      const room = funRoom(payload?.roomId); if (!room?.group) return;
      room.group.open = Boolean(payload?.open);
      emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
    });

    on(EVENTS.groupVoteKick, 30, 60000, (payload: { roomId?: string; targetActorId?: string }) => {
      const room = funRoom(payload?.roomId); if (!room?.group) return;
      const target = asString(payload?.targetActorId, 80);
      if (!target || target === actor.id || !room.actorIds.includes(target)) return;
      if (!room.group.kickVotes.has(target)) room.group.kickVotes.set(target, new Set());
      room.group.kickVotes.get(target)!.add(actor.id);
      const humans = room.actorIds.filter((id) => !isBotActorId(id));
      const needed = Math.max(1, Math.ceil((humans.length - 1) / 2));
      const votes = room.group.kickVotes.get(target)!.size;
      if (votes >= needed) {
        room.group.kickVotes.delete(target);
        if (isBotActorId(target)) {
          room.actorIds = room.actorIds.filter((id) => id !== target);
          room.group.bots.delete(target); room.group.memberActors.delete(target);
          emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
          void sendSystemLine(room, "Someone got tossed out the window 🪟");
        } else {
          emitToActor(target, EVENTS.matchEnded, { roomId: room.id, reason: "ended", message: "Chat ended" });
          leaveGroup(room, target, "kicked");
        }
      } else {
        void sendSystemLine(room, `Vote to kick: ${votes}/${needed}`);
      }
    });

    on(EVENTS.groupSave, 10, 60000, async (payload: { roomId?: string }) => {
      const room = funRoom(payload?.roomId); if (!room?.group) return;
      room.group.saved = true; room.group.open = false;
      // Persist as friendships between human members so the squad can reform.
      const humans = room.actorIds.filter((id) => !isBotActorId(id));
      for (const other of humans) if (other !== actor.id) await store.addFriendship(actor.id, other).catch(() => undefined);
      emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
      await sendSystemLine(room, "Squad saved 💾 — you're friends now, door closed to randoms.");
      await pushFriendsState(actor.id);
    });


    on(EVENTS.skipReason, 30, 60000, async (payload: { targetActorId?: string; reason?: string }) => {
      const target = asString(payload?.targetActorId, 80);
      const reason = asString(payload?.reason, 24);
      if (!target || !["vibe-off","boring","bot-spam","creep"].includes(reason)) return;
      await store.addReport(actor.id, target, `skip-reason:${reason}`).catch(() => undefined);
      if ((reason === "creep" || reason === "bot-spam") && !isBotActorId(target)) {
        const t = await store.getActor(target);
        if (t) await applyRisk(t, 5, 1, `skip-${reason}`);
        karmaByActor.set(target, (karmaByActor.get(target) ?? 0) - 1);
      }
    });

    on(EVENTS.vibeTag, 30, 60000, (payload: { targetActorId?: string; tag?: string }) => {
      const target = asString(payload?.targetActorId, 80);
      const tag = asString(payload?.tag, 24);
      if (!target || !["funny","good-listener","chaos","kind"].includes(tag)) return;
      const tags = vibeTagsByActor.get(target) ?? {};
      tags[tag] = (tags[tag] ?? 0) + 1;
      vibeTagsByActor.set(target, tags);
      karmaByActor.set(target, (karmaByActor.get(target) ?? 0) + 1);
      emitToActor(target, EVENTS.funUpdate, { karma: karmaByActor.get(target), vibeTags: tags });
    });

    on(EVENTS.undoNext, 5, 60000, async () => {
      if (undoUsedByActor.has(actor.id)) { socket.emit(EVENTS.chatError, { message: "Undo Next already used this session." }); return; }
      const last = lastPairByActor.get(actor.id);
      if (!last || Date.now() - last.at > 120000) { socket.emit(EVENTS.chatError, { message: "No recent chat to undo." }); return; }
      const partnerId = last.partnerId;
      const partnerBusy = [...rooms.values()].some((r) => r.actorIds.includes(partnerId) && !isBotActorId(partnerId));
      const partnerOnline = isBotActorId(partnerId) || (socketsByActor.get(partnerId)?.size ?? 0) > 0;
      if (partnerBusy || !partnerOnline) { socket.emit(EVENTS.chatError, { message: "They've already matched with someone else." }); return; }
      undoUsedByActor.add(actor.id);
      removeFromQueue(actor.id); removeFromQueue(partnerId);
      const [me, partner] = await Promise.all([store.getActor(actor.id), store.getActor(partnerId)]);
      if (!me || !partner) return;
      const persona = personaForActorId(partnerId);
      const conversationId = await store.getOrCreateConversation("EPHEMERAL", me.id, partner.id);
      const room: Room = { id: newId("room"), kind: "stranger", conversationId, actorIds: [me.id, partner.id],
        ...(persona ? { botPersona: persona, botMemory: newBotMemory(), botTimers: new Set<ReturnType<typeof setTimeout>>() } : {}) };
      rooms.set(room.id, room); matchesTotal++;
      registerRoom(room, [me.profile.alias, partner.profile.alias]);
      for (const [self, other] of [[me, partner], [partner, me]] as const) {
        for (const socketId of socketsByActor.get(self.id) ?? []) {
          const st = stateBySocket.get(socketId); if (st) st.roomId = room.id;
          io.sockets.sockets.get(socketId)?.join(room.id);
        }
        if (!isBotActorId(self.id)) emitToActor(self.id, EVENTS.matchFound, { roomId: room.id, conversationId,
          kind: "stranger", partner: partnerView(other), iceServers: getIceServers(self.id), history: [] });
      }
      await sendSystemLine(room, "↩️ Undo Next — you're back together!");
      if (persona && room.botMemory) botSay(room, ["You came back! Okay, I'm flattered. Where were we?"]);
    });

    on(EVENTS.reportSubmit, 10, 600000, async (payload: { targetActorId?: string; reason?: string }) => {
      const room = currentRoom();
      const targetActorId = payload?.targetActorId || (room ? otherActorId(room) : "");
      if (!targetActorId) return;
      const inRoomTogether = Boolean(room && room.actorIds.includes(targetActorId));
      await store.addReport(actor.id, targetActorId, String(payload?.reason ?? "reported").slice(0, 500));
      if (inRoomTogether) {
        const target = await store.getActor(targetActorId);
        if (target) await applyRisk(target, 10, 1, "user-report");
      }
      if (room?.kind === "group") leaveGroup(room, actor.id);
      else if (room) endRoom(room, room.actorIds, "ended");
      socket.emit(EVENTS.matchEnded, { roomId: room?.id ?? null, reason: "ended", message: "Chat ended" });
    });

    on(EVENTS.blockUser, 30, 600000, async (payload: { targetActorId?: string }) => {
      const room = currentRoom();
      const targetActorId = payload?.targetActorId || (room ? otherActorId(room) : "");
      if (!targetActorId) return;
      await store.addBlock(actor.id, targetActorId);
      removeFromQueue(targetActorId);
      if (room?.kind === "group") leaveGroup(room, actor.id);
      else if (room) endRoom(room, room.actorIds, "ended");
      socket.emit(EVENTS.matchEnded, { roomId: room?.id ?? null, reason: "ended", message: "Chat ended" });
    });

    on(EVENTS.stealthUpdate, 30, 60000, async (payload: { profile?: Partial<Profile>; stealth?: Partial<StealthSettings> }) => {
      const fresh = await store.getActor(actor.id);
      if (fresh) state.actor = fresh;
      const profile = sanitizeProfile({ ...state.actor.profile, ...(payload?.profile ?? {}),
        stealth: sanitizeStealth(payload?.stealth ?? payload?.profile?.stealth) }, state.actor.profile.alias);
      const eff = registerStealth(state.actor, profile);
      state.actor.profile = profile;
      socket.emit(EVENTS.stealthState, { stealth: eff, tier: state.actor.tier,
        genderTrialRemaining: Math.max(0, 1 - genderTrialUsed(actor.id)),
        locationTrialRemaining: Math.max(0, 1 - locationTrialUsed(actor.id)) });
      // Refresh partner/friend views so toggles apply immediately.
      const room = currentRoom();
      if (room?.group) emitRoom(room, EVENTS.groupState, { roomId: room.id, group: groupInfo(room) });
      void store.listFriends(actor.id).then(async (friends) => {
        for (const friend of friends) {
          if (!eff.hideOnline) emitToActor(friend.actorId, EVENTS.presence, { actorId: actor.id, online: true });
          await pushFriendsState(friend.actorId);
        }
      }).catch(() => undefined);
    });


    on(EVENTS.boostActivate, 10, 60000, async (payload: { profile?: Partial<Profile> }) => {
      const fresh = await store.getActor(actor.id);
      if (fresh) state.actor = fresh;
      if (payload?.profile) {
        const profile = sanitizeProfile(payload.profile, state.actor.profile.alias);
        registerStealth(state.actor, profile);
        await store.updateProfile(actor.id, profile);
        state.actor.profile = profile;
      }
      const st = stealthOf(actor.id);
      if (st.hideOnline || st.ghostBrowse) {
        socket.emit(EVENTS.chatError, { message: "Stealth is on — turn off hide-online/ghost browse to use Boost. You can't be invisible and spotlighted at once." });
        socket.emit(EVENTS.boostState, await boostStateFor(state.actor));
        return;
      }
      if (boostActive(actor.id)) { socket.emit(EVENTS.boostState, await boostStateFor(state.actor)); return; }
      const cfg = await boostConfig();
      const usage = boostUsageByActor.get(actor.id) ?? { day: todayKey(), used: 0, lastFreeAt: null as number | null };
      if (usage.day !== todayKey()) { usage.day = todayKey(); usage.used = 0; }
      const allow = boostAllowance(state.actor.tier, usage.used, usage.lastFreeAt, Date.now(), cfg.proDaily, cfg.enabled);
      if (!allow.canBoost) {
        socket.emit(EVENTS.chatError, { message: allow.reason });
        socket.emit(EVENTS.boostState, await boostStateFor(state.actor));
        return;
      }
      if (state.actor.tier === "PRO") usage.used += 1; else usage.lastFreeAt = Date.now();
      boostUsageByActor.set(actor.id, usage);
      boostByActor.set(actor.id, { expiresAt: Date.now() + BOOST_DURATION_MS });
      // If already queued, upgrade that entry in place.
      const queued = queue.find((e) => e.actorId === actor.id);
      if (queued) queued.boosted = true;
      socket.emit(EVENTS.boostState, await boostStateFor(state.actor));
      socket.emit(EVENTS.spotlightState, { people: await spotlightFor(actor.id) });
      await tryMatch();
    });

    on(EVENTS.spotlightList, 30, 60000, async () => {
      socket.emit(EVENTS.spotlightState, { people: await spotlightFor(actor.id) });
      socket.emit(EVENTS.boostState, await boostStateFor(state.actor));
    });

    async function startInviteRoom(from: Actor, to: Actor) {
      removeFromQueue(from.id); removeFromQueue(to.id);
      recordMet(from.id, to.id);
      const persona = personaForActorId(to.id);
      const conversationId = await store.getOrCreateConversation("EPHEMERAL", from.id, to.id);
      const room: Room = { id: newId("room"), kind: "stranger", conversationId, actorIds: [from.id, to.id],
        ...(persona ? { botPersona: persona, botMemory: newBotMemory(), botTimers: new Set<ReturnType<typeof setTimeout>>() } : {}) };
      rooms.set(room.id, room); matchesTotal++;
      registerRoom(room, [from.profile.alias, to.profile.alias]);
      for (const [self, other] of [[from, to], [to, from]] as const) {
        for (const socketId of socketsByActor.get(self.id) ?? []) {
          const st2 = stateBySocket.get(socketId); if (st2) st2.roomId = room.id;
          io.sockets.sockets.get(socketId)?.join(room.id);
        }
        if (!isBotActorId(self.id)) emitToActor(self.id, EVENTS.matchFound, { roomId: room.id, conversationId,
          kind: "stranger", partner: partnerView(other), iceServers: getIceServers(self.id), history: [] });
      }
      if (persona && room.botMemory) {
        await sendBotMessage(room, disclosureLine(persona), "system");
        botSay(room, ["You asked for me again — I'm flattered. Where were we?"]);
        armBotIdle(room);
      }
    }

    async function inviteTarget(targetId: string, kind: "reconnect" | "spotlight") {
      const fresh = await store.getActor(actor.id);
      if (fresh) state.actor = fresh;
      if (!targetId || targetId === actor.id) return;
      if (kind === "reconnect" && !canInitiateReconnect(state.actor.tier)) {
        socket.emit(EVENTS.chatError, { message: "Reconnect is a Pro feature — chat again with people you met today, if they accept." });
        socket.emit(EVENTS.reconnectState, await reconnectStateFor(state.actor));
        return;
      }
      const blocked = await store.listBlockedIds(actor.id);
      if (blocked.has(targetId)) { socket.emit(EVENTS.chatError, { message: "That person isn't available." }); return; }
      const target = await store.getActor(targetId);
      if (!target) return;
      const theirBlocked = await store.listBlockedIds(targetId).catch(() => new Set<string>());
      if (theirBlocked.has(actor.id)) { socket.emit(EVENTS.chatError, { message: "That person isn't available." }); return; }
      if (kind === "reconnect") {
        const metAt = metByActor.get(actor.id)?.get(targetId);
        if (!metAt || Date.now() - metAt >= 24 * 60 * 60 * 1000) {
          socket.emit(EVENTS.chatError, { message: "Reconnect only works for people you met in the last 24 hours." }); return;
        }
        if (!isBotActorId(targetId) && (stealthOf(targetId).hideOnline || stealthOf(targetId).ghostBrowse)) {
          socket.emit(EVENTS.chatError, { message: "That person isn't available." }); return;
        }
      }
      if (kind === "spotlight" && !boostActive(targetId)) {
        socket.emit(EVENTS.chatError, { message: "Their Boost has ended — hit Next to meet someone new." });
        socket.emit(EVENTS.spotlightState, { people: await spotlightFor(actor.id) });
        return;
      }
      // Bots auto-accept (labelled AI, disclosed in-room).
      if (isBotActorId(targetId)) { await startInviteRoom(state.actor, target); return; }
      if ((socketsByActor.get(targetId)?.size ?? 0) === 0) {
        socket.emit(EVENTS.chatError, { message: "They're offline right now. Try again when they're back." }); return;
      }
      const busy = [...rooms.values()].some((r) => r.actorIds.includes(targetId));
      if (busy) { socket.emit(EVENTS.chatError, { message: "They're in a chat right now." }); return; }
      reconnectInvites.set(`${actor.id}->${targetId}`, { from: actor.id, at: Date.now(), kind });
      emitToActor(targetId, EVENTS.reconnectInvite, { fromActorId: actor.id,
        fromAlias: state.actor.profile.alias, kind });
      socket.emit(EVENTS.chatError, { message: kind === "spotlight"
        ? "Invite sent — if they accept, you'll be matched."
        : "Reconnect request sent — they choose whether to accept." });
    }

    on(EVENTS.reconnectList, 30, 60000, async () => {
      const fresh = await store.getActor(actor.id);
      if (fresh) state.actor = fresh;
      socket.emit(EVENTS.reconnectState, await reconnectStateFor(state.actor));
    });
    on(EVENTS.reconnectRequest, 20, 60000, async (payload: { targetActorId?: string }) => {
      await inviteTarget(asString(payload?.targetActorId, 80), "reconnect");
    });
    on(EVENTS.spotlightInvite, 20, 60000, async (payload: { targetActorId?: string }) => {
      await inviteTarget(asString(payload?.targetActorId, 80), "spotlight");
    });
    on(EVENTS.reconnectRespond, 20, 60000, async (payload: { fromActorId?: string; accept?: boolean }) => {
      const fromId = asString(payload?.fromActorId, 80);
      const key = `${fromId}->${actor.id}`;
      const invite = reconnectInvites.get(key);
      reconnectInvites.delete(key);
      if (!invite || Date.now() - invite.at > 5 * 60 * 1000) return;
      if (!payload?.accept) {
        emitToActor(fromId, EVENTS.chatError, { message: "They passed this time. Hit Next to meet someone new." });
        return;
      }
      const blocked = await store.listBlockedIds(actor.id);
      if (blocked.has(fromId)) return;
      const [from, me] = await Promise.all([store.getActor(fromId), store.getActor(actor.id)]);
      if (!from || !me) return;
      const room = currentRoom();
      if (room?.kind === "group") leaveGroup(room, actor.id);
      else if (room) endRoom(room, [otherActorId(room)], "ended");
      await startInviteRoom(from, me);
    });

    socket.on("disconnect", () => {
      socketsByActor.get(actor.id)?.delete(socket.id);
      const stillConnected = (socketsByActor.get(actor.id)?.size ?? 0) > 0;
      stateBySocket.delete(socket.id);
      if (stillConnected) return; // multi-tab: room + presence survive
      socketsByActor.delete(actor.id);
      removeFromQueue(actor.id);
      const room = currentRoom();
      if (room?.kind === "group") leaveGroup(room, actor.id);
      else if (room) endRoom(room, [otherActorId(room)], "ended");
      void store.listFriends(actor.id).then((friends) => {
        const hidden = stealthOf(actor.id).hideOnline;
        for (const friend of friends) {
          emitToActor(friend.actorId, EVENTS.presence, hidden
            ? { actorId: actor.id, online: false, presenceLabel: "recently" }
            : { actorId: actor.id, online: false, lastSeenAt: new Date().toISOString() });
        }
      }).catch(() => undefined);
    });
  });

  return io;
}
