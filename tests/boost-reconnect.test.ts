import { createServer, type Server as HttpServer } from "http";
import type { AddressInfo } from "net";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { boostAllowance, visibleReconnect, FREE_BOOST_COOLDOWN_MS } from "@/lib/entitlements";
import { EVENTS } from "@/lib/events";
import { orderSeekers, type QueueEntry } from "@/lib/matchmaking";
import { MemoryStore } from "@/lib/store";
import { signToken } from "@/lib/tokens";
import { DEFAULT_FILTERS, DEFAULT_STEALTH, type Profile, type PublicPartner } from "@/lib/types";
import { createSocketServer } from "@/server/socketServer";

const ALL_STEALTH = { hideOnline: true, hideTyping: true, hideReadReceipts: true,
  hideLocation: true, hideMood: true, invisibleEntrance: true, ghostBrowse: true };

describe("boost + reconnect (unit)", () => {
  it("allowance: Pro 3/day, free 1/week, admin kill-switch", () => {
    expect(boostAllowance("PRO", 0, null).remainingToday).toBe(3);
    expect(boostAllowance("PRO", 3, null).canBoost).toBe(false);
    expect(boostAllowance("FREE", 0, null).canBoost).toBe(true);
    expect(boostAllowance("FREE", 0, Date.now() - 1000).canBoost).toBe(false);
    expect(boostAllowance("FREE", 0, Date.now() - FREE_BOOST_COOLDOWN_MS - 1).canBoost).toBe(true);
    expect(boostAllowance("PRO", 0, null, Date.now(), 3, false).canBoost).toBe(false);
  });
  it("reconnect visibility: 24h expiry, blocked + stealth excluded, bots kept labelled", () => {
    const now = Date.now();
    const rows = [
      { actorId: "a", metAt: now - 1000, isBot: false, stealthHidden: false, blocked: false },
      { actorId: "b", metAt: now - 25 * 3600 * 1000, isBot: false, stealthHidden: false, blocked: false },
      { actorId: "c", metAt: now - 1000, isBot: false, stealthHidden: true, blocked: false },
      { actorId: "d", metAt: now - 1000, isBot: false, stealthHidden: false, blocked: true },
      { actorId: "bot_x", metAt: now - 2000, isBot: true, stealthHidden: false, blocked: false }
    ];
    expect(visibleReconnect(rows, now).map((r) => r.actorId)).toEqual(["a", "bot_x"]);
  });
  it("boosted seekers ordered first, then Pro, then wait", () => {
    const mk = (id: string, tier: "FREE" | "PRO", joinedAt: number, boosted = false): QueueEntry => ({
      actorId: id, socketId: id, profile: { alias: id, age: 26, gender: "ANY", country: "", city: "" } as Profile,
      filters: DEFAULT_FILTERS, tier, joinedAt, blockedActorIds: new Set(), boosted
    });
    const ordered = orderSeekers([mk("free-old", "FREE", 1), mk("pro", "PRO", 5), mk("boosted", "FREE", 9, true)]);
    expect(ordered.map((e) => e.actorId)).toEqual(["boosted", "pro", "free-old"]);
  });
});

