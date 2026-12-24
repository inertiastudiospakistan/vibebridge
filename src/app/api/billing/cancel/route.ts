import { NextResponse } from "next/server";
import { actorFromRequest } from "@/lib/auth";
import { getEntitlement, revokePro } from "@/lib/billing/providers";

/** Cancel: prepaid passes keep Pro until expiry (cancel-at-period-end). */
export async function POST() {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  const entitlement = await revokePro(actor.id, "cancelled");
  return NextResponse.json({
    ok: true,
    entitlement,
    message: entitlement.cancelAtPeriodEnd
      ? `Pro stays active until ${entitlement.expiresAt}.`
      : "Pro cancelled."
  });
}

export async function GET() {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  return NextResponse.json({ entitlement: getEntitlement(actor.id) });
}
