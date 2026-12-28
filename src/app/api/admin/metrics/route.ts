import { NextResponse } from "next/server";
import { liveMetrics, liveRooms, requireAdmin } from "@/lib/adminAuth";
import { listPayments } from "@/lib/billing/providers";
import { analyticsSummary } from "@/lib/analytics";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "dashboard:read");
  if ("response" in gate) return gate.response;
  const rooms = liveRooms();
  const metrics = liveMetrics();
  const payments = await listPayments(500);
  const today = new Date().toISOString().slice(0, 10);
  const paidToday = payments.filter((p) => p.status === "paid" && p.createdAt.startsWith(today));
  return NextResponse.json({
    online: Number(metrics.online ?? metrics.onlineUsers ?? 0),
    inQueue: Number(metrics.inQueue ?? metrics.queueLength ?? 0),
    activeRooms: rooms.length,
    callsActive: rooms.filter((r) => r.callActive).length,
    matchesPerMin: Number(metrics.matchesPerMin ?? 0),
    messagesPerMin: Number(metrics.messagesPerMin ?? 0),
    reportsOpen: Number(metrics.reportsOpen ?? 0),
    revenueTodayUsd: paidToday.filter((p) => p.currency === "USD").reduce((s, p) => s + p.amountMinor, 0) / 100,
    proPaymentsToday: paidToday.length,
    analytics: await analyticsSummary(7).catch(() => ({ days: 7, source: "memory" as const, totals: {}, byDay: {} }))
  });
}
