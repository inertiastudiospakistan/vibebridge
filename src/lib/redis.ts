import Redis from "ioredis";

// Redis backs risk scores + queue presence when REDIS_URL is set. Without it,
// an in-memory fallback with the same interface is used (clearly logged).
// Matching itself runs in-process (single Node server); Redis state lets
// risk scores survive restarts and be inspected by moderation tooling.

interface KvStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;
  del(key: string): Promise<void>;
  sadd(key: string, member: string): Promise<void>;
  srem(key: string, member: string): Promise<void>;
  smembers(key: string): Promise<string[]>;
}

class MemoryKv implements KvStore {
  private values = new Map<string, { value: string; expiresAt: number }>();
  private sets = new Map<string, Set<string>>();
  async get(key: string) {
    const entry = this.values.get(key);
    if (!entry) return null;
    if (entry.expiresAt > 0 && entry.expiresAt < Date.now()) {
      this.values.delete(key);
      return null;
    }
    return entry.value;
  }
  async set(key: string, value: string, ttlSeconds?: number) {
    this.values.set(key, { value, expiresAt: ttlSeconds ? Date.now() + ttlSeconds * 1000 : 0 });
  }
  async del(key: string) {
    this.values.delete(key);
    this.sets.delete(key);
  }
  async sadd(key: string, member: string) {
    if (!this.sets.has(key)) this.sets.set(key, new Set());
    this.sets.get(key)!.add(member);
  }
  async srem(key: string, member: string) {
    this.sets.get(key)?.delete(member);
  }
  async smembers(key: string) {
    return [...(this.sets.get(key) ?? [])];
  }
}

class RedisKv implements KvStore {
  constructor(private redis: Redis) {}
  async get(key: string) { return this.redis.get(key); }
  async set(key: string, value: string, ttlSeconds?: number) {
    if (ttlSeconds) await this.redis.set(key, value, "EX", ttlSeconds);
    else await this.redis.set(key, value);
  }
  async del(key: string) { await this.redis.del(key); }
  async sadd(key: string, member: string) { await this.redis.sadd(key, member); }
  async srem(key: string, member: string) { await this.redis.srem(key, member); }
  async smembers(key: string) { return this.redis.smembers(key); }
}

const globalForKv = globalThis as unknown as { vibebridgeKv?: KvStore; vibebridgeKvMode?: string };

export function getKv(): KvStore {
  if (globalForKv.vibebridgeKv) return globalForKv.vibebridgeKv;
  if (process.env.REDIS_URL) {
    const redis = new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2, enableOfflineQueue: false });
    redis.on("error", (err) => console.error("[vibebridge] Redis error:", err.message));
    globalForKv.vibebridgeKv = new RedisKv(redis);
    globalForKv.vibebridgeKvMode = "redis";
    console.log("[vibebridge] Redis connected for queue/risk state.");
  } else {
    globalForKv.vibebridgeKv = new MemoryKv();
    globalForKv.vibebridgeKvMode = "memory";
    if (process.env.NODE_ENV !== "test") {
      console.log("[vibebridge] REDIS_URL not set — using in-memory queue/risk fallback (local dev only).");
    }
  }
  return globalForKv.vibebridgeKv;
}

export function kvMode(): string {
  getKv();
  return globalForKv.vibebridgeKvMode ?? "memory";
}

export const riskKey = (actorId: string) => `vibebridge:risk:${actorId}`;
export const queueKey = "vibebridge:queue:waiting-actors";
