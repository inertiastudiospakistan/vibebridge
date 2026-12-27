import { createServer, type Server as HttpServer } from "http";
import type { AddressInfo } from "net";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EVENTS } from "@/lib/events";
import { checkEnv } from "@/lib/env";
import { MemoryStore } from "@/lib/store";
import { signToken } from "@/lib/tokens";
import { getIceServers } from "@/lib/turnConfig";
import { DEFAULT_FILTERS } from "@/lib/types";
import { isSafeImageUrl, sniffContentType } from "@/lib/uploads";
import { createSocketServer, getLiveRegistry } from "@/server/socketServer";

describe("security primitives", () => {
  it("fails closed on unsafe production config", () => {
    const report = checkEnv({ NODE_ENV: "production" } as NodeJS.ProcessEnv);
    expect(report.ok).toBe(false);
    expect(report.problems.length).toBeGreaterThan(2);
    const local = checkEnv({ NODE_ENV: "production", ALLOW_LOCAL_MODE: "true" } as NodeJS.ProcessEnv);
    expect(local.ok).toBe(true);
  });

  it("issues ephemeral TURN credentials, never static in production", () => {
    const prev = { ...process.env };
    process.env.TURN_URL = "turn:turn.example.com:3478";
    process.env.TURN_SECRET = "coturn-shared-secret";
    (process.env as Record<string, string>).NODE_ENV = "production";
    delete process.env.ALLOW_LOCAL_MODE;
    const servers = getIceServers("anon_123");
    const turn = servers.find((s) => String(s.urls).startsWith("turn:"));
    expect(turn?.username).toMatch(/^\d+:anon_123$/);
    expect(turn?.credential).toBeTruthy();
    expect(turn?.credential).not.toBe("coturn-shared-secret");
    process.env = prev;
  });

  it("sniffs magic bytes and rejects foreign image URLs", () => {
    expect(sniffContentType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffContentType(Buffer.from("%PDF-1.7"))).toBe("application/pdf");
    expect(sniffContentType(Buffer.from("not a file"))).toBeNull();
    expect(isSafeImageUrl("/uploads/img_abc.jpg")).toBe(true);
    expect(isSafeImageUrl("https://tracker.example/pixel.png")).toBe(false);
  });
});

describe("store v2", () => {
  it("dedupes clientMsgId, edits, reacts, pins, searches, cursors", async () => {
    const store = new MemoryStore();
    const a = await store.createAnon({ alias: "A" });
    const b = await store.createAnon({ alias: "B" });
    const conv = await store.getOrCreateConversation("FRIEND", a.id, b.id);
    const conv2 = await store.getOrCreateConversation("FRIEND", b.id, a.id);
    expect(conv2).toBe(conv);

    const m1 = await store.addMessage({
      conversationId: conv, roomId: "r1", senderActorId: a.id,
      text: "hello world", imageUrl: null, clientMsgId: "c1"
    });
    const dupe = await store.addMessage({
      conversationId: conv, roomId: "r1", senderActorId: a.id,
      text: "hello world", imageUrl: null, clientMsgId: "c1"
    });
    expect(dupe.id).toBe(m1.id);

    const edited = await store.editMessage(m1.id, a.id, "hello edited");
    expect(edited?.text).toBe("hello edited");
    expect(edited?.editedAt).toBeTruthy();
    expect(await store.editMessage(m1.id, b.id, "hijack")).toBeNull();

    const reactions = await store.reactMessage(m1.id, b.id, "❤️");
    expect(reactions).toEqual([{ emoji: "❤️", count: 1, actorIds: [b.id] }]);

    expect(await store.toggleStar(m1.id, b.id)).toBe(true);
    const pin = await store.togglePin(conv, m1.id, a.id);
    expect(pin).toEqual({ pinned: true, pinCount: 1 });
    expect((await store.listPinned(conv, "r1")).length).toBe(1);

    expect((await store.searchMessages(conv, "r1", "edited")).length).toBe(1);
    const page = await store.historyCursor(conv, "r1", null, 10, a.id);
    expect(page.messages.length).toBe(1);
    expect(page.messages[0].starredByMe).toBe(false);

    const deleted = await store.deleteMessage(m1.id, a.id, "everyone");
    expect(deleted?.text).toBeNull();
    expect(deleted?.deletedAt).toBeTruthy();
  });

  it("billing dedupe, flags, entitlements, admin audit", async () => {
    const store = new MemoryStore();
    expect(await store.recordBillingEvent("stripe", "evt_1", "checkout.session.completed")).toBe(true);
    expect(await store.recordBillingEvent("stripe", "evt_1", "checkout.session.completed")).toBe(false);
    await store.setFeatureFlag("video_calls", true, 100, "admin@test");
    expect((await store.getFeatureFlags())[0].key).toBe("video_calls");
    await store.setEntitlement("PRO", "photo_mb", true, 15, "admin@test");
    expect((await store.getEntitlements())[0].limitValue).toBe(15);
    const admin = await store.createAdmin({ email: "Root@Test.com", passwordHash: "x:y", role: "SUPER_ADMIN" });
    expect((await store.getAdminByEmail("root@test.com"))?.id).toBe(admin.id);
    await store.audit({ adminUserId: admin.id, adminEmail: admin.email, action: "room.observe", targetType: "room", targetId: "room_1", reason: "report review" });
    expect((await store.listAudit())[0].action).toBe("room.observe");
  });
});

