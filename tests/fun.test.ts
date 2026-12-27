import { createServer, type Server as HttpServer } from "http";
import type { AddressInfo } from "net";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EVENTS } from "@/lib/events";
import { EMOJI_CATEGORIES, GIF_TILES, ICEBREAKERS, STICKER_PACKS, THIS_OR_THAT } from "@/lib/funData";
import { MemoryStore } from "@/lib/store";
import { signToken } from "@/lib/tokens";
import { DEFAULT_FILTERS } from "@/lib/types";
import { createSocketServer } from "@/server/socketServer";

describe("fun data", () => {
  it("has full emoji set, sticker packs, gifs, icebreakers", () => {
    const total = EMOJI_CATEGORIES.reduce((n, c) => n + c.emojis.length, 0);
    expect(total).toBeGreaterThanOrEqual(500);
    expect(EMOJI_CATEGORIES.length).toBeGreaterThanOrEqual(8);
    expect(STICKER_PACKS.length).toBeGreaterThanOrEqual(3);
    for (const pack of STICKER_PACKS) expect(pack.stickers.length).toBeGreaterThanOrEqual(12);
    expect(GIF_TILES.length).toBeGreaterThanOrEqual(24);
    expect(ICEBREAKERS.length).toBeGreaterThanOrEqual(60);
    expect(THIS_OR_THAT.length).toBeGreaterThanOrEqual(20);
  });
});

