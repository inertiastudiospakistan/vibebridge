import crypto from "crypto";
import { getStore, type Actor } from "../store";
import { newId } from "../tokens";
import { getPlan, type PricePlan } from "./plans";

// Provider abstraction (docs/10/13): Safepay/PayFast for Pakistan payers
// (JazzCash/Easypaisa/Raast/PayPak, PKR passes), Verotel/Stripe for
// international currency withdrawable to Pakistan, demo for local testing.
// Every adapter is env-gated; all rails write one entitlement state.

export type ProviderName = "demo" | "safepay" | "payfast" | "stripe" | "verotel";

export interface CheckoutResult {
  mode: ProviderName;
  checkoutUrl?: string;
  tier?: "PRO";
  expiresAt?: string;
  message?: string;
}

export interface PaymentRecord {
  id: string;
  provider: ProviderName;
  actorId: string;
  planId: string;
  amountMinor: number;
  currency: string;
  status: "pending" | "paid" | "failed" | "refunded" | "cancelled";
  providerRef: string;
  createdAt: string;
}

export interface Entitlement {
  actorId: string;
  tier: "FREE" | "PRO";
  provider: ProviderName | null;
  planId: string | null;
  expiresAt: string | null;
  cancelAtPeriodEnd: boolean;
}

const globalBilling = globalThis as unknown as {
  vibebridgePayments?: PaymentRecord[];
  vibebridgeEntitlements?: Map<string, Entitlement>;
  vibebridgeBillingEvents?: Set<string>;
  vibebridgeCheckoutIdempotency?: Map<string, CheckoutResult>;
};

function payments(): PaymentRecord[] {
  if (!globalBilling.vibebridgePayments) globalBilling.vibebridgePayments = [];
  return globalBilling.vibebridgePayments;
}
function entitlements(): Map<string, Entitlement> {
  if (!globalBilling.vibebridgeEntitlements) globalBilling.vibebridgeEntitlements = new Map();
  return globalBilling.vibebridgeEntitlements;
}

export async function recordPayment(record: PaymentRecord): Promise<void> {
  payments().push(record);
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const writer = store.recordPayment ?? store.createPayment;
    if (typeof writer === "function") await (writer as (r: PaymentRecord) => Promise<unknown>).call(store, record);
  } catch { /* memory ledger remains */ }
}

export async function listPayments(limit = 200): Promise<PaymentRecord[]> {
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const reader = store.listPayments;
    if (typeof reader === "function") {
      const rows = (await (reader as (n: number) => Promise<PaymentRecord[]>).call(store, limit)) as PaymentRecord[];
      if (Array.isArray(rows) && rows.length > 0) return rows;
    }
  } catch { /* memory below */ }
  return [...payments()].slice(-limit).reverse();
}

export function getEntitlement(actorId: string): Entitlement {
  return entitlements().get(actorId) ?? {
    actorId, tier: "FREE", provider: null, planId: null, expiresAt: null, cancelAtPeriodEnd: false
  };
}

/** Grant/extend Pro. Prepaid passes stack from max(now, current expiry). */
export async function grantPro(
  actorId: string,
  provider: ProviderName,
  plan: PricePlan
): Promise<Entitlement> {
  const current = getEntitlement(actorId);
  const base = current.expiresAt && new Date(current.expiresAt).getTime() > Date.now()
    ? new Date(current.expiresAt).getTime()
    : Date.now();
  const entitlement: Entitlement = {
    actorId,
    tier: "PRO",
    provider,
    planId: plan.id,
    expiresAt: new Date(base + plan.days * 24 * 60 * 60 * 1000).toISOString(),
    cancelAtPeriodEnd: false
  };
  entitlements().set(actorId, entitlement);
  const store = getStore();
  await store.setTier(actorId, "PRO");
  const actor = await store.getActor(actorId);
  if (actor?.kind === "user") {
    await store.upsertSubscription(actorId, { status: "active" }).catch(() => undefined);
  }
  try {
    const anyStore = store as unknown as Record<string, unknown>;
    const setter = anyStore.setEntitlement ?? anyStore.upsertEntitlement;
    if (typeof setter === "function") await (setter as (e: Entitlement) => Promise<unknown>).call(store, entitlement);
  } catch { /* memory remains */ }
  return entitlement;
}

export async function revokePro(actorId: string, reason: "cancelled" | "refunded" | "expired"): Promise<Entitlement> {
  const current = getEntitlement(actorId);
  // Cancel-at-period-end: prepaid time already bought is honoured.
  if (reason === "cancelled" && current.expiresAt && new Date(current.expiresAt).getTime() > Date.now()) {
    const kept = { ...current, cancelAtPeriodEnd: true };
    entitlements().set(actorId, kept);
    return kept;
  }
  const entitlement: Entitlement = { ...current, tier: "FREE", expiresAt: null, cancelAtPeriodEnd: false };
  entitlements().set(actorId, entitlement);
  await getStore().setTier(actorId, "FREE");
  return entitlement;
}

