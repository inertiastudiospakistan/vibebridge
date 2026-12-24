import { NextResponse } from "next/server";
import { hasPermission, requireAdmin, writeAudit } from "@/lib/adminAuth";
import { getStore } from "@/lib/store";

/** POST { action: ban|unban|tier_pro|tier_free|risk_reset, reason } */
export async function POST(request: Request, context: { params: Promise<{ actorId: string }> }) {
  const { actorId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { action?: string; reason?: string };
  const action = String(body.action ?? "");
  const permission =
    action === "ban" || action === "unban" ? "users:ban"
    : action === "tier_pro" || action === "tier_free" ? "users:tier:override"
    : action === "risk_reset" ? "users:risk:reset"
    : "users:read";
  const gate = await requireAdmin(request, permission);
  if ("response" in gate) return gate.response;
  const reason = String(body.reason ?? "").trim();
  if (!reason) return NextResponse.json({ error: "A reason is required." }, { status: 400 });
  const store = getStore();
  const actor = await store.getActor(actorId);
  if (!actor) return NextResponse.json({ error: "User not found." }, { status: 404 });

  if (action === "ban") await store.setRisk(actorId, Math.max(actor.riskScore, 100), true);
  else if (action === "unban") await store.setRisk(actorId, Math.min(actor.riskScore, 40), false);
  else if (action === "tier_pro") await store.setTier(actorId, "PRO");
  else if (action === "tier_free") await store.setTier(actorId, "FREE");
  else if (action === "risk_reset") await store.setRisk(actorId, 0, false);
  else return NextResponse.json({ error: "Unknown action." }, { status: 400 });

  await writeAudit(gate.admin, `users.${action}`, actorId, `previousRisk=${actor.riskScore} previousTier=${actor.tier}`, reason);
  const updated = await store.getActor(actorId);
  return NextResponse.json({
    user: updated && {
      actorId: updated.id, kind: updated.kind, profile: updated.profile, tier: updated.tier,
      blocked: updated.blocked,
      ...(hasPermission(gate.admin.role, "users:risk:read") ? { riskScore: updated.riskScore } : {})
    }
  });
}
