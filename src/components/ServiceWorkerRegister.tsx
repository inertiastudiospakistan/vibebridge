"use client";

import { useEffect } from "react";

/**
 * Registers /sw.js in production only (dev would cache stale chunks).
 * When an updated worker is waiting, tells it to activate and reloads
 * once so users always run the latest shell. Renders nothing.
 */
export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let reloading = false;
    const onControllerChange = () => {
      if (reloading) return;
      reloading = true;
      window.location.reload();
    };

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", {
          scope: "/",
          updateViaCache: "none"
        });

        const promote = (worker: ServiceWorker | null) => {
          // Only auto-activate when this page is already controlled by an
          // older worker (i.e. this is an update, not first install).
          if (worker && navigator.serviceWorker.controller) {
            worker.postMessage({ type: "SKIP_WAITING" });
          }
        };

        promote(registration.waiting);
        registration.addEventListener("updatefound", () => {
          const installing = registration.installing;
          if (!installing) return;
          installing.addEventListener("statechange", () => {
            if (installing.state === "installed") promote(installing);
          });
        });

        navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);
        // Check for a new worker when the tab regains focus (long-lived chat tabs).
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") void registration.update().catch(() => {});
        });
      } catch {
        // Offline support is progressive enhancement; never break the app.
      }
    };

    if (document.readyState === "complete") void register();
    else window.addEventListener("load", () => void register(), { once: true });

    return () => {
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  return null;
}
