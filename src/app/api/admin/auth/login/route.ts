import { NextResponse } from "next/server";
import {
  ADMIN_COOKIE, adminCookieOptions, findAdminByEmail, signAdminToken,
  verifyAdminPassword, writeAudit
} from "@/lib/adminAuth";
import { clientIp, rateLimit } from "@/lib/rateLimit";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { email?: string; password?: string };
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const ip = clientIp(request);
  const [byIp, byAccount] = await Promise.all([
    rateLimit(`admin-login-ip:${ip}`, 10, 900),
    rateLimit(`admin-login-acct:${email}`, 5, 900)
  ]);
  if (!byIp.allowed || !byAccount.allowed) {
    return NextResponse.json({ error: "Too many attempts. Try again later." }, { status: 429 });
  }
  const admin = email ? await findAdminByEmail(email) : null;
  const ok = admin && !admin.disabled && (await verifyAdminPassword(password, admin.passwordHash));
  if (!ok || !admin) {
    // Generic error: never reveal whether the account exists.
    return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
  }
  const session = { id: admin.id, email: admin.email, role: admin.role };
  await writeAudit(session, "admin.login", admin.id, `ip=${ip}`);
  const response = NextResponse.json({ admin: session });
  response.cookies.set(ADMIN_COOKIE, signAdminToken(session), adminCookieOptions());
  return response;
}
