import { NextResponse } from "next/server";
import { actorFromRequest, publicActor, sessionCookieOptions, SESSION_COOKIE, tokenForActor } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { sanitizeProfile, type Profile } from "@/lib/types";
import { getIceServers } from "@/lib/turnConfig";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { trackEvent } from "@/lib/analytics";

/** GET: return current session, creating an anonymous one if needed. No signup required. */
export async function GET(request: Request) {
  let actor = await actorFromRequest();
  if (!actor) {
    const limit = await rateLimit(`session:ip:${clientIp(request)}`, 60, 600);
    if (!limit.allowed) {
      return NextResponse.json({ error: "Too many sessions. Try again later." }, { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } });
    }
  }
  let created = false;
  if (!actor) {
    actor = await getStore().createAnon();
    created = true;
  }
  const token = tokenForActor(actor);
  const response = NextResponse.json({
    ...publicActor(actor),
    token,
    iceServers: getIceServers(actor.id)
  });
  if (created) {
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    void trackEvent("session_created", { actorId: actor.id });
  }
  return response;
}

/** PATCH: update own profile (alias/age/gender/country/city). */
export async function PATCH(request: Request) {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { profile?: Partial<Profile> };
  const profile = sanitizeProfile({ ...actor.profile, ...body.profile }, actor.profile.alias);
  const updated = await getStore().updateProfile(actor.id, profile);
  if (!updated) return NextResponse.json({ error: "Session not found" }, { status: 404 });
  return NextResponse.json(publicActor(updated));
}
