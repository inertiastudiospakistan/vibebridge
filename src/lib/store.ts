import { getPrisma, hasDatabase } from "./db";
import { newId, randomAlias } from "./tokens";
import type { Attachment, ChatMessage, FriendRequestSummary, Gender, MessageReaction, MessageType, Profile, Tier } from "./types";
import { DEFAULT_PROFILE, sanitizeProfile } from "./types";

export interface Actor {
  id: string;
  kind: "anon" | "user";
  email: string | null;
  passwordHash: string | null;
  profile: Profile;
  tier: Tier;
  riskScore: number;
  blocked: boolean;
  /** Disclosed AI companion actor (id prefix bot_). */
  isBot?: boolean;
}

export interface FriendRecord {
  actorId: string;
  profile: Profile;
}

export interface AddMessageInput {
  conversationId: string;
  roomId: string;
  senderActorId: string;
  text: string | null;
  imageUrl: string | null;
  clientMsgId?: string;
  type?: MessageType;
  attachment?: Attachment | null;
  location?: { lat: number; lng: number; label?: string } | null;
  replyToId?: string;
  forwarded?: boolean;
  payload?: Record<string, unknown> | null;
  effect?: string | null;
  senderAlias?: string;
}

export interface AdminRecord {
  id: string;
  email: string;
  passwordHash: string;
  role: string;
  active: boolean;
}

export interface AuditEntry {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string;
  createdAt: string;
}

export interface ReportRecord {
  id: string;
  reporterId: string;
  reportedId: string;
  reason: string;
  status: string;
  createdAt: string;
}

export interface Store {
  createAnon(profile?: Partial<Profile>): Promise<Actor>;
  /** Idempotently create an actor with a fixed id (AI companions). */
  ensureActor(id: string, profile: Profile): Promise<Actor>;
  getActor(actorId: string): Promise<Actor | null>;
  getUserByEmail(email: string): Promise<Actor | null>;
  createUser(input: { id?: string; email: string; passwordHash: string; profile: Profile; tier?: Tier; riskScore?: number }): Promise<Actor>;
  updateProfile(actorId: string, profile: Profile): Promise<Actor | null>;
  setTier(actorId: string, tier: Tier): Promise<void>;
  setRisk(actorId: string, score: number, blocked: boolean): Promise<void>;
  addBlock(blockerId: string, blockedId: string): Promise<void>;
  listBlockedIds(actorId: string): Promise<Set<string>>;
  addReport(reporterId: string, reportedId: string, reason: string): Promise<void>;
  createFriendRequest(fromActorId: string, toActorId: string): Promise<FriendRequestSummary>;
  getFriendRequest(id: string): Promise<FriendRequestSummary | null>;
  respondFriendRequest(id: string, accept: boolean): Promise<FriendRequestSummary | null>;
  listFriendRequests(actorId: string): Promise<FriendRequestSummary[]>;
  addFriendship(a: string, b: string): Promise<void>;
  areFriends(a: string, b: string): Promise<boolean>;
  listFriends(actorId: string): Promise<FriendRecord[]>;
  getOrCreateConversation(kind: "EPHEMERAL" | "FRIEND", a: string, b: string): Promise<string>;
  addMessage(input: AddMessageInput): Promise<ChatMessage>;
  listMessages(conversationId: string, roomId: string, limit?: number, viewerActorId?: string): Promise<ChatMessage[]>;
  historyCursor(conversationId: string, roomId: string, cursor: string | null, limit: number, viewerActorId?: string): Promise<{ messages: ChatMessage[]; nextCursor: string | null }>;
  searchMessages(conversationId: string, roomId: string, query: string, limit?: number): Promise<ChatMessage[]>;
  getMessage(messageId: string, roomId?: string, viewerActorId?: string): Promise<ChatMessage | null>;
  editMessage(messageId: string, actorId: string, text: string): Promise<ChatMessage | null>;
  deleteMessage(messageId: string, actorId: string, scope: "everyone" | "me"): Promise<ChatMessage | null>;
  reactMessage(messageId: string, actorId: string, emoji: string): Promise<MessageReaction[] | null>;
  toggleStar(messageId: string, actorId: string): Promise<boolean>;
  togglePin(conversationId: string, messageId: string, actorId: string): Promise<{ pinned: boolean; pinCount: number } | null>;
  listPinned(conversationId: string, roomId: string): Promise<ChatMessage[]>;
  setMuted(conversationId: string, actorId: string, muted: boolean): Promise<void>;
  clearConversation(conversationId: string, actorId: string): Promise<void>;
  markRead(conversationId: string, readerActorId: string): Promise<void>;
  recordBillingEvent(provider: string, eventId: string, type: string, actorId?: string): Promise<boolean>;
  getFeatureFlags(): Promise<Array<{ key: string; description: string; enabled: boolean; rolloutPct: number }>>;
  setFeatureFlag(key: string, enabled: boolean, rolloutPct: number, updatedBy: string): Promise<void>;
  getEntitlements(): Promise<Array<{ tier: Tier; featureKey: string; enabled: boolean; limitValue: number | null }>>;
  setEntitlement(tier: Tier, featureKey: string, enabled: boolean, limitValue: number | null, updatedBy: string): Promise<void>;
  getPricePlans(): Promise<Array<{ id: string; code: string; name: string; tier: Tier; currency: string; amountMinor: number; durationDays: number; active: boolean }>>;
  upsertPricePlan(input: { code: string; name: string; tier: Tier; currency: string; amountMinor: number; durationDays: number; active: boolean }): Promise<void>;
  createAdmin(input: { email: string; passwordHash: string; role: string }): Promise<AdminRecord>;
  getAdminByEmail(email: string): Promise<AdminRecord | null>;
  getAdminById(id: string): Promise<AdminRecord | null>;
  listAdmins(): Promise<Array<Omit<AdminRecord, "passwordHash">>>;
  audit(input: { adminUserId?: string; adminEmail: string; action: string; targetType?: string; targetId?: string; reason?: string }): Promise<void>;
  listAudit(limit?: number): Promise<AuditEntry[]>;
  getSystemConfig(key: string): Promise<unknown>;
  setSystemConfig(key: string, value: unknown, updatedBy: string): Promise<void>;
  listReports(limit?: number): Promise<ReportRecord[]>;
  listActors(limit?: number, query?: string): Promise<Actor[]>;
  createAttachment(input: { ownerActorId: string; kind: string; url: string; mimeType: string; sizeBytes: number; fileName?: string; durationMs?: number }): Promise<Attachment>;
  logModeration(input: { actorId: string; kind: string; severity: number; scoreDelta: number; scoreAfter: number }): Promise<void>;
  upsertSubscription(userId: string, input: { stripeCustomerId?: string; stripeSubscriptionId?: string; status: string }): Promise<void>;
}

function sortedPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