/** Lazy expiry check — call on session/checkout reads so passes lapse cleanly. */
export async function refreshEntitlement(actor: Actor): Promise<Entitlement> {
  const entitlement = getEntitlement(actor.id);
  if (entitlement.tier === "PRO" && entitlement.expiresAt && new Date(entitlement.expiresAt).getTime() <= Date.now()) {
    return revokePro(actor.id, "expired");
  }
  if (entitlement.tier === "FREE" && actor.tier === "PRO" && !entitlement.provider) {
    // Tier granted outside billing (admin override / legacy) — respect it.
    return { ...entitlement, tier: "PRO" };
  }
  return entitlement;
}

/** Webhook dedupe: insert-first ledger, true = already processed. */
export async function billingEventSeen(provider: string, eventId: string): Promise<boolean> {
  const key = `${provider}:${eventId}`;
  if (!globalBilling.vibebridgeBillingEvents) globalBilling.vibebridgeBillingEvents = new Set();
  if (globalBilling.vibebridgeBillingEvents.has(key)) return true;
  globalBilling.vibebridgeBillingEvents.add(key);
  try {
    const store = getStore() as unknown as Record<string, unknown>;
    const recorder = store.recordBillingEvent ?? store.insertBillingEvent;
    if (typeof recorder === "function") {
      const inserted = await (recorder as (p: string, e: string) => Promise<boolean>).call(store, provider, eventId);
      if (inserted === false) return true;
    }
  } catch { /* memory dedupe still applied */ }
  return false;
}

export function providerConfigured(provider: ProviderName): boolean {
  switch (provider) {
    case "demo": return process.env.NODE_ENV !== "production" || process.env.ALLOW_DEMO_BILLING === "true";
    case "stripe": return Boolean(process.env.STRIPE_SECRET_KEY);
    case "safepay": return Boolean(process.env.SAFEPAY_API_KEY && process.env.SAFEPAY_SECRET_KEY);
    case "payfast": return Boolean(process.env.PAYFAST_MERCHANT_ID && process.env.PAYFAST_SECURE_KEY);
    case "verotel": return Boolean(process.env.VEROTEL_SHOP_ID && process.env.VEROTEL_SECRET);
  }
}

export function pickProvider(plan: PricePlan, requested?: string): ProviderName {
  const candidates: ProviderName[] = requested
    ? [requested as ProviderName]
    : plan.region === "PK"
      ? ["payfast", "safepay", "demo"]
      : ["verotel", "stripe", "demo"];
  for (const candidate of candidates) {
    if (["demo", "safepay", "payfast", "stripe", "verotel"].includes(candidate) && providerConfigured(candidate)) {
      return candidate;
    }
  }
  throw new Error("No payment provider is configured for this plan yet.");
}

function hmacHex(secret: string, data: string, algo = "sha256"): string {
  return crypto.createHmac(algo, secret).update(data).digest("hex");
}

