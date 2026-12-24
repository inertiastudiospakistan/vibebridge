import { NextResponse } from "next/server";
import { ADMIN_COOKIE, adminFromRequest, writeAudit } from "@/lib/adminAuth";

export async function POST() {
  const admin = await adminFromRequest();
  if (admin) await writeAudit(admin, "admin.logout", admin.id);
  const response = NextResponse.json({ ok: true });
  response.cookies.set(ADMIN_COOKIE, "", { httpOnly: true, sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}
