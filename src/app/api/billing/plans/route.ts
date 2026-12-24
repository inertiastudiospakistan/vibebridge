import { NextResponse } from "next/server";
import { actorFromRequest } from "@/lib/auth";
import { formatPrice, listPlans } from "@/lib/billing/plans";
import { providerConfigured, refreshEntitlement } from "@/lib/billing/providers";

/** Public price book + caller's entitlement (guest-safe, no account wall). */
export async function GET() {
  const plans = await listPlans();
  const actor = await actorFromRequest();
  return NextResponse.json({
    plans: plans.map((plan) => ({ ...plan, display: formatPrice(plan) })),
    providers: {
      payfast: providerConfigured("payfast"),
      safepay: providerConfigured("safepay"),
      verotel: providerConfigured("verotel"),
      stripe: providerConfigured("stripe"),
      demo: providerConfigured("demo")
    },
    entitlement: actor ? await refreshEntitlement(actor) : null
  });
}
