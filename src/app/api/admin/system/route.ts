import { NextResponse } from "next/server";
import { getSystemConfig, requireAdmin, setSystemConfig, writeAudit, type SystemConfig } from "@/lib/adminAuth";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "dashboard:read");
  if ("response" in gate) return gate.response;
  return NextResponse.json({ config: await getSystemConfig() });
}

export async function PUT(request: Request) {
  const gate = await requireAdmin(request, "system:write");
  if ("response" in gate) return gate.response;
  const body = (await request.json().catch(() => ({}))) as Partial<SystemConfig>;
  const config = await setSystemConfig(body);
  await writeAudit(gate.admin, "system.update", "", JSON.stringify({
    maintenanceMode: config.maintenanceMode, queuePaused: config.queuePaused,
    announcement: config.announcement.slice(0, 80), bannedWords: config.bannedWords.length
  }));
  return NextResponse.json({ config });
}
