import { NextResponse } from "next/server";
import { requireAdmin, writeAudit } from "@/lib/adminAuth";
import { getStore } from "@/lib/store";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "reports:read");
  if ("response" in gate) return gate.response;
  await writeAudit(gate.admin, "reports.list");
  const store = getStore() as unknown as Record<string, unknown>;
  const reader = store.listReports;
  let reports: unknown[] = [];
  if (typeof reader === "function") {
    reports = (await (reader as (n: number) => Promise<unknown[]>).call(store, 200).catch(() => [])) as unknown[];
  } else if (Array.isArray((store as { reports?: unknown[] }).reports)) {
    reports = [...((store as { reports: unknown[] }).reports)].reverse();
  }
  return NextResponse.json({ reports });
}
