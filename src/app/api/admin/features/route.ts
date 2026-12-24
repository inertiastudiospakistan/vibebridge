import { NextResponse } from "next/server";
import { requireAdmin, writeAudit } from "@/lib/adminAuth";
import { FEATURES, getEntitlementMatrix, setEntitlementMatrix } from "@/lib/featureFlags";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "features:read");
  if ("response" in gate) return gate.response;
  const { matrix, version } = await getEntitlementMatrix();
  return NextResponse.json({ features: FEATURES, matrix, version });
}

export async function PUT(request: Request) {
  const gate = await requireAdmin(request, "features:write");
  if ("response" in gate) return gate.response;
  const body = (await request.json().catch(() => ({}))) as { matrix?: Record<string, { FREE?: boolean | number; PRO?: boolean | number }> };
  if (!body.matrix) return NextResponse.json({ error: "matrix is required." }, { status: 400 });
  try {
    const { matrix, version } = await setEntitlementMatrix(body.matrix);
    await writeAudit(gate.admin, "features.update", "", `version=${version} keys=${Object.keys(body.matrix).join(",")}`);
    return NextResponse.json({ matrix, version });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid matrix." }, { status: 400 });
  }
}
