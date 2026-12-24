import { NextResponse } from "next/server";
import { adminFromRequest } from "@/lib/adminAuth";

export async function GET() {
  const admin = await adminFromRequest();
  if (!admin) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ admin });
}
