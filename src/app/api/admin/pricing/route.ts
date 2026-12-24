import { NextResponse } from "next/server";
import { requireAdmin, writeAudit } from "@/lib/adminAuth";
import { listPlans, updatePlans, type PricePlan } from "@/lib/billing/plans";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "pricing:read");
  if ("response" in gate) return gate.response;
  return NextResponse.json({ plans: await listPlans() });
}

export async function PUT(request: Request) {
  const gate = await requireAdmin(request, "pricing:write");
  if ("response" in gate) return gate.response;
  const body = (await request.json().catch(() => ({}))) as { plans?: Array<Partial<PricePlan> & { id: string }> };
  if (!Array.isArray(body.plans)) return NextResponse.json({ error: "plans array is required." }, { status: 400 });
  const plans = await updatePlans(body.plans);
  await writeAudit(gate.admin, "pricing.update", "", body.plans.map((p) => `${p.id}=${p.amountMinor}`).join(","));
  return NextResponse.json({ plans });
}
