"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * Sends one privacy-first pageview per route change to
 * /api/analytics/event (path only, no query string, no extra cookies).
 * Fire-and-forget: analytics must never break or slow the app.
 */
export default function PageviewBeacon() {
  const pathname = usePathname();
  const lastSent = useRef<string | null>(null);

  useEffect(() => {
    if (!pathname || lastSent.current === pathname) return;
    lastSent.current = pathname;
    try {
      const payload = JSON.stringify({ name: "pageview", path: pathname });
      if (navigator.sendBeacon) {
        navigator.sendBeacon("/api/analytics/event", new Blob([payload], { type: "application/json" }));
      } else {
        void fetch("/api/analytics/event", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true
        }).catch(() => {});
      }
    } catch {
      // Progressive enhancement only.
    }
  }, [pathname]);

  return null;
}