describe("boost + reconnect (socket, server-enforced)", () => {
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
    country: "Spain", city: "Madrid", ...(stealth ? { stealth } : {}) });

  beforeAll(async () => {
    store = new MemoryStore();
    await store.setSystemConfig("system", { botsEnabled: false, botsFillDelayMs: 60000 }, "test");
    httpServer = createServer();
    createSocketServer(httpServer, store);
    await new Promise<void>((resolve) => httpServer.listen(0, resolve));
    baseUrl = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  });
  afterAll(async () => {
    for (const c of clients) c.disconnect();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  it("free boost activates once, spotlight shows boosted human to others", async () => {
    const a = await connect("Booster");
    const b = await connect("SpotWatcher");
    const stateP = waitFor<{ active: boolean; expiresAt: number }>(a.socket, EVENTS.boostState);
    a.socket.emit(EVENTS.boostActivate, { profile: profile("Booster") });
    const state = await stateP;
    expect(state.active).toBe(true);
    expect(state.expiresAt).toBeGreaterThan(Date.now());
    const spotP = waitFor<{ people: PublicPartner[] }>(b.socket, EVENTS.spotlightState);
    b.socket.emit(EVENTS.spotlightList);
    const spot = await spotP;
    expect(spot.people.some((p) => p.alias === "Booster" && p.boosted && !p.isBot)).toBe(true);
    a.socket.disconnect(); b.socket.disconnect();
  });

  it("stealth user cannot boost/spotlight", async () => {
    const a = await connect("StealthBooster", "PRO");
    a.socket.emit(EVENTS.stealthUpdate, { stealth: ALL_STEALTH });
    await waitFor(a.socket, EVENTS.stealthState);
    const errP = waitFor<{ message: string }>(a.socket, EVENTS.chatError);
    a.socket.emit(EVENTS.boostActivate, { profile: profile("StealthBooster", ALL_STEALTH) });
    const err = await errP;
    expect(err.message).toContain("Stealth is on");
    a.socket.disconnect();
  });

  it("reconnect: free sees honest count only; Pro lists + mutual-consent rematch", async () => {
    const a = await connect("MetA", "PRO");
    const b = await connect("MetB");
    const matchA = waitFor<{ roomId: string }>(a.socket, EVENTS.matchFound);
    const matchB = waitFor<{ roomId: string }>(b.socket, EVENTS.matchFound);
    a.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: profile("MetA"), filters: DEFAULT_FILTERS, mode: "solo" });
    b.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { ...profile("MetB"), gender: "MALE" }, filters: DEFAULT_FILTERS, mode: "solo" });
    await Promise.all([matchA, matchB]);
    // Free side: count only, no people.
    const freeP = waitFor<{ count: number; people: PublicPartner[] }>(b.socket, EVENTS.reconnectState);
    b.socket.emit(EVENTS.reconnectList);
    const freeState = await freeP;
    expect(freeState.count).toBeGreaterThanOrEqual(1);
    expect(freeState.people).toEqual([]);
    // Free cannot initiate.
    const errP = waitFor<{ message: string }>(b.socket, EVENTS.chatError);
    b.socket.emit(EVENTS.reconnectRequest, { targetActorId: a.actor.id });
    expect((await errP).message).toContain("Pro feature");
    // End chat, then Pro initiates; other accepts free -> rematch.
    b.socket.emit(EVENTS.queueLeave);
    const endedP = waitFor(a.socket, EVENTS.matchEnded);
    b.socket.disconnect();
    await endedP.catch(() => undefined);
    const b2token = signToken({ sub: b.actor.id, kind: "anon" });
    const b2 = ioClient(baseUrl, { path: "/socket.io", auth: { token: b2token }, transports: ["websocket"] });
    clients.push(b2);
    await waitFor(b2, EVENTS.sessionReady);
    const proP = waitFor<{ count: number; people: PublicPartner[] }>(a.socket, EVENTS.reconnectState);
    a.socket.emit(EVENTS.reconnectList);
    const proState = await proP;
    expect(proState.people.some((p) => p.actorId === b.actor.id)).toBe(true);
    const inviteP = waitFor<{ fromActorId: string }>(b2, EVENTS.reconnectInvite);
    a.socket.emit(EVENTS.reconnectRequest, { targetActorId: b.actor.id });
    const invite = await inviteP;
    expect(invite.fromActorId).toBe(a.actor.id);
    const rematchA = waitFor<{ partner: PublicPartner }>(a.socket, EVENTS.matchFound);
    const rematchB = waitFor<{ partner: PublicPartner }>(b2, EVENTS.matchFound);
    b2.emit(EVENTS.reconnectRespond, { fromActorId: a.actor.id, accept: true });
    const [ra, rb] = await Promise.all([rematchA, rematchB]);
    expect(ra.partner.alias).toBe("MetB");
    expect(rb.partner.alias).toBe("MetA");
    a.socket.disconnect(); b2.disconnect();
  });

  it("blocked person never listed in reconnect", async () => {
    const a = await connect("BlockLister", "PRO");
    const b = await connect("BlockedOne");
    const matchA = waitFor(a.socket, EVENTS.matchFound);
    const matchB = waitFor(b.socket, EVENTS.matchFound);
    a.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: profile("BlockLister"), filters: DEFAULT_FILTERS, mode: "solo" });
    b.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { ...profile("BlockedOne"), gender: "MALE" }, filters: DEFAULT_FILTERS, mode: "solo" });
    await Promise.all([matchA, matchB]);
    a.socket.emit(EVENTS.blockUser, { targetActorId: b.actor.id });
    await new Promise((r) => setTimeout(r, 400));
    const stateP = waitFor<{ people: PublicPartner[] }>(a.socket, EVENTS.reconnectState);
    a.socket.emit(EVENTS.reconnectList);
    const state = await stateP;
    expect(state.people.some((p) => p.actorId === b.actor.id)).toBe(false);
    a.socket.disconnect(); b.socket.disconnect();
  });
});
