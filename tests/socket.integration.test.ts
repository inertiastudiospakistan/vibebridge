import { createServer, type Server as HttpServer } from "http";
import type { AddressInfo } from "net";
import { io as ioClient, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { EVENTS } from "@/lib/events";
import { MemoryStore } from "@/lib/store";
import { signToken } from "@/lib/tokens";
import { DEFAULT_FILTERS, type Profile } from "@/lib/types";
import { createSocketServer } from "@/server/socketServer";

let httpServer: HttpServer;
let baseUrl: string;
let store: MemoryStore;
const clients: Socket[] = [];

function waitFor<T>(socket: Socket, event: string, timeoutMs = 8000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timed out waiting for ${event}`)), timeoutMs);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

async function connectClient(alias: string, profile: Partial<Profile> = {}) {
  const actor = await store.createAnon({ alias, age: 25, ...profile });
  const token = signToken({ sub: actor.id, kind: "anon" });
  const socket = ioClient(baseUrl, { path: "/socket.io", auth: { token }, transports: ["websocket"] });
  clients.push(socket);
  await waitFor(socket, EVENTS.sessionReady);
  return { actor, socket };
}

beforeAll(async () => {
  store = new MemoryStore();
  httpServer = createServer();
  createSocketServer(httpServer, store);
  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const address = httpServer.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  for (const client of clients) client.disconnect();
  await new Promise<void>((resolve) => httpServer.close(() => resolve()));
});

describe("socket flows", () => {
  it("matches two strangers, chats, shares a photo message, signals a call, befriends, then skips", async () => {
    const a = await connectClient("Alpha", { gender: "MALE", country: "United Kingdom", city: "London" });
    const b = await connectClient("Beta", { gender: "FEMALE", country: "United Kingdom", city: "London" });

    const aMatched = waitFor<{ roomId: string; partner: { alias: string } }>(a.socket, EVENTS.matchFound);
    const bMatched = waitFor<{ roomId: string; partner: { alias: string } }>(b.socket, EVENTS.matchFound);
    a.socket.emit(EVENTS.queueJoin, { ageAttested: true,
      profile: { alias: "Alpha", age: 25, gender: "MALE", country: "United Kingdom", city: "London" },
      filters: { ...DEFAULT_FILTERS, gender: "FEMALE", country: "United Kingdom" }
    });
    b.socket.emit(EVENTS.queueJoin, { ageAttested: true,
      profile: { alias: "Beta", age: 24, gender: "FEMALE", country: "United Kingdom", city: "London" },
      filters: { ...DEFAULT_FILTERS, gender: "MALE", country: "United Kingdom" }
    });
    const [matchA, matchB] = await Promise.all([aMatched, bMatched]);
    expect(matchA.roomId).toBe(matchB.roomId);
    expect(matchA.partner.alias).toBe("Beta");
    const roomId = matchA.roomId;

    // text chat
    const bGotText = waitFor<{ text: string }>(b.socket, EVENTS.chatMessage);
    a.socket.emit(EVENTS.chatSend, { roomId, text: "hello from Alpha" });
    expect((await bGotText).text).toBe("hello from Alpha");

    // photo message (imageUrl produced by the upload flow)
    const aGotPhoto = waitFor<{ imageUrl: string }>(a.socket, EVENTS.chatMessage);
    b.socket.emit(EVENTS.chatSend, { roomId, imageUrl: "/uploads/img_test123.jpg" });
    expect((await aGotPhoto).imageUrl).toBe("/uploads/img_test123.jpg");

    // call signaling: invite -> incoming, accept -> accepted, offer/answer/ice relay
    const bIncoming = waitFor<{ fromAlias: string }>(b.socket, EVENTS.callIncoming);
    a.socket.emit(EVENTS.callInvite, { roomId });
    expect((await bIncoming).fromAlias).toBe("Alpha");
    const aAccepted = waitFor(a.socket, EVENTS.callAccepted);
    b.socket.emit(EVENTS.callAccept, { roomId });
    await aAccepted;
    const bOffer = waitFor<{ sdp: { type: string } }>(b.socket, EVENTS.webrtcOffer);
    a.socket.emit(EVENTS.webrtcOffer, { roomId, sdp: { type: "offer", sdp: "fake" } });
    expect((await bOffer).sdp.type).toBe("offer");
    const aIce = waitFor(b.socket, EVENTS.webrtcIce);
    a.socket.emit(EVENTS.webrtcIce, { roomId, candidate: { candidate: "candidate:1" } });
    await aIce;
    const bCallEnded = waitFor(b.socket, EVENTS.callEnded);
    a.socket.emit(EVENTS.callEnd, { roomId });
    await bCallEnded;

    // friend request + accept
    const bRequest = waitFor<{ id: string; fromAlias: string }>(b.socket, EVENTS.friendRequestReceived);
    a.socket.emit(EVENTS.friendRequest, { targetActorId: b.actor.id });
    const request = await bRequest;
    expect(request.fromAlias).toBe("Alpha");
    const aFriendUpdated = waitFor<{ status: string }>(a.socket, EVENTS.friendUpdated);
    b.socket.emit(EVENTS.friendRespond, { requestId: request.id, accept: true });
    expect((await aFriendUpdated).status).toBe("friends");
    expect(await store.areFriends(a.actor.id, b.actor.id)).toBe(true);

    // skip ends the stranger room for the partner and re-queues the skipper
    const bEnded = waitFor<{ message: string }>(b.socket, EVENTS.matchEnded);
    a.socket.emit(EVENTS.matchSkip, {
      profile: { alias: "Alpha", age: 25, gender: "MALE", country: "United Kingdom", city: "London" },
      filters: DEFAULT_FILTERS
    });
    expect((await bEnded).message).toBe("Chat ended");
    a.socket.emit(EVENTS.queueLeave);
  });

  it("silently ends the match on a severe underage signal with only a generic message", async () => {
    const c = await connectClient("Gamma", { age: 30 });
    const d = await connectClient("Delta", { age: 28 });
    const cMatched = waitFor<{ roomId: string }>(c.socket, EVENTS.matchFound);
    const dMatched = waitFor<{ roomId: string }>(d.socket, EVENTS.matchFound);
    c.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { alias: "Gamma", age: 30 }, filters: DEFAULT_FILTERS });
    d.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { alias: "Delta", age: 28 }, filters: DEFAULT_FILTERS });
    const [matchC] = await Promise.all([cMatched, dMatched]);

    const dEnded = waitFor<{ message: string; reason: string }>(d.socket, EVENTS.matchEnded);
    const cEnded = waitFor<{ message: string }>(c.socket, EVENTS.matchEnded);
    c.socket.emit(EVENTS.chatSend, { roomId: matchC.roomId, text: "im 1 4 btw" });
    const ended = await dEnded;
    await cEnded;
    expect(ended.message).toBe("Chat ended");
    expect(JSON.stringify(ended)).not.toMatch(/risk|score|underage|minor/i);
    const gamma = await store.getActor(c.actor.id);
    expect(gamma?.riskScore).toBe(100);
    expect(gamma?.blocked).toBe(true);
  });

  it("block prevents future pairing", async () => {
    const e = await connectClient("Echo", { age: 26 });
    const f = await connectClient("Foxtrot", { age: 26 });
    await store.addBlock(e.actor.id, f.actor.id);
    let matched = false;
    e.socket.on(EVENTS.matchFound, () => { matched = true; });
    f.socket.on(EVENTS.matchFound, () => { matched = true; });
    e.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { alias: "Echo", age: 26 }, filters: DEFAULT_FILTERS });
    f.socket.emit(EVENTS.queueJoin, { ageAttested: true, profile: { alias: "Foxtrot", age: 26 }, filters: DEFAULT_FILTERS });
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(matched).toBe(false);
    e.socket.emit(EVENTS.queueLeave);
    f.socket.emit(EVENTS.queueLeave);
  });
});
