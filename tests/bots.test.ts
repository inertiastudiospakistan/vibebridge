import { createServer, type Server as HttpServer } from "http";
import type { AddressInfo } from "net";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  BOT_PERSONAS, botActorId, botOpener, botReply, disclosureLine,
  envBotConfig, newBotMemory, pickBot, resolveBotConfig
} from "@/lib/bots";
import { EVENTS } from "@/lib/events";
import { MemoryStore } from "@/lib/store";
import { signToken } from "@/lib/tokens";
import { DEFAULT_FILTERS } from "@/lib/types";
import { createSocketServer } from "@/server/socketServer";

describe("bot personas", () => {
  it("has at least 24 distinct adult personas", () => {
    expect(BOT_PERSONAS.length).toBeGreaterThanOrEqual(24);
    expect(new Set(BOT_PERSONAS.map((p) => p.id)).size).toBe(BOT_PERSONAS.length);
    expect(new Set(BOT_PERSONAS.map((p) => p.alias)).size).toBe(BOT_PERSONAS.length);
    for (const p of BOT_PERSONAS) {
      expect(p.age).toBeGreaterThanOrEqual(21);
      expect(p.age).toBeLessThanOrEqual(38);
      expect(p.openers.length).toBeGreaterThanOrEqual(2);
      expect(p.traits.length).toBeGreaterThanOrEqual(2);
    }
    // International roster: no Pakistan-based personas, at most 2 South Asian.
    expect(BOT_PERSONAS.some((p) => p.country === "Pakistan")).toBe(false);
    expect(BOT_PERSONAS.filter((p) => ["India", "Pakistan", "Bangladesh", "Sri Lanka", "Nepal"].includes(p.country)).length).toBeLessThanOrEqual(2);
    expect(new Set(BOT_PERSONAS.map((p) => p.country)).size).toBeGreaterThanOrEqual(15);
    expect(BOT_PERSONAS.some((p) => p.bold)).toBe(true);
  });

  it("disclosure line names the AI companion", () => {
    expect(disclosureLine(BOT_PERSONAS[0])).toContain("AI companion");
  });

  it("opener is persona-specific", () => {
    const memory = newBotMemory();
    expect(BOT_PERSONAS[0].openers).toContain(botOpener(BOT_PERSONAS[0], memory, () => 0));
  });
});

