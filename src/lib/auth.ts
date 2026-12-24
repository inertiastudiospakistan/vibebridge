import { cookies, headers } from "next/headers";
import { verifyToken, signToken } from "./tokens";
import { getStore, type Actor } from "./store";

export const SESSION_COOKIE = "vibebridge_session";

export async function actorFromRequest(): Promise<Actor | null> {
  const headerStore = await headers();
  const auth = headerStore.get("authorization");
  let token: string | undefined;
  if (auth?.startsWith("Bearer ")) token = auth.slice(7);
  if (!token) {
    const cookieStore = await cookies();
    token = cookieStore.get(SESSION_COOKIE)?.value;
  }
  const payload = verifyToken(token);
  if (!payload) return null;
  return getStore().getActor(payload.sub);
}

export function tokenForActor(actor: Actor): string {
  return signToken({ sub: actor.id, kind: actor.kind });
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30
  };
}

export function publicActor(actor: Actor) {
  return {
    actorId: actor.id,
    kind: actor.kind,
    email: actor.email,
    profile: actor.profile,
    tier: actor.tier
    // riskScore / blocked are intentionally never exposed to the client.
  };
}
