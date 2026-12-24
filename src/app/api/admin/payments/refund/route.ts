import { NextResponse } from "next/server";
import { requireAdmin, writeAudit } from "@/lib/adminAuth";
import { listPayments, recordPayment, revokePro } from "@/lib/billing/providers";
import { newId } from "@/lib/tokens";

/** POST { paymentId, reason } — records refund, revokes Pro. Provider-side
 *  refund executes via Stripe when the payment carries a Stripe ref. */
export async function POST(request: Request) {
  const gate = await requireAdmin(request, "payments:refund");
  if ("response" in gate) return gate.response;
  const body = (await request.json().catch(() => ({}))) as { paymentId?: string; reason?: string };
  const reason = String(body.reason ?? "").trim();
  if (!body.paymentId || !reason) {
    return NextResponse.json({ error: "paymentId and reason are required." }, { status: 400 });
  }
  const payments = await listPayments(1000);
  const payment = payments.find((p) => p.id === body.paymentId);
  if (!payment) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
  if (payment.status !== "paid") return NextResponse.json({ error: "Only paid payments can be refunded." }, { status: 400 });

  let providerNote = "recorded; execute in provider dashboard";
  if (payment.provider === "stripe" && process.env.STRIPE_SECRET_KEY && payment.providerRef.startsWith("pi_")) {
    const Stripe = (await import("stripe")).default;
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    await stripe.refunds.create({ payment_intent: payment.providerRef });
    providerNote = "stripe refund created";
  }
  await recordPayment({
    id: newId("pay"), provider: payment.provider, actorId: payment.actorId, planId: payment.planId,
    amountMinor: -payment.amountMinor, currency: payment.currency, status: "refunded",
    providerRef: payment.providerRef, createdAt: new Date().toISOString()
  });
  await revokePro(payment.actorId, "refunded");
  await writeAudit(gate.admin, "payments.refund", payment.id, providerNote, reason);
  return NextResponse.json({ ok: true, providerNote });
}
