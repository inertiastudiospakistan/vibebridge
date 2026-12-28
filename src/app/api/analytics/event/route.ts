import { NextResponse } from "next/server";
import { isClientEventName, trackEvent } from "@/lib/analytics";
import { actorFromRequest } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rateLimit";

/**
 * POST { name, path?, props? } — client analytics beacon.
 * Name is allowlisted, props are sanitised/capped in lib/analytics,
 * IP is used only for rate limiting and never stored.
 */
export async function POST(request: Request) {
  const limit = await rateLimit(`analytics:ip:${clientIp(request)}`, 120, 600);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many events. Try again later." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
    );
  }

  const raw = await request.text().catch(() => "");
  if (raw.length > 2048) {
    return NextResponse.json({ error: "Event payload too large." }, { status: 413 });
  }
  let body: { name?: unknown; path?: unknown; props?: unknown } = {};
  try {
    body = JSON.parse(raw || "{}") as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!isClientEventName(body.name)) {
    return NextResponse.json({ error: "Unknown event." }, { status: 400 });
  }

  const actor = await actorFromRequest().catch(() => null);
  await trackEvent(body.name, {
    actorId: actor?.id ?? null,
    path: typeof body.path === "string" ? body.path : null,
    props: body.props && typeof body.props === "object" && !Array.isArray(body.props)
      ? (body.props as Record<string, unknown>)
      : null
  });
  return NextResponse.json({ ok: true });
}
