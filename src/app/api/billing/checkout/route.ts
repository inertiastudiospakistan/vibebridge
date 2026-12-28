import { NextResponse } from "next/server";
import { actorFromRequest, sessionCookieOptions, SESSION_COOKIE, tokenForActor } from "@/lib/auth";
import { getPlan } from "@/lib/billing/plans";
import { createCheckout, pickProvider } from "@/lib/billing/providers";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { getStore } from "@/lib/store";
import { newId } from "@/lib/tokens";
import { trackEvent } from "@/lib/analytics";

/**
 * POST { planId?, provider?, idempotencyKey? }
 * Guest-to-Pro: no account wall — a guest session is minted if needed and
 * Pro attaches to that actorId; creating an account later keeps it.
 * USD plans route Verotel -> Stripe -> demo (local only).
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    planId?: string; provider?: string; idempotencyKey?: string;
  };
  let actor = await actorFromRequest();
  let minted = false;
  if (!actor) {
    actor = await getStore().createAnon();
    minted = true;
  }
  const ip = clientIp(request);
  const [byIp, byActor] = await Promise.all([
    rateLimit(`checkout-ip:${ip}`, 20, 600),
    rateLimit(`checkout-actor:${actor.id}`, 10, 600)
  ]);
  if (!byIp.allowed || !byActor.allowed) {
    return NextResponse.json({ error: "Too many checkout attempts. Wait a few minutes." }, { status: 429 });
  }
  const plan = await getPlan(body.planId || "usd_30day");
  if (!plan) return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
  const idempotencyKey =
    request.headers.get("idempotency-key") || body.idempotencyKey || newId("chk");
  void trackEvent("checkout_attempt", { actorId: actor.id, props: { planId: plan.id } });
  try {
    const provider = pickProvider(plan, body.provider);
    const result = await createCheckout({ actor, plan, provider, idempotencyKey });
    void trackEvent("checkout_success", { actorId: actor.id, props: { planId: plan.id, provider } });
    const response = NextResponse.json({ ...result, planId: plan.id, actorId: actor.id });
    if (minted) response.cookies.set(SESSION_COOKIE, tokenForActor(actor), sessionCookieOptions());
    return response;
  } catch (error) {
    void trackEvent("checkout_failure", { actorId: actor.id, props: { planId: plan.id } });
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Checkout failed." },
      { status: 503 }
    );
  }
}

/** Legacy demo downgrade (dev only). Production cancellation: /api/billing/cancel. */
export async function DELETE() {
  if (process.env.NODE_ENV === "production" && process.env.ALLOW_DEMO_BILLING !== "true") {
    return NextResponse.json({ error: "Use /api/billing/cancel." }, { status: 400 });
  }
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const { revokePro } = await import("@/lib/billing/providers");
  await revokePro(actor.id, "refunded");
  return NextResponse.json({ mode: "demo", tier: "FREE" });
}