export async function createCheckout(input: {
  actor: Actor;
  plan: PricePlan;
  provider: ProviderName;
  idempotencyKey: string;
}): Promise<CheckoutResult> {
  const { actor, plan, provider, idempotencyKey } = input;
  if (!globalBilling.vibebridgeCheckoutIdempotency) globalBilling.vibebridgeCheckoutIdempotency = new Map();
  const cached = globalBilling.vibebridgeCheckoutIdempotency.get(idempotencyKey);
  if (cached) return cached;

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const successUrl = `${appUrl}/?pro=success`;
  const cancelUrl = `${appUrl}/?pro=cancelled`;
  let result: CheckoutResult;

  if (provider === "demo") {
    const entitlement = await grantPro(actor.id, "demo", plan);
    await recordPayment({
      id: newId("pay"), provider, actorId: actor.id, planId: plan.id,
      amountMinor: plan.amountMinor, currency: plan.currency, status: "paid",
      providerRef: idempotencyKey, createdAt: new Date().toISOString()
    });
    result = { mode: "demo", tier: "PRO", expiresAt: entitlement.expiresAt ?? undefined, message: "Pro enabled (demo mode)." };
  } else if (provider === "stripe") {
    const Stripe = (await import("stripe")).default;
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY as string);
    const isSubscription = plan.kind === "subscription";
    const session = await stripe.checkout.sessions.create(
      {
        mode: isSubscription ? "subscription" : "payment",
        line_items: [{
          price_data: {
            currency: plan.currency.toLowerCase(),
            unit_amount: plan.amountMinor,
            product_data: { name: `VibeBridge ${plan.name}` },
            ...(isSubscription
              ? { recurring: { interval: plan.days >= 365 ? "year" as const : "month" as const } }
              : {})
          },
          quantity: 1
        }],
        success_url: successUrl,
        cancel_url: cancelUrl,
        client_reference_id: actor.id,
        customer_email: actor.email ?? undefined,
        metadata: { actorId: actor.id, planId: plan.id },
        // The v1 bug: subscription webhooks carried no actorId. Fixed here.
        ...(isSubscription
          ? { subscription_data: { metadata: { actorId: actor.id, planId: plan.id } } }
          : { payment_intent_data: { metadata: { actorId: actor.id, planId: plan.id } } })
      },
      { idempotencyKey }
    );
    await recordPayment({
      id: newId("pay"), provider, actorId: actor.id, planId: plan.id,
      amountMinor: plan.amountMinor, currency: plan.currency, status: "pending",
      providerRef: session.id, createdAt: new Date().toISOString()
    });
    result = { mode: "stripe", checkoutUrl: session.url ?? undefined };
  } else if (provider === "safepay") {
    // Safepay hosted checkout: init order via API, redirect to checkout page.
    const environment = process.env.SAFEPAY_ENV === "production" ? "production" : "sandbox";
    const apiBase = environment === "production" ? "https://api.getsafepay.com" : "https://sandbox.api.getsafepay.com";
    const orderId = `${actor.id}:${plan.id}:${idempotencyKey}`.slice(0, 64);
    const response = await fetch(`${apiBase}/order/v1/init`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SFPY-MERCHANT-SECRET": process.env.SAFEPAY_SECRET_KEY as string
      },
      body: JSON.stringify({
        client: process.env.SAFEPAY_API_KEY,
        environment,
        amount: plan.amountMinor / 100,
        currency: plan.currency,
        order_id: orderId
      })
    });
    const data = (await response.json().catch(() => ({}))) as { data?: { token?: string } };
    const token = data.data?.token;
    if (!response.ok || !token) throw new Error("Safepay checkout could not be started. Try again.");
    const checkoutBase = environment === "production" ? "https://getsafepay.com/checkout/pay" : "https://sandbox.api.getsafepay.com/checkout/pay";
    const params = new URLSearchParams({
      env: environment,
      beacon: token,
      source: "custom",
      order_id: orderId,
      redirect_url: successUrl,
      cancel_url: cancelUrl
    });
    await recordPayment({
      id: newId("pay"), provider, actorId: actor.id, planId: plan.id,
      amountMinor: plan.amountMinor, currency: plan.currency, status: "pending",
      providerRef: orderId, createdAt: new Date().toISOString()
    });
    result = { mode: "safepay", checkoutUrl: `${checkoutBase}?${params.toString()}` };
  } else if (provider === "payfast") {
    // PayFast Pakistan hosted page (JazzCash/Easypaisa/Raast/PayPak/cards).
    const basketId = `${plan.id}-${idempotencyKey}`.slice(0, 64);
    const amount = (plan.amountMinor / 100).toFixed(2);
    const signature = hmacHex(
      process.env.PAYFAST_SECURE_KEY as string,
      `${process.env.PAYFAST_MERCHANT_ID}|${basketId}|${amount}|${plan.currency}|${actor.id}`
    );
    const params = new URLSearchParams({
      merchant_id: process.env.PAYFAST_MERCHANT_ID as string,
      basket_id: basketId,
      amount,
      currency: plan.currency,
      order_date: new Date().toISOString().slice(0, 10),
      success_url: successUrl,
      failure_url: cancelUrl,
      checkout_url: `${appUrl}/api/billing/webhook?provider=payfast`,
      customer_email: actor.email ?? "",
      signature,
      custom_actor_id: actor.id,
      custom_plan_id: plan.id
    });
    const base = process.env.PAYFAST_BASE_URL || "https://ipg1.apps.net.pk/Ecommerce/api/Transaction/PostTransaction";
    await recordPayment({
      id: newId("pay"), provider, actorId: actor.id, planId: plan.id,
      amountMinor: plan.amountMinor, currency: plan.currency, status: "pending",
      providerRef: basketId, createdAt: new Date().toISOString()
    });
    result = { mode: "payfast", checkoutUrl: `${base}?${params.toString()}` };
  } else {
    // Verotel FlexPay: signed startorder URL (adult-category biller, docs/13).
    const params: Record<string, string> = {
      version: "4",
      shopID: process.env.VEROTEL_SHOP_ID as string,
      priceAmount: (plan.amountMinor / 100).toFixed(2),
      priceCurrency: plan.currency,
      description: `VibeBridge ${plan.name}`,
      referenceID: `${actor.id}:${plan.id}:${idempotencyKey}`.slice(0, 64),
      successURL: successUrl,
      declineURL: cancelUrl
    };
    const signatureBase = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
    params.signature = crypto.createHash("sha1")
      .update(`${process.env.VEROTEL_SECRET}:${signatureBase}`)
      .digest("hex");
    await recordPayment({
      id: newId("pay"), provider, actorId: actor.id, planId: plan.id,
      amountMinor: plan.amountMinor, currency: plan.currency, status: "pending",
      providerRef: params.referenceID, createdAt: new Date().toISOString()
    });
    result = { mode: "verotel", checkoutUrl: `https://secure.verotel.com/startorder?${new URLSearchParams(params).toString()}` };
  }

  globalBilling.vibebridgeCheckoutIdempotency.set(idempotencyKey, result);
  return result;
}

