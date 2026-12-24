import { describe, expect, it } from "vitest";
import { EVENTS } from "@/lib/events";
import { hashPassword, signToken, verifyPassword, verifyToken } from "@/lib/tokens";
import { isSafeImageUrl, maxUploadBytes, validateUpload } from "@/lib/uploads";
import { sanitizeFilters, sanitizeProfile } from "@/lib/types";

describe("socket event contract", () => {
  it("has unique, namespaced event names", () => {
    const values = Object.values(EVENTS);
    expect(new Set(values).size).toBe(values.length);
    for (const value of values) expect(value).toMatch(/^[a-z]+:[a-z-]+$/);
  });
  it("covers every required flow", () => {
    for (const required of [
      "queue:join", "match:skip", "chat:send", "friend:request", "friend:respond",
      "call:invite", "call:accept", "call:decline", "webrtc:offer", "webrtc:answer",
      "webrtc:ice-candidate", "report:submit", "block:user", "match:found", "match:ended"
    ]) {
      expect(Object.values(EVENTS)).toContain(required);
    }
  });
});

describe("tokens and passwords", () => {
  it("round-trips a signed token and rejects tampering", () => {
    const token = signToken({ sub: "anon_123", kind: "anon" });
    expect(verifyToken(token)?.sub).toBe("anon_123");
    expect(verifyToken(`${token}x`)).toBeNull();
    expect(verifyToken("garbage")).toBeNull();
  });
  it("hashes and verifies passwords", async () => {
    const stored = await hashPassword("correct horse battery");
    expect(await verifyPassword("correct horse battery", stored)).toBe(true);
    expect(await verifyPassword("wrong", stored)).toBe(false);
  });
});

describe("upload validation", () => {
  it("enforces type and tier size limits", () => {
    expect(validateUpload({ contentType: "image/png", size: 1024, tier: "FREE" }).ok).toBe(true);
    expect(validateUpload({ contentType: "image/gif", size: 1024, tier: "FREE" }).ok).toBe(false);
    expect(validateUpload({ contentType: "image/jpeg", size: 6 * 1024 * 1024, tier: "FREE" }).ok).toBe(false);
    expect(validateUpload({ contentType: "image/jpeg", size: 6 * 1024 * 1024, tier: "PRO" }).ok).toBe(true);
    expect(maxUploadBytes("FREE")).toBe(5 * 1024 * 1024);
    expect(maxUploadBytes("PRO")).toBe(15 * 1024 * 1024);
  });
  it("accepts only safe image urls", () => {
    expect(isSafeImageUrl("/uploads/img_abc.jpg")).toBe(true);
    expect(isSafeImageUrl("https://cdn.example.com/a.png")).toBe(false);
    expect(isSafeImageUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeImageUrl("/etc/passwd")).toBe(false);
  });
});

describe("sanitizers keep adults-only bounds", () => {
  it("clamps profile age to 18+", () => {
    expect(sanitizeProfile({ age: 12 }).age).toBe(18);
    expect(sanitizeProfile({ age: 21 }).age).toBe(21);
  });
  it("orders filter age range", () => {
    const filters = sanitizeFilters({ minAge: 50, maxAge: 30 });
    expect(filters.minAge).toBeLessThanOrEqual(filters.maxAge);
    expect(filters.minAge).toBeGreaterThanOrEqual(18);
  });
});
