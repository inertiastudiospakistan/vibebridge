import { NextResponse } from "next/server";
import { hasPermission, requireAdmin, writeAudit } from "@/lib/adminAuth";
import { getStore } from "@/lib/store";

function maskEmail(email: string | null): string | null {
  if (!email) return null;
  const [name, domain] = email.split("@");
  return `${name.slice(0, 1)}•••@${domain ?? ""}`;
}

/** GET ?q=actorIdOrEmail — user search (exact id/email; store search when available). */
export async function GET(request: Request) {
  const gate = await requireAdmin(request, "users:read");
  if ("response" in gate) return gate.response;
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (!q) return NextResponse.json({ users: [] });
  const store = getStore();
  const anyStore = store as unknown as Record<string, unknown>;
  let actors: Array<Record<string, unknown>> = [];
  const search = anyStore.searchUsers ?? anyStore.listUsers;
  if (typeof search === "function") {
    actors = (await (search as (q: string) => Promise<unknown[]>).call(store, q).catch(() => [])) as Array<Record<string, unknown>>;
  }
  if (!Array.isArray(actors) || actors.length === 0) {
    const byId = await store.getActor(q).catch(() => null);
    const byEmail = byId ? null : await store.getUserByEmail(q).catch(() => null);
    actors = [byId ?? byEmail].filter(Boolean) as unknown as Array<Record<string, unknown>>;
  }
  await writeAudit(gate.admin, "users.search", q);
  const canPii = hasPermission(gate.admin.role, "users:read:pii");
  const canRisk = hasPermission(gate.admin.role, "users:risk:read");
  return NextResponse.json({
    users: actors.map((actor) => ({
      actorId: actor.id,
      kind: actor.kind,
      email: canPii ? actor.email : maskEmail((actor.email as string | null) ?? null),
      profile: actor.profile,
      tier: actor.tier,
      blocked: actor.blocked,
      ...(canRisk ? { riskScore: actor.riskScore } : {})
    }))
  });
}
