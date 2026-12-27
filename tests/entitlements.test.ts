import { createServer, type Server as HttpServer } from "http";
import type { AddressInfo } from "net";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyFilterEntitlements, effectiveStealth, stealthPartnerView } from "@/lib/entitlements";
import { EVENTS } from "@/lib/events";
import { MemoryStore } from "@/lib/store";
import { signToken } from "@/lib/tokens";
import { DEFAULT_FILTERS, DEFAULT_STEALTH, type Profile, type PublicPartner } from "@/lib/types";
import { createSocketServer } from "@/server/socketServer";

const ALL_STEALTH = { hideOnline: true, hideTyping: true, hideReadReceipts: true,
  hideLocation: true, hideMood: true, invisibleEntrance: true, ghostBrowse: true };

describe("entitlements (unit)", () => {
  it("stealth is Pro-only; free payloads ignored", () => {
    const profile = { stealth: ALL_STEALTH } as Profile;
    expect(effectiveStealth(profile, "FREE")).toEqual(DEFAULT_STEALTH);
    expect(effectiveStealth(profile, "PRO")).toEqual(ALL_STEALTH);
  });
  it("partner view omits location/mood/online under stealth", () => {
    const base: PublicPartner = { actorId: "a", alias: "A", age: 26, gender: "FEMALE",
      country: "Spain", city: "Madrid", tier: "PRO", online: true, mood: "Bored" };
    const view = stealthPartnerView(base, ALL_STEALTH);
    expect(view.online).toBe(false);
    expect(view.presenceLabel).toBe("recently");
    expect(view.country).toBe("");
    expect(view.city).toBe("Somewhere");
    expect(view.mood).toBeUndefined();
  });
  it("gender + location trials are separate 1/day, then stripped for free", () => {
    const f = { ...DEFAULT_FILTERS, gender: "FEMALE" as const, country: "Spain", city: "Madrid" };
    const first = applyFilterEntitlements(f, "FREE", 0, 0);
    expect(first.genderTrial).toBe(true);
    expect(first.locationTrial).toBe(true);
    expect(first.filters.gender).toBe("FEMALE");
    expect(first.filters.country).toBe("Spain");
    // Gender used, location still available (separate allowances).
    const second = applyFilterEntitlements(f, "FREE", 1, 0);
    expect(second.filters.gender).toBe("ANY");
    expect(second.locationTrial).toBe(true);
    expect(second.filters.country).toBe("Spain");
    const third = applyFilterEntitlements(f, "FREE", 1, 1);
    expect(third.filters.gender).toBe("ANY");
    expect(third.filters.country).toBe("");
    expect(third.filters.city).toBe("");
    // Pro: unlimited, no trial flags. Age filter always free.
    const pro = applyFilterEntitlements(f, "PRO", 5, 5);
    expect(pro.filters).toEqual(f);
    expect(pro.genderTrial).toBe(false);
    const ageOnly = applyFilterEntitlements({ ...DEFAULT_FILTERS, minAge: 25, maxAge: 35 }, "FREE", 1, 1);
    expect(ageOnly.filters.minAge).toBe(25);
  });
});

