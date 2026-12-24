import { NextResponse } from "next/server";
import { actorFromRequest } from "@/lib/auth";
import { getIceServers } from "@/lib/turnConfig";

/** ICE/TURN credentials are only issued to authenticated sessions, ephemeral per actor. */
export async function GET() {
  const actor = await actorFromRequest();
  if (!actor) return NextResponse.json({ error: "No session" }, { status: 401 });
  return NextResponse.json({ iceServers: getIceServers(actor.id) });
}
