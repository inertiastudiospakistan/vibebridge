import { NextResponse } from "next/server";
import { getPrisma, hasDatabase } from "@/lib/db";
import { getKv } from "@/lib/redis";

/** Readiness: probes configured dependencies. Generic body, no mode leak. */
export async function GET() {
  try {
    if (hasDatabase) {
      const prisma = getPrisma();
      if (prisma) await prisma.$queryRaw`SELECT 1`;
    }
    if (process.env.REDIS_URL) {
      await getKv().get("health:probe");
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
