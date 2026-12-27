import { NextResponse } from "next/server";
import { liveRooms, requireAdmin, writeAudit } from "@/lib/adminAuth";
import { getStore } from "@/lib/store";

/**
 * Break-glass room observer (docs/12 §7.4): reason required, audit row is
 * written BEFORE any chat/media is returned, media blurred by default in UI.
 * POST { reason, action?: "observe" | "unblur" | "end" }
 */
export async function POST(request: Request, context: { params: Promise<{ roomId: string }> }) {
  const gate = await requireAdmin(request, "live:room:observe");
  if ("response" in gate) return gate.response;
  const { roomId } = await context.params;
  const body = (await request.json().catch(() => ({}))) as { reason?: string; action?: string };
  const reason = String(body.reason ?? "").trim();
  if (reason.length < 4) {
    return NextResponse.json({ error: "A reason is required to view live chat/media." }, { status: 400 });
  }
  const action = body.action === "unblur" ? "live.room.unblur" : body.action === "end" ? "live.room.end" : "live.room.observe";
  await writeAudit(gate.admin, action, roomId, "", reason);

  const room = liveRooms().find((r) => r.roomId === roomId);
  if (!room) return NextResponse.json({ error: "Room not found or already ended." }, { status: 404 });

  if (body.action === "end") {
    const registry = (globalThis as Record<string, unknown>).nextrandoLive as
      | { endRoomById?: (roomId: string) => boolean }
      | undefined;
    registry?.endRoomById?.(roomId);
    return NextResponse.json({ ok: true, ended: true });
  }

  let messages: Array<Record<string, unknown>> = room.messages ?? [];
  if (messages.length === 0 && room.conversationId) {
    const history = await getStore().listMessages(room.conversationId, roomId, 100).catch(() => []);
    messages = history as unknown as Array<Record<string, unknown>>;
  }
  const { messages: _omit, ...roomView } = room;
  return NextResponse.json({ room: roomView, messages, observedAt: new Date().toISOString() });
}