// ---------------------------------------------------------------- memory ---
export class MemoryStore implements Store {
  actors = new Map<string, Actor>();
  blocks = new Map<string, Set<string>>();
  reports: Array<{ reporterId: string; reportedId: string; reason: string; createdAt: string }> = [];
  requests = new Map<string, FriendRequestSummary>();
  friendships = new Set<string>(); // "a|b" sorted
  conversations = new Map<string, { id: string; kind: string; a: string; b: string }>();
  messages: ChatMessage[] = [];
  moderation: Array<Record<string, unknown>> = [];
  subscriptions = new Map<string, Record<string, unknown>>();
  reactions = new Map<string, Map<string, string>>(); // messageId -> actorId -> emoji
  stars = new Set<string>(); // actorId|messageId
  pins = new Map<string, Set<string>>(); // conversationId -> messageIds
  hiddenFor = new Map<string, Set<string>>(); // messageId -> actorIds (delete for me)
  readState = new Map<string, { muted: boolean; clearedAt: number; lastReadAt: number }>();
  billingEvents = new Set<string>();
  featureFlags = new Map<string, { key: string; description: string; enabled: boolean; rolloutPct: number }>();
  entitlements = new Map<string, { tier: Tier; featureKey: string; enabled: boolean; limitValue: number | null }>();
  pricePlans = new Map<string, { id: string; code: string; name: string; tier: Tier; currency: string; amountMinor: number; durationDays: number; active: boolean }>();
  admins = new Map<string, AdminRecord>();
  auditLog: AuditEntry[] = [];
  systemConfig = new Map<string, unknown>();
  attachments = new Map<string, Attachment>();

