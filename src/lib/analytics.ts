import { getPrisma } from "./db";

// Privacy-first product analytics. Events carry a name, an optional actor
// id, an optional path (query string stripped) and small primitive props.
// No IP address, user-agent, email or message content is ever stored.
// With DATABASE_URL set events persist in Postgres (AnalyticsEvent);
// without it they land in a capped in-memory ring buffer so local dev and
// the admin summary still work. Tracking must never break a request:
// every failure path is swallowed.

export const CLIENT_EVENT_NAMES = ["pageview", "chat_start", "match_found", "pro_view"] as const;
export type ClientEventName = (typeof CLIENT_EVENT_NAMES)[number];

export function isClientEventName(name: unknown): name is ClientEventName {
  return typeof name === "string" && (CLIENT_EVENT_NAMES as readonly string[]).includes(name);
}

const EVENT_NAME_PATTERN = /^[a-z][a-z0-9_]{0,63}$/;
const MAX_PROPS_KEYS = 10;
const MAX_PROP_STRING = 200;
const MAX_PROPS_BYTES = 1024;
const BUFFER_CAP = 1000;

export interface AnalyticsEventInput {
  actorId?: string | null;
  path?: string | null;
  props?: Record<string, unknown> | null;
}

interface BufferedEvent {
  name: string;
  actorId: string | null;
  path: string | null;
  props: Record<string, string | number | boolean> | null;
  createdAt: Date;
}

const globalForAnalytics = globalThis as unknown as { nextrandoAnalyticsBuffer?: BufferedEvent[] };

function buffer(): BufferedEvent[] {
  if (!globalForAnalytics.nextrandoAnalyticsBuffer) globalForAnalytics.nextrandoAnalyticsBuffer = [];
  return globalForAnalytics.nextrandoAnalyticsBuffer;
}

/** Keep only small primitive props; drop everything else. Null if empty/oversized. */
export function sanitizeProps(props: unknown): Record<string, string | number | boolean> | null {
  if (!props || typeof props !== "object" || Array.isArray(props)) return null;
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(props as Record<string, unknown>)) {
    if (Object.keys(clean).length >= MAX_PROPS_KEYS) break;
    if (!/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(key)) continue;
    if (typeof value === "string") clean[key] = value.slice(0, MAX_PROP_STRING);
    else if (typeof value === "number" && Number.isFinite(value)) clean[key] = value;
    else if (typeof value === "boolean") clean[key] = value;
  }
  if (Object.keys(clean).length === 0) return null;
  if (JSON.stringify(clean).length > MAX_PROPS_BYTES) return null;
  return clean;
}

/** Path only: must be site-relative, query/hash stripped, length capped. */
export function sanitizePath(path: unknown): string | null {
  if (typeof path !== "string" || !path.startsWith("/") || path.startsWith("//")) return null;
  return path.split(/[?#]/)[0].slice(0, 200);
}

/** Fire-and-forget. Never throws, never blocks the caller on failure. */
export async function trackEvent(name: string, input: AnalyticsEventInput = {}): Promise<void> {
  try {
    if (!EVENT_NAME_PATTERN.test(name)) return;
    const event: BufferedEvent = {
      name,
      actorId: typeof input.actorId === "string" ? input.actorId.slice(0, 64) : null,
      path: sanitizePath(input.path),
      props: sanitizeProps(input.props),
      createdAt: new Date()
    };
    const buf = buffer();
    buf.push(event);
    if (buf.length > BUFFER_CAP) buf.splice(0, buf.length - BUFFER_CAP);

    const prisma = getPrisma();
    if (prisma) {
      await prisma.analyticsEvent.create({
        data: { name: event.name, actorId: event.actorId, path: event.path, props: event.props ?? undefined }
      });
    }
  } catch {
    // Analytics is observability, not product behaviour: swallow everything.
  }
}

export interface AnalyticsSummary {
  days: number;
  source: "database" | "memory";
  totals: Record<string, number>;
  byDay: Record<string, Record<string, number>>;
}

function aggregate(events: { name: string; createdAt: Date }[], days: number, source: AnalyticsSummary["source"]): AnalyticsSummary {
  const totals: Record<string, number> = {};
  const byDay: Record<string, Record<string, number>> = {};
  for (const event of events) {
    totals[event.name] = (totals[event.name] ?? 0) + 1;
    const day = event.createdAt.toISOString().slice(0, 10);
    byDay[day] = byDay[day] ?? {};
    byDay[day][event.name] = (byDay[day][event.name] ?? 0) + 1;
  }
  return { days, source, totals, byDay };
}

/** Counts by event name and UTC day over the trailing window. */
export async function analyticsSummary(days = 7): Promise<AnalyticsSummary> {
  const windowDays = Math.min(Math.max(Math.floor(days) || 7, 1), 90);
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
  try {
    const prisma = getPrisma();
    if (prisma) {
      const rows = await prisma.analyticsEvent.findMany({
        where: { createdAt: { gte: since } },
        select: { name: true, createdAt: true },
        orderBy: { createdAt: "asc" }
      });
      return aggregate(rows, windowDays, "database");
    }
  } catch {
    // Fall through to the memory buffer rather than failing the admin view.
  }
  return aggregate(buffer().filter((e) => e.createdAt >= since), windowDays, "memory");
}

/** Test helpers (buffer is process-global by design). */
export function analyticsBufferSize(): number {
  return buffer().length;
}

export function resetAnalyticsBufferForTests(): void {
  globalForAnalytics.nextrandoAnalyticsBuffer = [];
}
