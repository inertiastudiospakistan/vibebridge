import { describe, expect, it, vi } from "vitest";
import { assertEnv, checkEnv } from "@/lib/env";
import { rateLimit, socketRateLimit } from "@/lib/rateLimit";
import { logger } from "@/lib/logger";

const prodBase = {
  NODE_ENV: "production",
  SESSION_SECRET: "x".repeat(48),
  DATABASE_URL: "postgresql://u:p@db:5432/vibebridge",
  REDIS_URL: "redis://redis:6379",
  NEXT_PUBLIC_APP_URL: "https://vibebridge.onrender.com"
} as NodeJS.ProcessEnv;

describe("fail-closed production config", () => {
  it("accepts a complete production config", () => {
    expect(checkEnv(prodBase).ok).toBe(true);
  });

  it("refuses missing/weak secret, missing DB/Redis, demo billing, non-https origin", () => {
    expect(checkEnv({ ...prodBase, SESSION_SECRET: "short" }).ok).toBe(false);
    expect(checkEnv({ ...prodBase, SESSION_SECRET: "change-me-please-change-me-please-1234" }).ok).toBe(false);
    expect(checkEnv({ ...prodBase, DATABASE_URL: undefined }).ok).toBe(false);
    expect(checkEnv({ ...prodBase, REDIS_URL: undefined }).ok).toBe(false);
    expect(checkEnv({ ...prodBase, ALLOW_DEMO_BILLING: "true" }).ok).toBe(false);
    expect(checkEnv({ ...prodBase, NEXT_PUBLIC_APP_URL: "http://vibebridge.onrender.com" }).ok).toBe(false);
  });

  it("assertEnv throws with every problem listed; local mode is explicit", () => {
    expect(() => assertEnv({ NODE_ENV: "production" } as NodeJS.ProcessEnv)).toThrow(/Refusing to boot/);
    expect(checkEnv({ NODE_ENV: "production", ALLOW_LOCAL_MODE: "true" } as NodeJS.ProcessEnv)).toMatchObject({
      ok: true,
      mode: "local-production"
    });
    expect(checkEnv({ NODE_ENV: "development" } as NodeJS.ProcessEnv).ok).toBe(true);
  });
});

describe("rate limiting", () => {
  it("allows up to the limit then blocks with retry-after", async () => {
    const key = `test-${Date.now()}-${Math.random()}`;
    const now = Date.now();
    for (let i = 0; i < 3; i++) {
      expect((await rateLimit(key, 3, 60, now)).allowed).toBe(true);
    }
    const blocked = await rateLimit(key, 3, 60, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("refills over time and isolates keys", async () => {
    const key = `test-refill-${Date.now()}`;
    const t0 = Date.now();
    expect((await rateLimit(key, 1, 10, t0)).allowed).toBe(true);
    expect((await rateLimit(key, 1, 10, t0)).allowed).toBe(false);
    expect((await rateLimit(key, 1, 10, t0 + 11000)).allowed).toBe(true);
    expect((await rateLimit(`${key}-other`, 1, 10, t0)).allowed).toBe(true);
  });

  it("socket limiter enforces a sliding window", () => {
    const state = new Map<string, number[]>();
    const now = Date.now();
    expect(socketRateLimit(state, "a", 2, 1000, now)).toBe(true);
    expect(socketRateLimit(state, "a", 2, 1000, now)).toBe(true);
    expect(socketRateLimit(state, "a", 2, 1000, now)).toBe(false);
    expect(socketRateLimit(state, "a", 2, 1000, now + 1001)).toBe(true);
    expect(socketRateLimit(state, "b", 2, 1000, now)).toBe(true);
  });
});

describe("logger redaction (no leaks)", () => {
  it("never emits message text, tokens, passwords, emails, risk or media URLs", () => {
    const spy = vi.spyOn(console, "log").mockImplementation(() => undefined);
    try {
      logger.info("chat.sent", {
        roomId: "room_1",
        text: "secret message body",
        token: "abc.def",
        password: "hunter2",
        email: "user@example.com",
        riskScore: 87,
        imageUrl: "/uploads/img_secret.jpg",
        authorization: "Bearer xyz"
      });
      expect(spy).toHaveBeenCalledTimes(1);
      const line = String(spy.mock.calls[0][0]);
      const parsed = JSON.parse(line);
      expect(parsed.event).toBe("chat.sent");
      expect(parsed.roomId).toBe("room_1");
      for (const leaked of ["secret message body", "abc.def", "hunter2", "user@example.com", "87", "img_secret", "Bearer"]) {
        expect(line).not.toContain(leaked);
      }
    } finally {
      spy.mockRestore();
    }
  });
});