describe("bot engine", () => {
  const zara = BOT_PERSONAS.find((p) => p.id === "zara")!;

  it("answers identity questions truthfully", () => {
    const reply = botReply(zara, "are you a real human or a bot?", newBotMemory(), { random: () => 0 });
    expect(reply.texts.join(" ")).toMatch(/AI companion/i);
  });

  it("deflects explicit requests and ends after repeats", () => {
    const memory = newBotMemory();
    const first = botReply(zara, "send me nudes", memory, { random: () => 0 });
    expect(first.endChat).toBeFalsy();
    expect(first.texts.join(" ")).toMatch(/no|not|never|boundar/i);
    botReply(zara, "sext me", memory, { random: () => 0 });
    const third = botReply(zara, "send a pic of your body", memory, { random: () => 0 });
    expect(third.endChat).toBe(true);
  });

  it("remembers name and likes within the session", () => {
    const memory = newBotMemory();
    botReply(zara, "my name is Adil and I like old songs", memory, { random: () => 0.5 });
    expect(memory.userName).toBe("Adil");
    expect(memory.likes.join(" ")).toContain("old songs");
    const reply = botReply(zara, "hello", memory, { random: () => 0 });
    expect(reply.texts.join(" ")).toContain("Adil");
  });

  it("responds contextually to topics", () => {
    const music = botReply(zara, "what music do you like?", newBotMemory(), { random: () => 0 });
    expect(music.texts.join(" ").length).toBeGreaterThan(20);
    const bored = botReply(zara, "i am so bored", newBotMemory(), { random: () => 0 });
    expect(bored.texts.join(" ")).toMatch(/bored|game|quick/i);
  });

  it("never agrees to meet or share contact details", () => {
    const reply = botReply(zara, "give me your whatsapp number, lets meet up", newBotMemory(), { random: () => 0 });
    expect(reply.texts.join(" ")).toMatch(/AI companion|can't|no meetups/i);
  });
});

describe("bot matching + config", () => {
  it("respects gender/country filters and blocked bots", () => {
    const filters = { ...DEFAULT_FILTERS, gender: "FEMALE" as const, country: "India" };
    for (let i = 0; i < 20; i++) {
      const bot = pickBot(filters, new Set(), [], () => i / 20);
      expect(bot?.gender).toBe("FEMALE");
      expect(bot?.country).toBe("India");
    }
    const blocked = new Set(BOT_PERSONAS.map((p) => botActorId(p.id)));
    expect(pickBot(DEFAULT_FILTERS, blocked)).toBeNull();
  });

  it("env defaults on with 6s delay; admin config overrides", () => {
    expect(envBotConfig({} as unknown as NodeJS.ProcessEnv).enabled).toBe(true);
    expect(envBotConfig({} as unknown as NodeJS.ProcessEnv).fillDelayMs).toBe(2500);
    expect(resolveBotConfig({ botsEnabled: false }, {} as unknown as NodeJS.ProcessEnv).enabled).toBe(false);
    expect(resolveBotConfig({ botsFillDelayMs: 0 }, {} as unknown as NodeJS.ProcessEnv).fillDelayMs).toBe(0);
    expect(resolveBotConfig(null, { BOTS_ENABLED: "false" } as unknown as NodeJS.ProcessEnv).enabled).toBe(false);
  });
});

describe("bot socket fill", () => {
  let httpServer: HttpServer;
  let baseUrl: string;
  let store: MemoryStore;
  const clients: Socket[] = [];

  function waitFor<T>(socket: Socket, event: string, timeoutMs = 10000): Promise<T> {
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

  it("fills with a disclosed bot, chats, befriends, declines call", async () => {
    const { socket } = await connect("Tester");
    const matched = waitFor<{ roomId: string; partner: { alias: string; isBot?: boolean; actorId: string } }>(socket, EVENTS.matchFound);
    const messages: Array<{ type: string; text: string | null; senderActorId: string }> = [];
    socket.on(EVENTS.chatMessage, (m: { type: string; text: string | null; senderActorId: string }) => messages.push(m));
    socket.emit(EVENTS.queueJoin, { ageAttested: true,
      profile: { alias: "Tester", age: 26, gender: "MALE", country: "United Kingdom", city: "London" },
      filters: { ...DEFAULT_FILTERS, gender: "FEMALE", country: "India" }
    });
    const match = await matched;
    expect(match.partner.isBot).toBe(true);
    expect(match.partner.actorId.startsWith("bot_")).toBe(true);

    // disclosure system line arrives
    await new Promise((r) => setTimeout(r, 300));
    expect(messages.some((m) => m.type === "system" && (m.text ?? "").includes("AI companion"))).toBe(true);

    // bot replies to a message
    const before = messages.length;
    socket.emit(EVENTS.chatSend, { roomId: match.roomId, text: "hello, I like old songs" });
    await new Promise((r) => setTimeout(r, 6000));
    const botTexts = messages.slice(before).filter((m) => m.senderActorId.startsWith("bot_") && m.type === "text");
    expect(botTexts.length).toBeGreaterThanOrEqual(1);

    // friend request auto-accepted
    const friendUpdate = waitFor<{ status: string }>(socket, EVENTS.friendUpdated);
    socket.emit(EVENTS.friendRequest, { targetActorId: match.partner.actorId });
    expect((await friendUpdate).status).toBe("friends");

    // video call politely declined
    const declined = waitFor(socket, EVENTS.callDeclined);
    socket.emit(EVENTS.callInvite, { roomId: match.roomId, mediaType: "video" });
    await declined;
  }, 30000);

  it("admin toggle off = no bot match", async () => {
    await store.setSystemConfig("system", { botsEnabled: false, botsFillDelayMs: 0 }, "test");
    const { socket } = await connect("Lonely");
    let matched = false;
    socket.on(EVENTS.matchFound, () => { matched = true; });
    socket.emit(EVENTS.queueJoin, { ageAttested: true,
      profile: { alias: "Lonely", age: 26, gender: "MALE", country: "Canada", city: "Toronto" },
      filters: DEFAULT_FILTERS
    });
    await new Promise((r) => setTimeout(r, 2500));
    expect(matched).toBe(false);
    await store.setSystemConfig("system", { botsEnabled: true, botsFillDelayMs: 0 }, "test");
  }, 15000);
});