// ---------------------------------------------------------------- webhooks --
export interface NormalizedBillingEvent {
  eventId: string;
  type: "paid" | "subscription_active" | "subscription_cancelled" | "refunded" | "failed" | "ignored";
  actorId: string;
  planId: string;
  providerRef: string;
}

export function verifyGenericWebhook(provider: ProviderName, rawBody: string, headers: Headers): boolean {
  const secret =
    provider === "safepay" ? process.env.SAFEPAY_SECRET_KEY
    : provider === "payfast" ? process.env.PAYFAST_SECURE_KEY
    : provider === "verotel" ? process.env.VEROTEL_SECRET
    : undefined;
  if (!secret) return process.env.NODE_ENV !== "production";
  const provided =
    headers.get("x-signature") || headers.get("x-safepay-signature") ||
    headers.get("x-payfast-signature") || headers.get("x-verotel-signature") || "";
  if (!provided) return false;
  const expected = hmacHex(secret, rawBody);
  const a = Buffer.from(provided.toLowerCase());
  const b = Buffer.from(expected.toLowerCase());
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function parseGenericEvent(provider: ProviderName, body: Record<string, unknown>): NormalizedBillingEvent {
  const data = (body.data as Record<string, unknown> | undefined) ?? body;
  const reference = String(data.referenceID ?? data.order_id ?? data.basket_id ?? data.reference ?? "");
  const [refActor, refPlan] = reference.split(":");
  const actorId = String(data.actorId ?? data.custom_actor_id ?? refActor ?? "");
  const planId = String(data.planId ?? data.custom_plan_id ?? refPlan ?? "");
  const rawType = String(body.type ?? data.event ?? data.status ?? data.transaction_status ?? "").toLowerCase();
  const type: NormalizedBillingEvent["type"] =
    /paid|success|completed|approved|captured/.test(rawType) ? "paid"
    : /refund|chargeback|reversed/.test(rawType) ? "refunded"
    : /cancel|deleted|expired/.test(rawType) ? "subscription_cancelled"
    : /fail|declin/.test(rawType) ? "failed"
    : "ignored";
  return {
    eventId: String(body.id ?? data.id ?? data.transaction_id ?? `${provider}:${reference}:${rawType}`),
    type,
    actorId,
    planId,
    providerRef: reference
  };
}

export async function applyBillingEvent(
  provider: ProviderName,
  event: NormalizedBillingEvent
): Promise<{ applied: boolean; duplicate?: boolean }> {
  if (await billingEventSeen(provider, event.eventId)) return { applied: false, duplicate: true };
  if (!event.actorId || event.type === "ignored") return { applied: false };
  if (event.type === "paid" || event.type === "subscription_active") {
    const plan = (await getPlan(event.planId)) ?? (await getPlan(provider === "payfast" || provider === "safepay" ? "pkr_30d" : "usd_monthly"));
    if (!plan) return { applied: false };
    await grantPro(event.actorId, provider, plan);
    await recordPayment({
      id: newId("pay"), provider, actorId: event.actorId, planId: plan.id,
      amountMinor: plan.amountMinor, currency: plan.currency, status: "paid",
      providerRef: event.providerRef || event.eventId, createdAt: new Date().toISOString()
    });
    return { applied: true };
  }
  if (event.type === "refunded") {
    await revokePro(event.actorId, "refunded");
    return { applied: true };
  }
  if (event.type === "subscription_cancelled") {
    await revokePro(event.actorId, "cancelled");
    return { applied: true };
  }
  return { applied: false };
}
