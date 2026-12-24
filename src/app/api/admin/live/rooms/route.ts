import { NextResponse } from "next/server";
import { liveRooms, requireAdmin, writeAudit } from "@/lib/adminAuth";

export async function GET(request: Request) {
  const gate = await requireAdmin(request, "live:rooms:read");
  if ("response" in gate) return gate.response;
  await writeAudit(gate.admin, "live.rooms.list");
  const rooms = liveRooms().map(({ messages: _messages, ...room }) => room);
  return NextResponse.json({ rooms });
}
