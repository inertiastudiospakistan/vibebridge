import { getKv } from "./redis";

// Token-bucket rate limiting per key (IP and/or actor). Backed by the shared
// KV (Redis in production, memory locally) so limits hold across instances
// when Redis is configured.
export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

interface Bucket { tokens: number; updatedAt: number }

const memoryBuckets = new Map<string, Bucket>();

export async function rateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
  now = Date.now()
): Promise<RateLimitResult> {
  const refillPerMs = limit / (windowSeconds * 1000);
  const apply = (bucket: Bucket): RateLimitResult => {
    const elapsed = now - bucket.updatedAt;
    bucket.tokens = Math.min(limit, bucket.tokens + elapsed * refillPerMs);
    bucket.updatedAt = now;
    if (bucket.tokens >= 1) {
      bucket.tokens -= 1;
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterSeconds: 0 };
    }
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((1 - bucket.tokens) / refillPerMs / 1000))
    };
  };

  if (process.env.REDIS_URL) {
    const kv = getKv();
    const raw = await kv.get(`rl:${key}`).catch(() => null);
    const bucket: Bucket = raw ? (JSON.parse(raw) as Bucket) : { tokens: limit, updatedAt: now };
    const result = apply(bucket);
    await kv.set(`rl:${key}`, JSON.stringify(bucket), windowSeconds * 2).catch(() => undefined);
    return result;
  }
  let bucket = memoryBuckets.get(key);
  if (!bucket) {
    bucket = { tokens: limit, updatedAt: now };
    memoryBuckets.set(key, bucket);
  }
  return apply(bucket);
}

/** Synchronous in-process limiter for hot socket paths. */
export function socketRateLimit(state: Map<string, number[]>, key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const hits = (state.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    state.set(key, hits);
    return false;
  }
  hits.push(now);
  state.set(key, hits);
  return true;
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}
