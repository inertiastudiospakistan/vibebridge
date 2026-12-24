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
  sanitizeFilters, sanitizeProfile,
  type Attachment, type ChatMessage, type Filters, type MatchKind, type MessageType, type Profile, type PublicPartner
} from "../lib/types";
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
  actorIds: [string, string];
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

const globalForLive = globalThis as unknown as { vibebridgeLive?: LiveRegistry };
export function getLiveRegistry(): LiveRegistry | null {
  return globalForLive.vibebridgeLive ?? null;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const asString = (v: unknown, max = 200): string => (typeof v === "string" ? v.slice(0, max) : "");
const ALLOWED_REACTIONS = new Set(["❤️", "😂", "😮", "😢", "🙏", "👍", "🔥", "😍"]);

interface Room {
  id: string;
  kind: MatchKind;
  conversationId: string;
  actorIds: [string, string];
  /** Set when one side is a disclosed AI companion. */
  botPersona?: BotPersona;
  botMemory?: BotMemory;
  botTimers?: Set<ReturnType<typeof setTimeout>>;
  botIdleTimer?: ReturnType<typeof setTimeout>;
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
  globalForLive.vibebridgeLive = registry;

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

  function partnerView(actor: Actor): PublicPartner {
    const isBot = isBotActorId(actor.id);
    return {
      actorId: actor.id,
      alias: actor.profile.alias,
      age: actor.profile.age,
      gender: actor.profile.gender,
      country: actor.profile.country,
      city: actor.profile.city,
      tier: actor.tier,
      online: isBot || (socketsByActor.get(actor.id)?.size ?? 0) > 0,
      isBot
    };
  }

  function emitToActor(actorId: string, event: string, payload: unknown) {
    for (const socketId of socketsByActor.get(actorId) ?? []) {
      io.to(socketId).emit(event, payload);
    }
  }

  async function friendsState(actorId: string) {
    const [friends, requests] = await Promise.all([
      store.listFriends(actorId),
      store.listFriendRequests(actorId)
    ]);
    return {
      friends: friends.map((f) => ({
        actorId: f.actorId,
        alias: f.profile.alias,
        country: f.profile.country,
        city: f.profile.city,
        online: isBotActorId(f.actorId) || (socketsByActor.get(f.actorId)?.size ?? 0) > 0,
        isBot: isBotActorId(f.actorId)
      })),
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
    emitToActor(human.id, EVENTS.matchFound, {
      roomId: room.id, conversationId, kind: room.kind,
      partner: partnerView(bot), iceServers: getIceServers(human.id), history: []
    });
    // Disclosure first, then a personality opener.
    await sendBotMessage(room, disclosureLine(persona), "system");
    botSay(room, [botOpener(persona, room.botMemory!)]);
    armBotIdle(room);
    return true;
  }

  async function tryMatch() {
    for (const seeker of orderSeekers(queue)) {
      if (!queue.some((entry) => entry.actorId === seeker.actorId)) continue;
      const partner = findMatch(queue, seeker);
      if (!partner) continue;
      removeFromQueue(seeker.actorId);
      removeFromQueue(partner.actorId);
      const [actorA, actorB] = await Promise.all([store.getActor(seeker.actorId), store.getActor(partner.actorId)]);
      if (!actorA || !actorB) continue;
      const conversationId = await store.getOrCreateConversation("EPHEMERAL", actorA.id, actorB.id);
      const room: Room = { id: newId("room"), kind: "stranger", conversationId, actorIds: [actorA.id, actorB.id] };
      rooms.set(room.id, room);
      matchesTotal++;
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
    }
    // AI companion fill: humans who waited past the fill delay get a
    // disclosed bot match instead of an empty room. Humans always win —
    // this runs only after human-human matching above.
    const config = await botConfig();
    if (config.enabled) {
      for (const seeker of orderSeekers(queue)) {
        if (!queue.some((entry) => entry.actorId === seeker.actorId)) continue;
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
    void store.listFriends(actor.id).then((friends) => {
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

    on(EVENTS.queueJoin, 10, 60000, async (payload: { profile?: Partial<Profile>; filters?: Partial<Filters> }) => {
      const fresh = await store.getActor(actor.id);
      if (fresh) { state.actor = fresh; }
      if (state.actor.blocked || riskState(state.actor.riskScore).requireStepUp) {
        socket.emit(EVENTS.chatError, { message: "Please verify your account to continue." });
        return;
      }
      const profile = sanitizeProfile(payload?.profile, state.actor.profile.alias);
      const filters = sanitizeFilters(payload?.filters);
      await store.updateProfile(actor.id, profile);
      state.actor.profile = profile;
      const room = currentRoom();
      if (room) endRoom(room, [otherActorId(room)], "ended");
      removeFromQueue(actor.id);
      const blockedActorIds = await store.listBlockedIds(actor.id);
      queue.push({
        actorId: actor.id, socketId: socket.id, profile, filters,
        tier: state.actor.tier, joinedAt: Date.now(), blockedActorIds
      });
      void kv.sadd(queueKey, actor.id).catch(() => undefined);
      socket.emit(EVENTS.queueWaiting, { position: queue.length, widenStage: 0 });
      await tryMatch();
      const config = await botConfig();
      if (config.enabled) {
        const timer = setTimeout(() => { void tryMatch(); }, config.fillDelayMs + 150);
        timer.unref?.();
      }
    });

    on(EVENTS.queueLeave, 30, 60000, () => removeFromQueue(actor.id));

    on(EVENTS.matchSkip, 30, 60000, async (payload: { profile?: Partial<Profile>; filters?: Partial<Filters> } = {}) => {
      const now = Date.now();
      state.skipTimestamps = [...state.skipTimestamps.filter((t) => now - t < 60000), now];
      const behaviour = assessBehaviour({
        skipsLastMinute: state.skipTimestamps.length,
        messagesLastMinute: state.messageTimestamps.filter((t) => now - t < 60000).length
      });
      if (behaviour.delta > 0) await applyRisk(state.actor, behaviour.delta, behaviour.severity, behaviour.kind);
      const room = currentRoom();
      if (room) endRoom(room, [otherActorId(room)], "skip");
      // Re-queue immediately with the same preferences.
      socket.emit(EVENTS.matchEnded, { roomId: room?.id ?? null, reason: "skip", message: "Chat ended" });
      const profile = sanitizeProfile(payload?.profile, state.actor.profile.alias);
      const filters = sanitizeFilters(payload?.filters);
      removeFromQueue(actor.id);
      if (!state.actor.blocked) {
        queue.push({
          actorId: actor.id, socketId: socket.id, profile, filters,
          tier: state.actor.tier, joinedAt: Date.now(),
          blockedActorIds: await store.listBlockedIds(actor.id)
        });
        void kv.sadd(queueKey, actor.id).catch(() => undefined);
        socket.emit(EVENTS.queueWaiting, { position: queue.length, widenStage: 0 });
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
      replyToId?: string;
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

      const message = await store.addMessage({
        conversationId: room.conversationId, roomId: room.id,
        senderActorId: actor.id, text: text || null, imageUrl,
        clientMsgId: asString(payload?.clientMsgId, 80) || undefined,
        type: location ? "location" : attachment ? attachment.kind : imageUrl ? "image" : "text",
        attachment, location,
        replyToId: asString(payload?.replyToId, 80) || undefined
      });
      const delivered = { ...message, status: "delivered" as const };
      socket.emit(EVENTS.chatMessage, delivered);
      emitToActor(otherActorId(room), EVENTS.chatMessage, delivered);
      observeMessage(room, delivered);
      if (room.botPersona) {
        if (text) scheduleBotReply(room, text);
        else if (attachment || imageUrl) {
          botSay(room, ["I can't view photos or files — AI companion limits. Describe it to me though, I'm a great listener."]);
          armBotIdle(room);
        } else if (location) {
          botSay(room, ["Location noted, friend. I live in the chat, but I appreciate the trust."]);
          armBotIdle(room);
        }
      }
    });

    on(EVENTS.chatTyping, 180, 60000, (payload: { roomId?: string; typing?: boolean }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      emitToActor(otherActorId(room), EVENTS.chatTypingRelay, { roomId: room.id, typing: Boolean(payload?.typing) });
    });

    on(EVENTS.chatRead, 180, 60000, async (payload: { roomId?: string }) => {
      const room = payload?.roomId ? rooms.get(payload.roomId) : currentRoom();
      if (!room || !room.actorIds.includes(actor.id)) return;
      await store.markRead(room.conversationId, actor.id);
      emitToActor(otherActorId(room), EVENTS.chatReadRelay, { roomId: room.id, readerActorId: actor.id });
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
      emitToActor(otherActorId(found.room), EVENTS.chatEdited, out);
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
      if (scope === "everyone") emitToActor(otherActorId(found.room), EVENTS.chatDeleted, out);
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
      emitToActor(otherActorId(found.room), EVENTS.chatReaction, out);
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
      if (room) endRoom(room, room.actorIds, "ended");
      socket.emit(EVENTS.matchEnded, { roomId: room?.id ?? null, reason: "ended", message: "Chat ended" });
    });

    on(EVENTS.blockUser, 30, 600000, async (payload: { targetActorId?: string }) => {
      const room = currentRoom();
      const targetActorId = payload?.targetActorId || (room ? otherActorId(room) : "");
      if (!targetActorId) return;
      await store.addBlock(actor.id, targetActorId);
      removeFromQueue(targetActorId);
      if (room) endRoom(room, room.actorIds, "ended");
      socket.emit(EVENTS.matchEnded, { roomId: room?.id ?? null, reason: "ended", message: "Chat ended" });
    });

    socket.on("disconnect", () => {
      socketsByActor.get(actor.id)?.delete(socket.id);
      const stillConnected = (socketsByActor.get(actor.id)?.size ?? 0) > 0;
      stateBySocket.delete(socket.id);
      if (stillConnected) return; // multi-tab: room + presence survive
      socketsByActor.delete(actor.id);
      removeFromQueue(actor.id);
      const room = currentRoom();
      if (room) endRoom(room, [otherActorId(room)], "ended");
      void store.listFriends(actor.id).then((friends) => {
        for (const friend of friends) {
          emitToActor(friend.actorId, EVENTS.presence, { actorId: actor.id, online: false, lastSeenAt: new Date().toISOString() });
        }
      }).catch(() => undefined);
    });
  });

  return io;
}