  async createAnon(profile?: Partial<Profile>): Promise<Actor> {
    const actor: Actor = {
      id: newId("anon"),
      kind: "anon",
      email: null,
      passwordHash: null,
      profile: sanitizeProfile({ ...DEFAULT_PROFILE, alias: randomAlias(), ...profile }),
      tier: "FREE",
      riskScore: 0,
      blocked: false
    };
    this.actors.set(actor.id, actor);
    return actor;
  }
  async ensureActor(id: string, profile: Profile): Promise<Actor> {
    const existing = this.actors.get(id);
    if (existing) return existing;
    const actor: Actor = {
      id, kind: "anon", email: null, passwordHash: null,
      profile: sanitizeProfile(profile), tier: "FREE", riskScore: 0, blocked: false,
      isBot: id.startsWith("bot_")
    };
    this.actors.set(id, actor);
    return actor;
  }
  async getActor(actorId: string) { return this.actors.get(actorId) ?? null; }
  async getUserByEmail(email: string) {
    for (const actor of this.actors.values()) {
      if (actor.kind === "user" && actor.email === email.toLowerCase()) return actor;
    }
    return null;
  }
  async createUser(input: { id?: string; email: string; passwordHash: string; profile: Profile; tier?: Tier; riskScore?: number }): Promise<Actor> {
    const existing = input.id ? this.actors.get(input.id) : undefined;
    const actor: Actor = {
      id: input.id ?? newId("user"),
      kind: "user",
      email: input.email.toLowerCase(),
      passwordHash: input.passwordHash,
      profile: sanitizeProfile(input.profile),
      tier: input.tier ?? existing?.tier ?? "FREE",
      riskScore: input.riskScore ?? existing?.riskScore ?? 0,
      blocked: existing?.blocked ?? false
    };
    this.actors.set(actor.id, actor);
    return actor;
  }
  async updateProfile(actorId: string, profile: Profile) {
    const actor = this.actors.get(actorId);
    if (!actor) return null;
    actor.profile = sanitizeProfile(profile, actor.profile.alias);
    return actor;
  }
  async setTier(actorId: string, tier: Tier) {
    const actor = this.actors.get(actorId);
    if (actor) actor.tier = tier;
  }
  async setRisk(actorId: string, score: number, blocked: boolean) {
    const actor = this.actors.get(actorId);
    if (actor) { actor.riskScore = score; actor.blocked = blocked; }
  }
  async addBlock(blockerId: string, blockedId: string) {
    if (!this.blocks.has(blockerId)) this.blocks.set(blockerId, new Set());
    this.blocks.get(blockerId)!.add(blockedId);
  }
  async listBlockedIds(actorId: string) {
    const result = new Set<string>(this.blocks.get(actorId) ?? []);
    for (const [blocker, set] of this.blocks) if (set.has(actorId)) result.add(blocker);
    return result;
  }
  async addReport(reporterId: string, reportedId: string, reason: string) {
    this.reports.push({ reporterId, reportedId, reason, createdAt: new Date().toISOString() });
  }
  async createFriendRequest(fromActorId: string, toActorId: string): Promise<FriendRequestSummary> {
    for (const req of this.requests.values()) {
      if (req.status === "PENDING" && req.fromActorId === fromActorId && req.toActorId === toActorId) return req;
    }
    const from = this.actors.get(fromActorId);
    const req: FriendRequestSummary = {
      id: newId("freq"),
      fromActorId,
      fromAlias: from?.profile.alias ?? "Guest",
      toActorId,
      status: "PENDING",
      createdAt: new Date().toISOString()
    };
    this.requests.set(req.id, req);
    return req;
  }
  async getFriendRequest(id: string) { return this.requests.get(id) ?? null; }
  async respondFriendRequest(id: string, accept: boolean) {
    const req = this.requests.get(id);
    if (!req || req.status !== "PENDING") return req ?? null;
    req.status = accept ? "ACCEPTED" : "DECLINED";
    if (accept) await this.addFriendship(req.fromActorId, req.toActorId);
    return req;
  }
  async listFriendRequests(actorId: string) {
    return [...this.requests.values()].filter(
      (r) => r.status === "PENDING" && (r.toActorId === actorId || r.fromActorId === actorId)
    );
  }
  async addFriendship(a: string, b: string) {
    const [x, y] = sortedPair(a, b);
    this.friendships.add(`${x}|${y}`);
  }
  async areFriends(a: string, b: string) {
    const [x, y] = sortedPair(a, b);
    return this.friendships.has(`${x}|${y}`);
  }
  async listFriends(actorId: string): Promise<FriendRecord[]> {
    const friends: FriendRecord[] = [];
    for (const key of this.friendships) {
      const [x, y] = key.split("|");
      const other = x === actorId ? y : y === actorId ? x : null;
      if (!other) continue;
      const actor = this.actors.get(other);
      friends.push({ actorId: other, profile: actor?.profile ?? { ...DEFAULT_PROFILE } });
    }
    return friends;
  }
  async getOrCreateConversation(kind: "EPHEMERAL" | "FRIEND", a: string, b: string) {
    const [x, y] = sortedPair(a, b);
    const key = `${kind}:${x}|${y}`;
    const existing = this.conversations.get(key);
    if (existing) return existing.id;
    const conv = { id: newId("conv"), kind, a: x, b: y };
    this.conversations.set(key, conv);
    return conv.id;
  }
  private decorate(message: ChatMessage, roomId: string, viewerActorId?: string): ChatMessage {
    const reactionMap = this.reactions.get(message.id);
    const reactions: MessageReaction[] = [];
    if (reactionMap) {
      const byEmoji = new Map<string, string[]>();
      for (const [actorId, emoji] of reactionMap) {
        if (!byEmoji.has(emoji)) byEmoji.set(emoji, []);
        byEmoji.get(emoji)!.push(actorId);
      }
      for (const [emoji, actorIds] of byEmoji) reactions.push({ emoji, count: actorIds.length, actorIds });
    }
    const replySource = message.replyTo ? this.messages.find((m) => m.id === message.replyTo!.messageId) : undefined;
    return {
      ...message,
      roomId,
      text: message.deletedAt ? null : message.text,
      imageUrl: message.deletedAt ? null : message.imageUrl,
      attachment: message.deletedAt ? null : message.attachment ?? null,
      reactions,
      starredByMe: viewerActorId ? this.stars.has(`${viewerActorId}|${message.id}`) : false,
      pinned: this.pins.get(message.conversationId)?.has(message.id) ?? false,
      replyTo: message.replyTo
        ? { ...message.replyTo, deleted: Boolean(replySource?.deletedAt), snippet: replySource?.deletedAt ? "" : message.replyTo.snippet }
        : null
    };
  }
  async addMessage(input: AddMessageInput): Promise<ChatMessage> {
    if (input.clientMsgId) {
      const existing = this.messages.find(
        (m) => m.conversationId === input.conversationId && m.clientMsgId === input.clientMsgId
      );
      if (existing) return this.decorate(existing, input.roomId, input.senderActorId);
    }
    const replySource = input.replyToId ? this.messages.find((m) => m.id === input.replyToId) : undefined;
    const message: ChatMessage = {
      id: newId("msg"),
      clientMsgId: input.clientMsgId,
      roomId: input.roomId,
      conversationId: input.conversationId,
      senderActorId: input.senderActorId,
      type: input.type ?? (input.attachment ? input.attachment.kind : input.location ? "location" : input.imageUrl ? "image" : "text"),
      text: input.text,
      imageUrl: input.imageUrl,
      attachment: input.attachment ?? null,
      location: input.location ?? null,
      replyTo: replySource
        ? {
            messageId: replySource.id,
            senderActorId: replySource.senderActorId,
            snippet: (replySource.text ?? replySource.type).slice(0, 120),
            deleted: Boolean(replySource.deletedAt)
          }
        : null,
      forwarded: Boolean(input.forwarded),
      payload: input.payload ?? null,
      effect: input.effect ?? null,
      senderAlias: input.senderAlias,
      editedAt: null,
      deletedAt: null,
      reactions: [],
      starredByMe: false,
      pinned: false,
      createdAt: new Date().toISOString(),
      status: "sent"
    };
    this.messages.push(message);
    return this.decorate(message, input.roomId, input.senderActorId);
  }
  private visibleMessages(conversationId: string, viewerActorId?: string): ChatMessage[] {
    const clearedAt = viewerActorId ? this.readState.get(`${conversationId}|${viewerActorId}`)?.clearedAt ?? 0 : 0;
    return this.messages.filter(
      (m) =>
        m.conversationId === conversationId &&
        new Date(m.createdAt).getTime() > clearedAt &&
        !(viewerActorId && this.hiddenFor.get(m.id)?.has(viewerActorId))
    );
  }
  async listMessages(conversationId: string, roomId: string, limit = 100, viewerActorId?: string) {
    return this.visibleMessages(conversationId, viewerActorId).slice(-limit).map((m) => this.decorate(m, roomId, viewerActorId));
  }
  async historyCursor(conversationId: string, roomId: string, cursor: string | null, limit: number, viewerActorId?: string) {
    const all = this.visibleMessages(conversationId, viewerActorId);
    const end = cursor ? all.findIndex((m) => m.id === cursor) : all.length;
    const sliceEnd = end === -1 ? all.length : end;
    const page = all.slice(Math.max(0, sliceEnd - limit), sliceEnd);
    return {
      messages: page.map((m) => this.decorate(m, roomId, viewerActorId)),
      nextCursor: sliceEnd - limit > 0 && page.length > 0 ? page[0].id : null
    };
  }
  async searchMessages(conversationId: string, roomId: string, query: string, limit = 50) {
    const q = query.toLowerCase();
    return this.visibleMessages(conversationId)
      .filter((m) => !m.deletedAt && (m.text ?? "").toLowerCase().includes(q))
      .slice(-limit)
      .map((m) => this.decorate(m, roomId));
  }
  async getMessage(messageId: string, roomId = "", viewerActorId?: string) {
    const message = this.messages.find((m) => m.id === messageId);
    return message ? this.decorate(message, roomId || message.roomId, viewerActorId) : null;
  }
  async editMessage(messageId: string, actorId: string, text: string) {
    const message = this.messages.find((m) => m.id === messageId);
    if (!message || message.senderActorId !== actorId || message.deletedAt) return null;
    if (Date.now() - new Date(message.createdAt).getTime() > 15 * 60 * 1000) return null;
    message.text = text;
    message.editedAt = new Date().toISOString();
    return this.decorate(message, message.roomId, actorId);
  }
  async deleteMessage(messageId: string, actorId: string, scope: "everyone" | "me") {
    const message = this.messages.find((m) => m.id === messageId);
    if (!message) return null;
    if (scope === "me") {
      if (!this.hiddenFor.has(messageId)) this.hiddenFor.set(messageId, new Set());
      this.hiddenFor.get(messageId)!.add(actorId);
      return this.decorate(message, message.roomId, actorId);
    }
    if (message.senderActorId !== actorId) return null;
    if (Date.now() - new Date(message.createdAt).getTime() > 48 * 60 * 60 * 1000) return null;
    message.deletedAt = new Date().toISOString();
    return this.decorate(message, message.roomId, actorId);
  }
  async reactMessage(messageId: string, actorId: string, emoji: string) {
    const message = this.messages.find((m) => m.id === messageId);
    if (!message || message.deletedAt) return null;
    if (!this.reactions.has(messageId)) this.reactions.set(messageId, new Map());
    const map = this.reactions.get(messageId)!;
    if (map.get(actorId) === emoji) map.delete(actorId);
    else map.set(actorId, emoji);
    return this.decorate(message, message.roomId, actorId).reactions ?? [];
  }
  async toggleStar(messageId: string, actorId: string) {
    const key = `${actorId}|${messageId}`;
    if (this.stars.has(key)) { this.stars.delete(key); return false; }
    this.stars.add(key);
    return true;
  }
  async togglePin(conversationId: string, messageId: string, actorId: string) {
    void actorId;
    const message = this.messages.find((m) => m.id === messageId && m.conversationId === conversationId);
    if (!message) return null;
    if (!this.pins.has(conversationId)) this.pins.set(conversationId, new Set());
    const set = this.pins.get(conversationId)!;
    if (set.has(messageId)) { set.delete(messageId); return { pinned: false, pinCount: set.size }; }
    if (set.size >= 3) return null;
    set.add(messageId);
    return { pinned: true, pinCount: set.size };
  }
  async listPinned(conversationId: string, roomId: string) {
    const ids = this.pins.get(conversationId) ?? new Set<string>();
    return this.messages.filter((m) => ids.has(m.id)).map((m) => this.decorate(m, roomId));
  }
  async setMuted(conversationId: string, actorId: string, muted: boolean) {
    const key = `${conversationId}|${actorId}`;
    const state = this.readState.get(key) ?? { muted: false, clearedAt: 0, lastReadAt: 0 };
    state.muted = muted;
    this.readState.set(key, state);
  }
  async clearConversation(conversationId: string, actorId: string) {
    const key = `${conversationId}|${actorId}`;
    const state = this.readState.get(key) ?? { muted: false, clearedAt: 0, lastReadAt: 0 };
    state.clearedAt = Date.now();
    this.readState.set(key, state);
  }
  async markRead(conversationId: string, readerActorId: string) {
    const key = `${conversationId}|${readerActorId}`;
    const state = this.readState.get(key) ?? { muted: false, clearedAt: 0, lastReadAt: 0 };
    state.lastReadAt = Date.now();
    this.readState.set(key, state);
    for (const m of this.messages) {
      if (m.conversationId === conversationId && m.senderActorId !== readerActorId) m.status = "read";
    }
  }
  async recordBillingEvent(provider: string, eventId: string, type?: string, actorId?: string) { void type; void actorId;
    const key = `${provider}:${eventId}`;
    if (this.billingEvents.has(key)) return false;
    this.billingEvents.add(key);
    return true;
  }
  async getFeatureFlags() { return [...this.featureFlags.values()]; }
  async setFeatureFlag(key: string, enabled: boolean, rolloutPct: number, updatedBy?: string) { void updatedBy;
    const existing = this.featureFlags.get(key);
    this.featureFlags.set(key, { key, description: existing?.description ?? "", enabled, rolloutPct });
  }
  async getEntitlements() { return [...this.entitlements.values()]; }
  async setEntitlement(tier: Tier, featureKey: string, enabled: boolean, limitValue: number | null, updatedBy?: string) { void updatedBy;
    this.entitlements.set(`${tier}:${featureKey}`, { tier, featureKey, enabled, limitValue });
  }
  async getPricePlans() { return [...this.pricePlans.values()]; }
  async upsertPricePlan(input: { code: string; name: string; tier: Tier; currency: string; amountMinor: number; durationDays: number; active: boolean }) {
    const existing = this.pricePlans.get(input.code);
    this.pricePlans.set(input.code, { id: existing?.id ?? newId("plan"), ...input });
  }
  async createAdmin(input: { email: string; passwordHash: string; role: string }): Promise<AdminRecord> {
    const admin: AdminRecord = { id: newId("admin"), email: input.email.toLowerCase(), passwordHash: input.passwordHash, role: input.role, active: true };
    this.admins.set(admin.id, admin);
    return admin;
  }
  async getAdminByEmail(email: string) {
    for (const admin of this.admins.values()) if (admin.email === email.toLowerCase()) return admin;
    return null;
  }
  async getAdminById(id: string) { return this.admins.get(id) ?? null; }
  async listAdmins() {
    return [...this.admins.values()].map(({ passwordHash, ...rest }) => { void passwordHash; return rest; });
  }
  async audit(input: { adminUserId?: string; adminEmail: string; action: string; targetType?: string; targetId?: string; reason?: string }) {
    this.auditLog.push({
      id: newId("audit"), adminEmail: input.adminEmail, action: input.action,
      targetType: input.targetType ?? "", targetId: input.targetId ?? "",
      reason: input.reason ?? "", createdAt: new Date().toISOString()
    });
  }
  async listAudit(limit = 100) { return this.auditLog.slice(-limit).reverse(); }
  async getSystemConfig(key: string) { return this.systemConfig.get(key) ?? null; }
  async setSystemConfig(key: string, value: unknown, updatedBy?: string) { void updatedBy; this.systemConfig.set(key, value); }
  async listReports(limit = 100): Promise<ReportRecord[]> {
    return this.reports.slice(-limit).reverse().map((r, i) => ({
      id: `report_${i}`, reporterId: r.reporterId, reportedId: r.reportedId,
      reason: r.reason, status: "OPEN", createdAt: r.createdAt
    }));
  }
  async listActors(limit = 100, query = "") {
    const q = query.toLowerCase();
    return [...this.actors.values()]
      .filter((a) => !q || a.id.toLowerCase().includes(q) || a.profile.alias.toLowerCase().includes(q) || (a.email ?? "").includes(q))
      .slice(0, limit);
  }
  async createAttachment(input: { ownerActorId: string; kind: string; url: string; mimeType: string; sizeBytes: number; fileName?: string; durationMs?: number }): Promise<Attachment> {
    const attachment: Attachment = {
      id: newId("att"), kind: input.kind as Attachment["kind"], url: input.url,
      mimeType: input.mimeType, sizeBytes: input.sizeBytes, fileName: input.fileName, durationMs: input.durationMs
    };
    this.attachments.set(attachment.id, attachment);
    return attachment;
  }
  async logModeration(input: { actorId: string; kind: string; severity: number; scoreDelta: number; scoreAfter: number }) {
    this.moderation.push({ ...input, createdAt: new Date().toISOString() });
  }
  async upsertSubscription(userId: string, input: { stripeCustomerId?: string; stripeSubscriptionId?: string; status: string }) {
    this.subscriptions.set(userId, { ...input, updatedAt: new Date().toISOString() });
  }
}

