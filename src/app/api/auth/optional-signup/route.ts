import { NextResponse } from "next/server";
import { actorFromRequest, publicActor, sessionCookieOptions, SESSION_COOKIE, tokenForActor } from "@/lib/auth";
import { getStore } from "@/lib/store";
import { hashPassword, verifyPassword } from "@/lib/tokens";
import { sanitizeProfile, type Profile } from "@/lib/types";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/**
 * Optional account upgrade / sign-in. Guests keep chatting without this.
 * Body: { email, password, mode: "signup" | "signin" | "demo", profile? }
 * Upgrading a guest keeps the same actorId, so friends/history carry over.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    email?: string; password?: string; mode?: string; profile?: Partial<Profile>;
  };
  const store = getStore();
  const ipLimit = await rateLimit(`auth:ip:${clientIp(request)}`, 20, 600);
  if (!ipLimit.allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(ipLimit.retryAfterSeconds) } });
  }
  const current = await actorFromRequest();

  if (body.mode === "demo") {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_LOCAL_MODE !== "true") {
      return NextResponse.json({ error: "Demo sign-in is disabled in production." }, { status: 403 });
    }
    const email = `demo-${Date.now()}@vibebridge.local`;
    const actor = await store.createUser({
      id: current?.kind === "anon" ? current.id : undefined,
      email,
      passwordHash: await hashPassword(`demo-${Date.now()}-${Math.random()}`),
      profile: sanitizeProfile({ ...(current?.profile ?? {}), ...body.profile }),
      tier: current?.tier,
      riskScore: current?.riskScore
    });
    const token = tokenForActor(actor);
    const response = NextResponse.json({ ...publicActor(actor), token });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  }

  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  }
  if (password.length < 8) {
    return NextResponse.json({ error: "Password must be at least 8 characters." }, { status: 400 });
  }

  if (body.mode === "signin") {
    const emailLimit = await rateLimit(`auth:email:${email}`, 10, 900);
    if (!emailLimit.allowed) {
      return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429, headers: { "Retry-After": String(emailLimit.retryAfterSeconds) } });
    }
    const user = await store.getUserByEmail(email);
    if (!user || !user.passwordHash || !(await verifyPassword(password, user.passwordHash))) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }
    const token = tokenForActor(user);
    const response = NextResponse.json({ ...publicActor(user), token });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    return response;
  }

  // signup (default)
  const existing = await store.getUserByEmail(email);
  if (existing) {
    return NextResponse.json({ error: "That email already has an account. Sign in instead." }, { status: 409 });
  }
  const actor = await store.createUser({
    id: current?.kind === "anon" ? current.id : undefined,
    email,
    passwordHash: await hashPassword(password),
    profile: sanitizeProfile({ ...(current?.profile ?? {}), ...body.profile }),
    tier: current?.tier,
    riskScore: current?.riskScore
  });
  const token = tokenForActor(actor);
  const response = NextResponse.json({ ...publicActor(actor), token });
  response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  return response;
}
