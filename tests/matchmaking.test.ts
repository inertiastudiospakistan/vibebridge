import { describe, expect, it } from "vitest";
import { findMatch, isCompatible, orderSeekers, widenStage, type QueueEntry } from "@/lib/matchmaking";
import { DEFAULT_FILTERS, DEFAULT_PROFILE, type Filters, type Profile } from "@/lib/types";

function entry(actorId: string, profile: Partial<Profile> = {}, filters: Partial<Filters> = {}, extra: Partial<QueueEntry> = {}): QueueEntry {
  return {
    actorId,
    socketId: `socket-${actorId}`,
    profile: { ...DEFAULT_PROFILE, alias: actorId, ...profile },
    filters: { ...DEFAULT_FILTERS, ...filters },
    tier: "FREE",
    joinedAt: Date.now(),
    blockedActorIds: new Set(),
    ...extra
  };
}

describe("matchmaking filters", () => {
  it("matches compatible adults", () => {
    const a = entry("a", { age: 25, gender: "MALE", country: "United Kingdom" }, { gender: "FEMALE", country: "United Kingdom" });
    const b = entry("b", { age: 24, gender: "FEMALE", country: "United Kingdom" }, { gender: "MALE", country: "United Kingdom" });
    expect(isCompatible(a, b)).toBe(true);
    expect(findMatch([a, b], a)?.actorId).toBe("b");
  });
  it("rejects age/gender/country mismatches before widening", () => {
    const a = entry("a", { age: 25 }, { minAge: 30, maxAge: 40 });
    const b = entry("b", { age: 22 });
    expect(isCompatible(a, b)).toBe(false);
    const c = entry("c", {}, { gender: "FEMALE" });
    const d = entry("d", { gender: "MALE" });
    expect(isCompatible(c, d)).toBe(false);
  });
  it("never matches blocked pairs or self", () => {
    const a = entry("a", {}, {}, { blockedActorIds: new Set(["b"]) });
    const b = entry("b");
    expect(isCompatible(a, b)).toBe(false);
    expect(isCompatible(a, a)).toBe(false);
  });
  it("smart widen relaxes city, then country/age, then all", () => {
    const now = Date.now();
    const seeker = entry("a", { country: "United Kingdom", city: "London" },
      { country: "United Kingdom", city: "Manchester", minAge: 40, maxAge: 45, smartWiden: true },
      { joinedAt: now - 31000 });
    const candidate = entry("b", { age: 22, country: "India", city: "Delhi" });
    expect(widenStage(seeker, now)).toBe(3);
    expect(isCompatible(seeker, candidate, now)).toBe(true);
  });
  it("does not widen when smartWiden is off", () => {
    const now = Date.now();
    const seeker = entry("a", {}, { country: "United Kingdom", smartWiden: false }, { joinedAt: now - 120000 });
    const candidate = entry("b", { country: "India" });
    expect(widenStage(seeker, now)).toBe(0);
    expect(isCompatible(seeker, candidate, now)).toBe(false);
  });
  it("serves Pro seekers first", () => {
    const free = entry("free", {}, {}, { joinedAt: 1000 });
    const pro = entry("pro", {}, {}, { tier: "PRO", joinedAt: 2000 });
    expect(orderSeekers([free, pro])[0].actorId).toBe("pro");
  });
});