describe("socket chat features", () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  let store: MemoryStore;
  const clients: Socket[] = [];

  function waitFor<T>(socket: Socket, event: string, timeoutMs = 8000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`timeout ${event}`)), timeoutMs);
      socket.once(event, (payload: T) => { clearTimeout(timer); resolve(payload); });
    });
  }
  async function connect(alias: string) {
    const actor = await store.createAnon({ alias, age: 25 });
    const socket = ioClient(baseUrl, {
      path: "/socket.io", auth: { token: signToken({ sub: actor.id, kind: "anon" }) }, transports: ["websocket"]
    });
    clients.push(socket);
    await waitFor(socket, EVENTS.sessionReady);
    return { actor, socket };
  }

  beforeAll(async () => {
    store = new MemoryStore();
    httpServer = createServer();
    createSocketServer(httpServer, store);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    for (const c of clients) c.disconnect();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it("reply/edit/react/delete/search/history + stranger location blocked + live registry", async () => {
    const a = await connect("Alpha");
    const b = await connect("Beta");
    const matchA = waitFor<{ roomId: string }>(a.socket, EVENTS.matchFound);
    const matchB = waitFor<{ roomId: string }>(b.socket, EVENTS.matchFound);
    a.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { alias: "Alpha", age: 25 }, filters: DEFAULT_FILTERS });
    b.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { alias: "Beta", age: 24 }, filters: DEFAULT_FILTERS });
    const [found] = await Promise.all([matchA, matchB]);
    const roomId = found.roomId;
    expect(getLiveRegistry()?.rooms.has(roomId)).toBe(true);
    expect(getLiveRegistry()?.onlineCount()).toBeGreaterThanOrEqual(2);

    const bMsg = waitFor<{ id: string; text: string }>(b.socket, EVENTS.chatMessage);
    a.socket.emit(EVENTS.chatSend, { roomId, text: "first message", clientMsgId: "cm-1" });
    const first = await bMsg;

    const aReply = waitFor<{ replyTo: { messageId: string } }>(a.socket, EVENTS.chatMessage);
    b.socket.emit(EVENTS.chatSend, { roomId, text: "replying", replyToId: first.id });
    expect((await aReply).replyTo.messageId).toBe(first.id);

    const bEdited = waitFor<{ text: string }>(b.socket, EVENTS.chatEdited);
    a.socket.emit(EVENTS.chatEdit, { messageId: first.id, text: "first edited" });
    expect((await bEdited).text).toBe("first edited");

    const aReaction = waitFor<{ reactions: Array<{ emoji: string; count: number }> }>(a.socket, EVENTS.chatReaction);
    b.socket.emit(EVENTS.chatReact, { messageId: first.id, emoji: "🔥" });
    expect((await aReaction).reactions[0]).toMatchObject({ emoji: "🔥", count: 1 });

    const history = waitFor<{ messages: unknown[] }>(a.socket, EVENTS.chatHistoryResult);
    a.socket.emit(EVENTS.chatHistory, { roomId, query: "edited" });
    expect((await history).messages.length).toBe(1);

    // location to a stranger is refused
    const locError = waitFor<{ message: string }>(a.socket, EVENTS.chatError);
    a.socket.emit(EVENTS.chatSend, { roomId, location: { lat: 31.5, lng: 74.3 } });
    expect((await locError).message).toContain("friends");

    // foreign image URL refused
    const imgError = waitFor<{ message: string }>(a.socket, EVENTS.chatError);
    a.socket.emit(EVENTS.chatSend, { roomId, imageUrl: "https://tracker.example/p.png" });
    expect((await imgError).message).toContain("could not be sent");

    const bDeleted = waitFor<{ messageId: string }>(b.socket, EVENTS.chatDeleted);
    a.socket.emit(EVENTS.chatDelete, { messageId: first.id, scope: "everyone" });
    expect((await bDeleted).messageId).toBe(first.id);
  });
});
