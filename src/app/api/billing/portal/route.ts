import { NextResponse } from "next/server";
import { actorFromRequest } from "@/lib/auth";
import { getEntitlement, listPayments } from "@/lib/billing/providers";

/** Manage-billing summary + Stripe portal link when a Stripe customer exists. */
export async function POST() {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const entitlement = getEntitlement(actor.id);
  const payments = (await listPayments(200)).filter((p) => p.actorId === actor.id);
  if (entitlement.provider === "stripe" && process.env.STRIPE_SECRET_KEY) {
    const Stripe = (await import("stripe")).default;
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const customers = actor.email
      ? await stripe.customers.list({ email: actor.email, limit: 1 })
      : { data: [] as Array<{ id: string }> };
    if (customers.data[0]) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      const portal = await stripe.billingPortal.sessions.create({
        customer: customers.data[0].id,
        return_url: `${appUrl}/`
      });
      return NextResponse.json({ portalUrl: portal.url, entitlement, payments });
    }
  }
  return NextResponse.json({ portalUrl: null, entitlement, payments });
}
