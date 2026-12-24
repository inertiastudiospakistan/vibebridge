import { NextResponse } from "next/server";

/** Liveness only — never disclose internal deployment modes publicly. */
export async function GET() {
  return NextResponse.json({ ok: true });
}