describe("fun socket flows", () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  let store: MemoryStore;
  const clients: Socket[] = [];

  function waitFor<T>(socket: Socket, event: string, timeoutMs = 12000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
      socket.once(event, (payload: T) => { clearTimeout(timer); resolve(payload); });
    });
  }
  async function connect(alias: string) {
    const actor = await store.createAnon({ alias, age: 26 });
    const token = signToken({ sub: actor.id, kind: "anon" });
    const socket = ioClient(baseUrl, { path: "/socket.io", auth: { token }, transports: ["websocket"] });
    clients.push(socket);
    await waitFor(socket, EVENTS.sessionReady);
    return { actor, socket };
  }
  const profile = (alias: string) => ({ alias, age: 26, gender: "MALE", country: "United Kingdom", city: "London" });

  beforeAll(async () => {
    store = new MemoryStore();
    await store.setSystemConfig("system", { botsEnabled: true, botsFillDelayMs: 0 }, "test");
    httpServer = createServer();
    createSocketServer(httpServer, store);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    for (const c of clients) c.disconnect();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it("sticker/gif/sound/poll/rps/icebreaker with bot", async () => {
    const { actor, socket } = await connect("FunTester");
    const messages: Array<Record<string, unknown>> = [];
    socket.on(EVENTS.chatMessage, (m: Record<string, unknown>) => messages.push(m));
    const matched = waitFor<{ roomId: string }>(socket, EVENTS.matchFound);
    socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: profile("FunTester"), filters: DEFAULT_FILTERS, mode: "solo" });
    const match = await matched;

    // icebreaker prompt drops
    await new Promise((r) => setTimeout(r, 2500));
    expect(messages.some((m) => m.type === "prompt")).toBe(true);

    const sticker = STICKER_PACKS[0].stickers[0];
    socket.emit(EVENTS.funSend, { roomId: match.roomId, kind: "sticker",
      data: { stickerId: sticker.id, pack: STICKER_PACKS[0].id, emoji: sticker.emoji, label: sticker.label, anim: sticker.anim } });
    const gif = GIF_TILES[0];
    socket.emit(EVENTS.funSend, { roomId: match.roomId, kind: "gif",
      data: { gifId: gif.id, title: gif.title, scene: gif.scene, gradient: gif.gradient, anim: gif.anim } });
    socket.emit(EVENTS.funSend, { roomId: match.roomId, kind: "sound", data: { soundId: "ding", label: "Ding", emoji: "🔔" } });
    await new Promise((r) => setTimeout(r, 800));
    expect(messages.some((m) => m.type === "sticker" && m.senderActorId === actor.id)).toBe(true);
    expect(messages.some((m) => m.type === "gif")).toBe(true);
    expect(messages.some((m) => m.type === "sound")).toBe(true);

    // poll + vote
    socket.emit(EVENTS.funSend, { roomId: match.roomId, kind: "poll",
      data: { question: "Tea or coffee?", options: ["Tea", "Coffee"] } });
    await new Promise((r) => setTimeout(r, 600));
    const poll = messages.find((m) => m.type === "poll")!;
    expect(poll).toBeTruthy();
    const updated = waitFor<{ message: { payload: { votes: Record<string, string[]> } } }>(socket, EVENTS.funUpdate);
    socket.emit(EVENTS.funPollVote, { roomId: match.roomId, messageId: poll.id, optionIndex: 0 });
    const upd = await updated;
    expect(upd.message.payload.votes["0"]).toContain(actor.id);

    // RPS: bot joins, user picks, reveal
    socket.emit(EVENTS.funSend, { roomId: match.roomId, kind: "rps", data: {} });
    await new Promise((r) => setTimeout(r, 2500));
    const game = messages.find((m) => m.type === "game")!;
    expect(game).toBeTruthy();
    const done = new Promise<{ message: { payload: { state: string; winner?: string | null } } }>((resolve) => {
      const handler = (p: { message: { id: string; payload: { state: string; winner?: string | null } } }) => {
        if (p.message.id === game.id && p.message.payload.state === "done") { socket.off(EVENTS.funUpdate, handler); resolve(p); }
      };
      socket.on(EVENTS.funUpdate, handler);
    });
    socket.emit(EVENTS.funRpsPick, { roomId: match.roomId, messageId: game.id, pick: "rock" });
    const result = await done;
    expect(result.message.payload.state).toBe("done");
  }, 40000);

  it("group rooms: create with bots, pull random, vote-kick, next leaves", async () => {
    const a = await connect("HostA");
    const matched = waitFor<{ roomId: string; kind: string; group?: { members: Array<{ actorId: string; isBot?: boolean }> } }>(a.socket, EVENTS.matchFound);
    a.socket.emit(EVENTS.groupCreate, { ageAttested: true, name: "Test room", topic: "fun", open: true, profile: profile("HostA") });
    const match = await matched;
    expect(match.kind).toBe("group");
    expect((match.group?.members ?? []).filter((m) => m.isBot).length).toBeGreaterThanOrEqual(2);

    // second human falls in via Rooms mode
    const b = await connect("GuestB");
    const bMatched = waitFor<{ roomId: string; kind: string; history: unknown[] }>(b.socket, EVENTS.matchFound);
    b.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: profile("GuestB"), filters: DEFAULT_FILTERS, mode: "rooms" });
    const bMatch = await bMatched;
    expect(bMatch.kind).toBe("group");
    expect(bMatch.roomId).toBe(match.roomId);

    // pull random adds a bot seat
    const stateAfterPull = waitFor<{ group: { members: unknown[] } }>(a.socket, EVENTS.groupState);
    a.socket.emit(EVENTS.groupPullRandom, { roomId: match.roomId });
    const pulled = await stateAfterPull;
    expect(pulled.group.members.length).toBeGreaterThanOrEqual(5);

    // vote-kick a bot (majority of humans = 1 of 2 needed ceil(1/2)=1... host vote)
    const botMember = (match.group?.members ?? []).find((m) => m.isBot)!;
    const stateAfterKick = waitFor<{ group: { members: Array<{ actorId: string }> } }>(a.socket, EVENTS.groupState);
    a.socket.emit(EVENTS.groupVoteKick, { roomId: match.roomId, targetActorId: botMember.actorId });
    const kicked = await stateAfterKick;
    expect(kicked.group.members.some((m) => m.actorId === botMember.actorId)).toBe(false);

    // guest Next leaves group and re-queues into rooms (bot group or same open room)
    const bRematch = waitFor<{ kind: string }>(b.socket, EVENTS.matchFound, 15000);
    b.socket.emit(EVENTS.matchSkip, { profile: profile("GuestB"), filters: DEFAULT_FILTERS, mode: "rooms" });
    const rematch = await bRematch;
    expect(rematch.kind).toBe("group");
  }, 40000);
});
