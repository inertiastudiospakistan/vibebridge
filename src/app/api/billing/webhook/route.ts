import { NextResponse } from "next/server";
import {
  applyBillingEvent, parseGenericEvent, verifyGenericWebhook, type ProviderName
} from "@/lib/billing/providers";

/**
 * Unified webhook: /api/billing/webhook?provider=stripe|safepay|payfast|verotel
 * Signature-verified, deduped by BillingEvent ledger, payment_status checked
 * (Stripe), entitlement applied through one state machine.
 */
export async function POST(request: Request) {
  const provider = (new URL(request.url).searchParams.get("provider") || "stripe") as ProviderName;
  const rawBody = await request.text();

  if (provider === "stripe") {
    if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) {
      if (process.env.NODE_ENV === "production") {
        return NextResponse.json({ error: "Webhook not configured" }, { status: 503 });
      }
      // Dev demo event fallthrough below.
    } else {
      const Stripe = (await import("stripe")).default;
      const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
      let event: { id: string; type: string; data: { object: Record<string, unknown> } };
      try {
        event = stripe.webhooks.constructEvent(
          rawBody,
          request.headers.get("stripe-signature") ?? "",
          process.env.STRIPE_WEBHOOK_SECRET
        ) as unknown as typeof event;
      } catch {
        return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
      }
      const object = event.data.object;
      const metadata = (object.metadata as Record<string, string> | undefined) ?? {};
      const actorId = String(object.client_reference_id ?? metadata.actorId ?? "");
      const planId = String(metadata.planId ?? "usd_monthly");
      if (event.type === "checkout.session.completed") {
        if (object.payment_status !== "paid" && object.payment_status !== "no_payment_required") {
          return NextResponse.json({ received: true, applied: false, reason: "unpaid" });
        }
        const result = await applyBillingEvent("stripe", {
          eventId: event.id, type: "paid", actorId, planId,
          providerRef: String(object.id ?? "")
        });
        return NextResponse.json({ received: true, ...result });
      }
      if (event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") {
        const status = String(object.status ?? "");
        const active = event.type.endsWith("updated") && (status === "active" || status === "trialing");
        const result = await applyBillingEvent("stripe", {
          eventId: event.id,
          type: active ? "subscription_active" : "subscription_cancelled",
          actorId, planId, providerRef: String(object.id ?? "")
        });
        return NextResponse.json({ received: true, ...result });
      }
      if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
        const result = await applyBillingEvent("stripe", {
          eventId: event.id, type: "refunded", actorId, planId,
          providerRef: String(object.id ?? "")
        });
        return NextResponse.json({ received: true, ...result });
      }
      return NextResponse.json({ received: true, applied: false });
    }
  }

  if (!verifyGenericWebhook(provider, rawBody, request.headers)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    // Some gateways POST form-encoded IPN.
    body = Object.fromEntries(new URLSearchParams(rawBody)) as Record<string, unknown>;
  }
  const event = parseGenericEvent(provider, body);
  const result = await applyBillingEvent(provider, event);
  return NextResponse.json({ received: true, ...result });
}
