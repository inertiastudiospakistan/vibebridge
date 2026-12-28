import { beforeEach, describe, expect, it } from "vitest";
import {
  analyticsBufferSize,
  analyticsSummary,
  isClientEventName,
  resetAnalyticsBufferForTests,
  sanitizePath,
  sanitizeProps,
  trackEvent
} from "@/lib/analytics";

describe("analytics client event allowlist", () => {
  it("accepts only the allowlisted client events", () => {
    expect(isClientEventName("pageview")).toBe(true);
    expect(isClientEventName("chat_start")).toBe(true);
    expect(isClientEventName("match_found")).toBe(true);
    expect(isClientEventName("pro_view")).toBe(true);
    expect(isClientEventName("session_created")).toBe(false);
    expect(isClientEventName("checkout_success")).toBe(false);
    expect(isClientEventName("")).toBe(false);
    expect(isClientEventName(undefined)).toBe(false);
    expect(isClientEventName(42)).toBe(false);
  });
});

describe("analytics sanitisation (no PII)", () => {
  it("keeps small primitive props, drops nested/oversized/invalid", () => {
    expect(sanitizeProps({ planId: "usd_30day", provider: "demo", n: 3, ok: true })).toEqual({
      planId: "usd_30day",
      provider: "demo",
      n: 3,
      ok: true
    });
    expect(sanitizeProps({ nested: { a: 1 }, list: [1], "bad key!": "x" })).toBeNull();
    expect(sanitizeProps(null)).toBeNull();
    expect(sanitizeProps("nope")).toBeNull();
    const long = sanitizeProps({ s: "x".repeat(500) });
    expect(long?.s).toHaveLength(200);
  });

  it("strips query/hash from paths and rejects off-site paths", () => {
    expect(sanitizePath("/chat?token=secret#frag")).toBe("/chat");
    expect(sanitizePath("/")).toBe("/");
    expect(sanitizePath("https://evil.example/x")).toBeNull();
    expect(sanitizePath("//evil.example/x")).toBeNull();
    expect(sanitizePath(undefined)).toBeNull();
  });
});

describe("analytics buffer fallback (no database)", () => {
  beforeEach(() => resetAnalyticsBufferForTests());

  it("trackEvent never throws and summary counts by name/day", async () => {
    await expect(trackEvent("pageview", { path: "/?ref=x" })).resolves.toBeUndefined();
    await trackEvent("pageview", { path: "/chat" });
    await trackEvent("session_created", { actorId: "anon_test" });
    await trackEvent("Not A Valid Name!", {});
    expect(analyticsBufferSize()).toBe(3);

    const summary = await analyticsSummary(7);
    expect(summary.source).toBe("memory");
    expect(summary.totals).toEqual({ pageview: 2, session_created: 1 });
    const today = new Date().toISOString().slice(0, 10);
    expect(summary.byDay[today]).toEqual({ pageview: 2, session_created: 1 });
  });

  it("buffer is capped at 1000 events", async () => {
    for (let i = 0; i < 1005; i++) await trackEvent("pageview", { path: "/" });
    expect(analyticsBufferSize()).toBe(1000);
  });
});
