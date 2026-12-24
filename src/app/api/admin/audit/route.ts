import { NextResponse } from "next/server";
import { listAudit, requireAdmin } from "@/lib/adminAuth";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "audit:read");
  if ("response" in gate) return gate.response;
  return NextResponse.json({ audit: await listAudit(200) });
}