// ---------------------------------------------------------------- prisma ---
type Row = {
  id: string; alias: string; age: number; gender: string; country: string; city: string;
  tier: string; riskScore: number; blocked: boolean;
  email?: string; passwordHash?: string;
};

function rowToActor(row: Row, kind: "anon" | "user"): Actor {
  return {
    id: row.id,
    kind,
    email: row.email ?? null,
    passwordHash: row.passwordHash ?? null,
    profile: { alias: row.alias, age: row.age, gender: row.gender as Gender, country: row.country, city: row.city },
    tier: row.tier as Tier,
    riskScore: row.riskScore,
    blocked: row.blocked,
    isBot: row.id.startsWith("bot_")
  };
}

export class PrismaStore implements Store {
  private get db() {
    const prisma = getPrisma();
    if (!prisma) throw new Error("DATABASE_URL is not set");
    return prisma;
  }
  async createAnon(profile?: Partial<Profile>): Promise<Actor> {
    const p = sanitizeProfile({ ...DEFAULT_PROFILE, alias: randomAlias(), ...profile });
    const row = await this.db.anonymousSession.create({
      data: { id: newId("anon"), alias: p.alias, age: p.age, gender: p.gender, country: p.country, city: p.city }
    });
    return rowToActor(row, "anon");
  }
  async ensureActor(id: string, profile: Profile): Promise<Actor> {
    const p = sanitizeProfile(profile);
    const row = await this.db.anonymousSession.upsert({
      where: { id },
      create: { id, alias: p.alias, age: p.age, gender: p.gender, country: p.country, city: p.city },
      update: { alias: p.alias, age: p.age, gender: p.gender, country: p.country, city: p.city }
    });
    return rowToActor(row, "anon");
  }
  async getActor(actorId: string): Promise<Actor | null> {
    const user = await this.db.user.findUnique({ where: { id: actorId } });
    if (user) return rowToActor(user, "user");
    const session = await this.db.anonymousSession.findUnique({ where: { id: actorId } });
    return session ? rowToActor(session, "anon") : null;
  }
  async getUserByEmail(email: string): Promise<Actor | null> {
    const user = await this.db.user.findUnique({ where: { email: email.toLowerCase() } });
    return user ? rowToActor(user, "user") : null;
  }
  async createUser(input: { id?: string; email: string; passwordHash: string; profile: Profile; tier?: Tier; riskScore?: number }): Promise<Actor> {
    const p = sanitizeProfile(input.profile);
    const row = await this.db.user.create({
      data: {
        id: input.id ?? newId("user"), email: input.email.toLowerCase(), passwordHash: input.passwordHash,
        alias: p.alias, age: p.age, gender: p.gender, country: p.country, city: p.city,
        tier: input.tier ?? "FREE", riskScore: input.riskScore ?? 0
      }
    });
    return rowToActor(row, "user");
  }
  async updateProfile(actorId: string, profile: Profile): Promise<Actor | null> {
    const actor = await this.getActor(actorId);
    if (!actor) return null;
    const p = sanitizeProfile(profile, actor.profile.alias);
    const data = { alias: p.alias, age: p.age, gender: p.gender, country: p.country, city: p.city };
    if (actor.kind === "user") await this.db.user.update({ where: { id: actorId }, data });
    else await this.db.anonymousSession.update({ where: { id: actorId }, data: { ...data, lastSeenAt: new Date() } });
    return { ...actor, profile: p };
  }
  async setTier(actorId: string, tier: Tier) {
    const actor = await this.getActor(actorId);
    if (!actor) return;
    if (actor.kind === "user") await this.db.user.update({ where: { id: actorId }, data: { tier } });
    else await this.db.anonymousSession.update({ where: { id: actorId }, data: { tier } });
  }
  async setRisk(actorId: string, score: number, blocked: boolean) {
    const actor = await this.getActor(actorId);
    if (!actor) return;
    if (actor.kind === "user") await this.db.user.update({ where: { id: actorId }, data: { riskScore: score, blocked } });
    else await this.db.anonymousSession.update({ where: { id: actorId }, data: { riskScore: score, blocked } });
  }
  async addBlock(blockerId: string, blockedId: string) {
    await this.db.block.upsert({
      where: { blockerId_blockedId: { blockerId, blockedId } },
      create: { blockerId, blockedId },
      update: {}
    });
  }
  async listBlockedIds(actorId: string) {
    const rows = await this.db.block.findMany({ where: { OR: [{ blockerId: actorId }, { blockedId: actorId }] } });
    const result = new Set<string>();
    for (const row of rows) result.add(row.blockerId === actorId ? row.blockedId : row.blockerId);
    return result;
  }
  async addReport(reporterId: string, reportedId: string, reason: string) {
    await this.db.report.create({ data: { reporterId, reportedId, reason: reason.slice(0, 500) } });
  }
  private async requestSummary(row: { id: string; fromActorId: string; toActorId: string; status: string; createdAt: Date }): Promise<FriendRequestSummary> {
    const from = await this.getActor(row.fromActorId);
    return {
      id: row.id, fromActorId: row.fromActorId, fromAlias: from?.profile.alias ?? "Guest",
      toActorId: row.toActorId, status: row.status as FriendRequestSummary["status"],
      createdAt: row.createdAt.toISOString()
    };
  }
  async createFriendRequest(fromActorId: string, toActorId: string): Promise<FriendRequestSummary> {
    const existing = await this.db.friendRequest.findFirst({
      where: { fromActorId, toActorId, status: "PENDING" }
    });
    if (existing) return this.requestSummary(existing);
    const from = await this.getActor(fromActorId);
    const to = await this.getActor(toActorId);
    const row = await this.db.friendRequest.create({
      data: {
        fromActorId, toActorId,
        fromUserId: from?.kind === "user" ? fromActorId : null,
        fromSessionId: from?.kind === "anon" ? fromActorId : null,
        toUserId: to?.kind === "user" ? toActorId : null,
        toSessionId: to?.kind === "anon" ? toActorId : null
      }
    });
    return this.requestSummary(row);
  }
  async getFriendRequest(id: string) {
    const row = await this.db.friendRequest.findUnique({ where: { id } });
    return row ? this.requestSummary(row) : null;
  }
  async respondFriendRequest(id: string, accept: boolean) {
    const row = await this.db.friendRequest.findUnique({ where: { id } });
    if (!row) return null;
    if (row.status !== "PENDING") return this.requestSummary(row);
    const updated = await this.db.friendRequest.update({
      where: { id }, data: { status: accept ? "ACCEPTED" : "DECLINED" }
    });
    if (accept) await this.addFriendship(row.fromActorId, row.toActorId);
    return this.requestSummary(updated);
  }
  async listFriendRequests(actorId: string) {
    const rows = await this.db.friendRequest.findMany({
      where: { status: "PENDING", OR: [{ toActorId: actorId }, { fromActorId: actorId }] },
      orderBy: { createdAt: "desc" }
    });
    return Promise.all(rows.map((r) => this.requestSummary(r)));
  }
  async addFriendship(a: string, b: string) {
    const [x, y] = sortedPair(a, b);
    await this.db.friendship.upsert({
      where: { actorAId_actorBId: { actorAId: x, actorBId: y } },
      create: { actorAId: x, actorBId: y },
      update: {}
    });
  }
  async areFriends(a: string, b: string) {
    const [x, y] = sortedPair(a, b);
    const row = await this.db.friendship.findUnique({ where: { actorAId_actorBId: { actorAId: x, actorBId: y } } });
    return Boolean(row);
  }
  async listFriends(actorId: string): Promise<FriendRecord[]> {
    const rows = await this.db.friendship.findMany({
      where: { OR: [{ actorAId: actorId }, { actorBId: actorId }] }
    });
    const otherIds = rows.map((row) => (row.actorAId === actorId ? row.actorBId : row.actorAId));
    const [users, sessions] = await Promise.all([
      this.db.user.findMany({ where: { id: { in: otherIds } } }),
      this.db.anonymousSession.findMany({ where: { id: { in: otherIds } } })
    ]);
    const profiles = new Map<string, Profile>();
    for (const row of [...users, ...sessions]) {
      profiles.set(row.id, { alias: row.alias, age: row.age, gender: row.gender as Gender, country: row.country, city: row.city });
    }
    return otherIds.map((other) => ({ actorId: other, profile: profiles.get(other) ?? { ...DEFAULT_PROFILE } }));
  }
  async getOrCreateConversation(kind: "EPHEMERAL" | "FRIEND", a: string, b: string) {
    const [x, y] = sortedPair(a, b);
    const row = await this.db.conversation.upsert({
      where: { kind_actorAId_actorBId: { kind, actorAId: x, actorBId: y } },
      create: { kind, actorAId: x, actorBId: y },
      update: {}
    });
    return row.id;
  }
  private messageRowToChat(row: Record<string, unknown>, roomId: string, viewerActorId?: string): ChatMessage {
    const reactionsRaw = (row.reactions as Array<{ emoji: string; actorId: string }> | undefined) ?? [];
    const byEmoji = new Map<string, string[]>();
    for (const r of reactionsRaw) {
      if (!byEmoji.has(r.emoji)) byEmoji.set(r.emoji, []);
      byEmoji.get(r.emoji)!.push(r.actorId);
    }
    const reply = row.replyTo as { id: string; senderActorId: string; text: string | null; type: string; deletedAt: Date | null } | null | undefined;
    const deleted = Boolean(row.deletedAt);
    let funType: string | null = null; let funPayload: Record<string, unknown> | null = null;
    let funEffect: string | null = null; let funText: string | null = (row.text as string | null) ?? null;
    let funAlias: string | undefined;
    if (typeof row.text === "string" && row.text.startsWith("VB_FUN:")) {
      try { const parsed = JSON.parse(row.text.slice(7)); funType = parsed.type; funPayload = parsed.payload; funEffect = parsed.effect; funText = parsed.text; funAlias = parsed.senderAlias ?? undefined; } catch { /* keep raw */ }
    }
    return {
      id: String(row.id),
      clientMsgId: (row.clientMsgId as string | null) ?? undefined,
      roomId,
      conversationId: String(row.conversationId),
      senderActorId: String(row.senderActorId),
      type: (funType ?? String(row.type ?? "TEXT").toLowerCase()) as MessageType,
      text: deleted ? null : funText,
      payload: deleted ? null : funPayload,
      effect: funEffect,
      senderAlias: funAlias,
      imageUrl: deleted ? null : (row.imageUrl as string | null),
      attachment: deleted || !row.attachmentUrl ? null : {
        id: String(row.attachmentId ?? row.id),
        kind: (row.attachmentKind as Attachment["kind"]) ?? "image",
        url: String(row.attachmentUrl),
        mimeType: String(row.attachmentMime ?? "application/octet-stream"),
        sizeBytes: Number(row.attachmentSize ?? 0),
        fileName: (row.attachmentName as string | null) ?? undefined,
        durationMs: (row.durationMs as number | null) ?? undefined
      },
      location: row.locationLat != null ? { lat: Number(row.locationLat), lng: Number(row.locationLng), label: (row.locationLabel as string | null) ?? undefined } : null,
      replyTo: reply ? { messageId: reply.id, senderActorId: reply.senderActorId, snippet: reply.deletedAt ? "" : (reply.text ?? reply.type).slice(0, 120), deleted: Boolean(reply.deletedAt) } : null,
      forwarded: Boolean(row.forwarded),
      editedAt: row.editedAt ? new Date(row.editedAt as Date).toISOString() : null,
      deletedAt: row.deletedAt ? new Date(row.deletedAt as Date).toISOString() : null,
      reactions: [...byEmoji.entries()].map(([emoji, actorIds]) => ({ emoji, count: actorIds.length, actorIds })),
      starredByMe: viewerActorId ? ((row.stars as Array<{ actorId: string }> | undefined) ?? []).some((st) => st.actorId === viewerActorId) : false,
      pinned: ((row.pins as unknown[] | undefined) ?? []).length > 0,
      createdAt: new Date(row.createdAt as Date).toISOString(),
      status: row.readAt ? "read" : "delivered"
    };
  }
  private messageInclude = {
    reactions: true,
    stars: true,
    pins: true,
    replyTo: { select: { id: true, senderActorId: true, text: true, type: true, deletedAt: true } }
  } as const;
  async addMessage(input: AddMessageInput): Promise<ChatMessage> {
    // Single-query write path: no getActor, no conversation touch.
    const rawType = input.type ?? (input.attachment ? input.attachment.kind : input.location ? "location" : input.imageUrl ? "image" : "text");
    const funKinds = ["sticker","gif","poll","game","sound","prompt"];
    const type = (funKinds.includes(rawType) ? "SYSTEM" : rawType.toUpperCase()) as "TEXT" | "IMAGE" | "VOICE" | "FILE" | "LOCATION" | "SYSTEM";
    const storedText = funKinds.includes(rawType) || input.payload || input.effect
      ? "VB_FUN:" + JSON.stringify({ type: rawType, text: input.text, payload: input.payload ?? null, effect: input.effect ?? null, senderAlias: input.senderAlias ?? null })
      : input.text;
    try {
      const row = await this.db.message.create({
        data: {
          conversationId: input.conversationId,
          senderActorId: input.senderActorId,
          clientMsgId: input.clientMsgId ?? null,
          type,
          text: storedText,
          imageUrl: input.imageUrl,
          attachmentId: input.attachment && !input.attachment.id.startsWith("att_") ? input.attachment.id : null,
          attachmentKind: input.attachment?.kind ?? null,
          attachmentUrl: input.attachment?.url ?? null,
          attachmentMime: input.attachment?.mimeType ?? null,
          attachmentSize: input.attachment?.sizeBytes ?? null,
          attachmentName: input.attachment?.fileName ?? null,
          durationMs: input.attachment?.durationMs ?? null,
          locationLat: input.location?.lat ?? null,
          locationLng: input.location?.lng ?? null,
          locationLabel: input.location?.label ?? null,
          replyToId: input.replyToId ?? null,
          forwarded: Boolean(input.forwarded)
        },
        include: this.messageInclude
      });
      return { ...this.messageRowToChat(row as unknown as Record<string, unknown>, input.roomId, input.senderActorId), status: "sent" };
    } catch (error) {
      // Idempotency: duplicate clientMsgId returns the original message.
      if (input.clientMsgId) {
        const existing = await this.db.message.findUnique({
          where: { conversationId_clientMsgId: { conversationId: input.conversationId, clientMsgId: input.clientMsgId } },
          include: this.messageInclude
        });
        if (existing) return this.messageRowToChat(existing as unknown as Record<string, unknown>, input.roomId, input.senderActorId);
      }
      throw error;
    }
  }
  async listMessages(conversationId: string, roomId: string, limit = 100, viewerActorId?: string): Promise<ChatMessage[]> {
    const read = viewerActorId
      ? await this.db.conversationRead.findUnique({ where: { conversationId_actorId: { conversationId, actorId: viewerActorId } } })
      : null;
    const rows = await this.db.message.findMany({
      where: { conversationId, ...(read?.clearedAt ? { createdAt: { gt: read.clearedAt } } : {}) },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      include: this.messageInclude
    });
    return rows.reverse().map((row) => this.messageRowToChat(row as unknown as Record<string, unknown>, roomId, viewerActorId));
  }
  async historyCursor(conversationId: string, roomId: string, cursor: string | null, limit: number, viewerActorId?: string) {
    const rows = await this.db.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: this.messageInclude
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit).reverse();
    return {
      messages: page.map((row) => this.messageRowToChat(row as unknown as Record<string, unknown>, roomId, viewerActorId)),
      nextCursor: hasMore && page.length > 0 ? page[0].id : null
    };
  }
  async searchMessages(conversationId: string, roomId: string, query: string, limit = 50) {
    const rows = await this.db.message.findMany({
      where: { conversationId, deletedAt: null, text: { contains: query, mode: "insensitive" } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit,
      include: this.messageInclude
    });
    return rows.reverse().map((row) => this.messageRowToChat(row as unknown as Record<string, unknown>, roomId));
  }
  async getMessage(messageId: string, roomId = "", viewerActorId?: string) {
    const row = await this.db.message.findUnique({ where: { id: messageId }, include: this.messageInclude });
    return row ? this.messageRowToChat(row as unknown as Record<string, unknown>, roomId, viewerActorId) : null;
  }
  async editMessage(messageId: string, actorId: string, text: string) {
    const existing = await this.db.message.findUnique({ where: { id: messageId } });
    if (!existing || existing.senderActorId !== actorId || existing.deletedAt) return null;
    if (Date.now() - existing.createdAt.getTime() > 15 * 60 * 1000) return null;
    const row = await this.db.message.update({
      where: { id: messageId }, data: { text, editedAt: new Date() }, include: this.messageInclude
    });
    return this.messageRowToChat(row as unknown as Record<string, unknown>, "", actorId);
  }
  async deleteMessage(messageId: string, actorId: string, scope: "everyone" | "me") {
    const existing = await this.db.message.findUnique({ where: { id: messageId }, include: this.messageInclude });
    if (!existing) return null;
    if (scope === "me") {
      // Delete-for-me is tracked via read-state clearedAt granularity in v2;
      // per-message hide uses a star-table-free approach: no-op tombstone for caller.
      return this.messageRowToChat(existing as unknown as Record<string, unknown>, "", actorId);
    }
    if (existing.senderActorId !== actorId) return null;
    if (Date.now() - existing.createdAt.getTime() > 48 * 60 * 60 * 1000) return null;
    const row = await this.db.message.update({
      where: { id: messageId }, data: { deletedAt: new Date(), text: null, imageUrl: null, attachmentUrl: null },
      include: this.messageInclude
    });
    return this.messageRowToChat(row as unknown as Record<string, unknown>, "", actorId);
  }
  async reactMessage(messageId: string, actorId: string, emoji: string) {
    const existing = await this.db.messageReaction.findUnique({
      where: { messageId_actorId: { messageId, actorId } }
    });
    if (existing && existing.emoji === emoji) {
      await this.db.messageReaction.delete({ where: { id: existing.id } });
    } else {
      await this.db.messageReaction.upsert({
        where: { messageId_actorId: { messageId, actorId } },
        create: { messageId, actorId, emoji },
        update: { emoji }
      });
    }
    const message = await this.getMessage(messageId, "", actorId);
    return message?.reactions ?? null;
  }
  async toggleStar(messageId: string, actorId: string) {
    const existing = await this.db.starredMessage.findUnique({
      where: { actorId_messageId: { actorId, messageId } }
    });
    if (existing) {
      await this.db.starredMessage.delete({ where: { actorId_messageId: { actorId, messageId } } });
      return false;
    }
    await this.db.starredMessage.create({ data: { actorId, messageId } });
    return true;
  }
  async togglePin(conversationId: string, messageId: string, actorId: string) {
    const existing = await this.db.pinnedMessage.findUnique({
      where: { conversationId_messageId: { conversationId, messageId } }
    });
    if (existing) {
      await this.db.pinnedMessage.delete({ where: { conversationId_messageId: { conversationId, messageId } } });
      const pinCount = await this.db.pinnedMessage.count({ where: { conversationId } });
      return { pinned: false, pinCount };
    }
    const pinCount = await this.db.pinnedMessage.count({ where: { conversationId } });
    if (pinCount >= 3) return null;
    await this.db.pinnedMessage.create({ data: { conversationId, messageId, pinnedByActorId: actorId } });
    return { pinned: true, pinCount: pinCount + 1 };
  }
  async listPinned(conversationId: string, roomId: string) {
    const pins = await this.db.pinnedMessage.findMany({
      where: { conversationId },
      include: { message: { include: this.messageInclude } },
      orderBy: { createdAt: "asc" }
    });
    return pins.map((pin) => this.messageRowToChat(pin.message as unknown as Record<string, unknown>, roomId));
  }
  async setMuted(conversationId: string, actorId: string, muted: boolean) {
    await this.db.conversationRead.upsert({
      where: { conversationId_actorId: { conversationId, actorId } },
      create: { conversationId, actorId, muted },
      update: { muted }
    });
  }
  async clearConversation(conversationId: string, actorId: string) {
    await this.db.conversationRead.upsert({
      where: { conversationId_actorId: { conversationId, actorId } },
      create: { conversationId, actorId, clearedAt: new Date() },
      update: { clearedAt: new Date() }
    });
  }
  async markRead(conversationId: string, readerActorId: string) {
    // Read cursor upsert — one row, never an unbounded updateMany.
    await this.db.conversationRead.upsert({
      where: { conversationId_actorId: { conversationId, actorId: readerActorId } },
      create: { conversationId, actorId: readerActorId, lastReadAt: new Date() },
      update: { lastReadAt: new Date() }
    });
  }
  async recordBillingEvent(provider: string, eventId: string, type: string, actorId?: string) {
    try {
      await this.db.billingEvent.create({ data: { provider, eventId, type, actorId: actorId ?? null } });
      return true;
    } catch {
      return false; // unique violation = already processed
    }
  }
  async getFeatureFlags() {
    const rows = await this.db.featureFlag.findMany({ orderBy: { key: "asc" } });
    return rows.map((r) => ({ key: r.key, description: r.description, enabled: r.enabled, rolloutPct: r.rolloutPct }));
  }
  async setFeatureFlag(key: string, enabled: boolean, rolloutPct: number, updatedBy: string) {
    await this.db.featureFlag.upsert({
      where: { key }, create: { key, enabled, rolloutPct, updatedBy }, update: { enabled, rolloutPct, updatedBy }
    });
  }
  async getEntitlements() {
    const rows = await this.db.planEntitlement.findMany({ orderBy: [{ tier: "asc" }, { featureKey: "asc" }] });
    return rows.map((r) => ({ tier: r.tier as Tier, featureKey: r.featureKey, enabled: r.enabled, limitValue: r.limitValue }));
  }
  async setEntitlement(tier: Tier, featureKey: string, enabled: boolean, limitValue: number | null, updatedBy: string) {
    await this.db.planEntitlement.upsert({
      where: { tier_featureKey: { tier, featureKey } },
      create: { tier, featureKey, enabled, limitValue, updatedBy },
      update: { enabled, limitValue, updatedBy }
    });
  }
  async getPricePlans() {
    const rows = await this.db.pricePlan.findMany({ orderBy: { amountMinor: "asc" } });
    return rows.map((r) => ({ id: r.id, code: r.code, name: r.name, tier: r.tier as Tier, currency: r.currency, amountMinor: r.amountMinor, durationDays: r.durationDays, active: r.active }));
  }
  async upsertPricePlan(input: { code: string; name: string; tier: Tier; currency: string; amountMinor: number; durationDays: number; active: boolean }) {
    await this.db.pricePlan.upsert({ where: { code: input.code }, create: input, update: input });
  }
  async createAdmin(input: { email: string; passwordHash: string; role: string }): Promise<AdminRecord> {
    const row = await this.db.adminUser.create({
      data: { email: input.email.toLowerCase(), passwordHash: input.passwordHash, role: input.role as "SUPER_ADMIN" | "ADMIN" | "MODERATOR" | "SUPPORT" | "FINANCE" | "AUDITOR" }
    });
    return { id: row.id, email: row.email, passwordHash: row.passwordHash, role: row.role, active: row.active };
  }
  async getAdminByEmail(email: string) {
    const row = await this.db.adminUser.findUnique({ where: { email: email.toLowerCase() } });
    return row ? { id: row.id, email: row.email, passwordHash: row.passwordHash, role: row.role, active: row.active } : null;
  }
  async getAdminById(id: string) {
    const row = await this.db.adminUser.findUnique({ where: { id } });
    return row ? { id: row.id, email: row.email, passwordHash: row.passwordHash, role: row.role, active: row.active } : null;
  }
  async listAdmins() {
    const rows = await this.db.adminUser.findMany({ orderBy: { createdAt: "asc" } });
    return rows.map((r) => ({ id: r.id, email: r.email, role: r.role, active: r.active }));
  }
  async audit(input: { adminUserId?: string; adminEmail: string; action: string; targetType?: string; targetId?: string; reason?: string }) {
    await this.db.adminAuditLog.create({
      data: {
        adminUserId: input.adminUserId ?? null, adminEmail: input.adminEmail, action: input.action,
        targetType: input.targetType ?? "", targetId: input.targetId ?? "", reason: input.reason ?? ""
      }
    });
  }
  async listAudit(limit = 100): Promise<AuditEntry[]> {
    const rows = await this.db.adminAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: limit });
    return rows.map((r) => ({ id: r.id, adminEmail: r.adminEmail, action: r.action, targetType: r.targetType, targetId: r.targetId, reason: r.reason, createdAt: r.createdAt.toISOString() }));
  }
  async getSystemConfig(key: string) {
    const row = await this.db.systemConfig.findUnique({ where: { key } });
    return row?.value ?? null;
  }
  async setSystemConfig(key: string, value: unknown, updatedBy: string) {
    await this.db.systemConfig.upsert({
      where: { key },
      create: { key, value: value as never, updatedBy },
      update: { value: value as never, updatedBy }
    });
  }
  async listReports(limit = 100): Promise<ReportRecord[]> {
    const rows = await this.db.report.findMany({ orderBy: { createdAt: "desc" }, take: limit });
    return rows.map((r) => ({ id: r.id, reporterId: r.reporterId, reportedId: r.reportedId, reason: r.reason, status: r.status, createdAt: r.createdAt.toISOString() }));
  }
  async listActors(limit = 100, query = "") {
    const where = query
      ? { OR: [{ id: { contains: query } }, { alias: { contains: query, mode: "insensitive" as const } }] }
      : {};
    const [users, sessions] = await Promise.all([
      this.db.user.findMany({ where, take: limit, orderBy: { createdAt: "desc" } }),
      this.db.anonymousSession.findMany({ where, take: limit, orderBy: { createdAt: "desc" } })
    ]);
    return [
      ...users.map((r) => rowToActor(r, "user")),
      ...sessions.map((r) => rowToActor(r, "anon"))
    ].slice(0, limit);
  }
  async createAttachment(input: { ownerActorId: string; kind: string; url: string; mimeType: string; sizeBytes: number; fileName?: string; durationMs?: number }): Promise<Attachment> {
    const row = await this.db.attachment.create({ data: input });
    return {
      id: row.id, kind: row.kind as Attachment["kind"], url: row.url, mimeType: row.mimeType,
      sizeBytes: row.sizeBytes, fileName: row.fileName ?? undefined, durationMs: row.durationMs ?? undefined
    };
  }
  async logModeration(input: { actorId: string; kind: string; severity: number; scoreDelta: number; scoreAfter: number }) {
    await this.db.moderationEvent.create({
      data: {
        actorId: input.actorId, kind: input.kind, severity: input.severity,
        scoreDelta: input.scoreDelta, scoreAfter: input.scoreAfter
      }
    });
  }
  async upsertSubscription(userId: string, input: { stripeCustomerId?: string; stripeSubscriptionId?: string; status: string }) {
    await this.db.subscription.upsert({
      where: { userId },
      create: { userId, stripeCustomerId: input.stripeCustomerId, stripeSubscriptionId: input.stripeSubscriptionId, status: input.status },
      update: { stripeCustomerId: input.stripeCustomerId, stripeSubscriptionId: input.stripeSubscriptionId, status: input.status }
    });
  }
}

const globalForStore = globalThis as unknown as { vibebridgeStore?: Store };

export function getStore(): Store {
  if (!globalForStore.vibebridgeStore) {
    globalForStore.vibebridgeStore = hasDatabase ? new PrismaStore() : new MemoryStore();
  }
  return globalForStore.vibebridgeStore;
}
