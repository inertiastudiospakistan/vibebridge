import { NextResponse } from "next/server";
import { actorFromRequest } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { rateLimit } from "@/lib/rateLimit";
import { riskState } from "@/lib/riskEngine";

/** GET: friends + pending requests for the current session/user. */
export async function GET() {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const store = getStore();
  const [friends, requests] = await Promise.all([
    store.listFriends(actor.id),
    store.listFriendRequests(actor.id)
  ]);
  return NextResponse.json({
    friends: friends.map((f) => ({
      actorId: f.actorId, alias: f.profile.alias,
      country: f.profile.country, city: f.profile.city, online: false
    })),
    requests
  });
}

/** POST { targetActorId }: send a friend request over REST (socket is primary). */
export async function POST(request: Request) {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { targetActorId?: string };
  if (!body.targetActorId || body.targetActorId === actor.id) {
    return NextResponse.json({ error: "Invalid target." }, { status: 400 });
  }
  const limit = await rateLimit(`friend:actor:${actor.id}`, 30, 600);
  if (!limit.allowed) return NextResponse.json({ error: "Too many requests." }, { status: 429 });
  if (riskState(actor.riskScore).restrictEscalations) {
    return NextResponse.json({ error: "Friend requests are unavailable right now." }, { status: 403 });
  }
  const store = getStore();
  if (await store.areFriends(actor.id, body.targetActorId)) {
    return NextResponse.json({ status: "friends" });
  }
  const friendRequest = await store.createFriendRequest(actor.id, body.targetActorId);
  return NextResponse.json({ status: "requested", request: friendRequest });
}
