import { NextResponse } from "next/server";
import { requireAdmin, writeAudit } from "@/lib/adminAuth";
import { listPayments } from "@/lib/billing/providers";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "payments:read");
  if ("response" in gate) return gate.response;
  await writeAudit(gate.admin, "payments.list");
  return NextResponse.json({ payments: await listPayments(200) });
}