describe("stealth + trials (socket, server-enforced)", () => {
  let httpServer: HttpServer; let baseUrl: string; let store: MemoryStore;
  const clients: Socket[] = [];
  function waitFor<T>(socket: Socket, event: string, timeoutMs = 12000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
      socket.once(event, (payload: T) => { clearTimeout(timer); resolve(payload); });
    });
  }
  async function connect(alias: string, tier: "FREE" | "PRO" = "FREE") {
    const actor = await store.createAnon({ alias, age: 26 });
    if (tier === "PRO") await store.setTier(actor.id, "PRO");
    const token = signToken({ sub: actor.id, kind: "anon" });
    const socket = ioClient(baseUrl, { path: "/socket.io", auth: { token }, transports: ["websocket"] });
    clients.push(socket);
    await waitFor(socket, EVENTS.sessionReady);
    return { actor, socket };
  }
  const profile = (alias: string, stealth?: object) => ({ alias, age: 26, gender: "FEMALE",
    country: "Spain", city: "Madrid", mood: "Bored", ...(stealth ? { stealth } : {}) });

  beforeAll(async () => {
    store = new MemoryStore();
    await store.setSystemConfig("system", { botsEnabled: true, botsFillDelayMs: 1500 }, "test");
    httpServer = createServer();
    createSocketServer(httpServer, store);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    for (const c of clients) c.disconnect();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it("Pro stealth: partner payload omits online/location/mood; typing+read dropped", async () => {
    const a = await connect("StealthPro", "PRO");
    const b = await connect("Watcher");
    a.socket.emit(EVENTS.stealthUpdate, { stealth: ALL_STEALTH });
    const state = await waitFor<{ stealth: typeof ALL_STEALTH }>(a.socket, EVENTS.stealthState);
    expect(state.stealth.hideOnline).toBe(true);
    const matchB = waitFor<{ roomId: string; partner: PublicPartner }>(b.socket, EVENTS.matchFound);
    const matchA = waitFor<{ roomId: string }>(a.socket, EVENTS.matchFound);
    a.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: profile("StealthPro", ALL_STEALTH), filters: DEFAULT_FILTERS, mode: "solo" });
    b.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { ...profile("Watcher"), gender: "MALE" }, filters: DEFAULT_FILTERS, mode: "solo" });
    const [ma, mb] = await Promise.all([matchA, matchB]);
    expect(mb.partner.alias).toBe("StealthPro");
    expect(mb.partner.online).toBe(false);
    expect(mb.partner.presenceLabel).toBe("recently");
    expect(mb.partner.city).toBe("Somewhere");
    expect(mb.partner.country).toBe("");
    expect(mb.partner.mood).toBeUndefined();
    let typingSeen = false; let readSeen = false;
    b.socket.on(EVENTS.chatTypingRelay, () => { typingSeen = true; });
    b.socket.on(EVENTS.chatReadRelay, () => { readSeen = true; });
    a.socket.emit(EVENTS.chatTyping, { roomId: ma.roomId, typing: true, preview: "secret" });
    a.socket.emit(EVENTS.chatRead, { roomId: ma.roomId });
    await new Promise((r) => setTimeout(r, 700));
    expect(typingSeen).toBe(false);
    expect(readSeen).toBe(false);
    a.socket.disconnect(); b.socket.disconnect();
  });

  it("free stealth payload is ignored server-side", async () => {
    const c = await connect("FreeStealth");
    const d = await connect("Watcher2");
    c.socket.emit(EVENTS.stealthUpdate, { stealth: ALL_STEALTH });
    const state = await waitFor<{ stealth: typeof DEFAULT_STEALTH }>(c.socket, EVENTS.stealthState);
    expect(state.stealth).toEqual(DEFAULT_STEALTH);
    const matchD = waitFor<{ partner: PublicPartner }>(d.socket, EVENTS.matchFound);
    c.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: profile("FreeStealth", ALL_STEALTH), filters: DEFAULT_FILTERS, mode: "solo" });
    d.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { ...profile("Watcher2"), gender: "MALE" }, filters: DEFAULT_FILTERS, mode: "solo" });
    const md = await matchD;
    expect(md.partner.city).toBe("Madrid");
    expect(md.partner.online).toBe(true);
    c.socket.disconnect(); d.socket.disconnect();
  });

  it("gender trial: 1 free filtered match, then stripped with notice", async () => {
    const e = await connect("GenderTrial");
    const notices: Array<{ genderTrialRemaining?: number; notice?: string }> = [];
    e.socket.on(EVENTS.queueWaiting, (p: { genderTrialRemaining?: number; notice?: string }) => notices.push(p));
    const filters = { ...DEFAULT_FILTERS, gender: "FEMALE" as const };
    const m1 = waitFor<{ partner: PublicPartner }>(e.socket, EVENTS.matchFound);
    e.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { ...profile("GenderTrial"), gender: "MALE" }, filters, mode: "solo" });
    const match1 = await m1;
    expect(match1.partner.gender).toBe("FEMALE");
    await new Promise((r) => setTimeout(r, 300));
    expect(notices.some((n) => n.genderTrialRemaining === 0)).toBe(true);
    const m2 = waitFor(e.socket, EVENTS.matchFound);
    e.socket.emit(EVENTS.matchSkip, { profile: { ...profile("GenderTrial"), gender: "MALE" }, filters, mode: "solo" });
    await m2;
    expect(notices.some((n) => (n.notice ?? "").includes("Free gender-filtered match used"))).toBe(true);
    e.socket.disconnect();
  });

  it("location trial: separate 1 free filtered match, then anywhere", async () => {
    const f = await connect("LocationTrial");
    const notices: Array<{ locationTrialRemaining?: number; notice?: string }> = [];
    f.socket.on(EVENTS.queueWaiting, (p: { locationTrialRemaining?: number; notice?: string }) => notices.push(p));
    const filters = { ...DEFAULT_FILTERS, country: "Spain" };
    const m1 = waitFor<{ partner: PublicPartner }>(f.socket, EVENTS.matchFound);
    f.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: profile("LocationTrial"), filters, mode: "solo" });
    const match1 = await m1;
    expect(match1.partner.country).toBe("Spain");
    await new Promise((r) => setTimeout(r, 300));
    expect(notices.some((n) => n.locationTrialRemaining === 0)).toBe(true);
    const m2 = waitFor(f.socket, EVENTS.matchFound);
    f.socket.emit(EVENTS.matchSkip, { profile: profile("LocationTrial"), filters, mode: "solo" });
    await m2;
    expect(notices.some((n) => (n.notice ?? "").includes("Free location-filtered match used"))).toBe(true);
    f.socket.disconnect();
  });
});
