"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * "Install NextRando" bottom card.
 *
 * - Chromium/Android/desktop: captures `beforeinstallprompt`, shows the card,
 *   Install button fires the native prompt.
 * - iOS Safari (no install API): shows Share -> "Add to Home Screen" steps.
 * - Hidden when already installed (standalone display-mode / iOS standalone),
 *   on /admin, and for 14 days after dismissal (localStorage).
 *
 * Self-contained; mount once near the root, e.g. in layout.tsx:
 *   <InstallPrompt />
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

const DISMISS_KEY = "vb-install-dismissed-at";
const DISMISS_DAYS = 14;
const SHOW_DELAY_MS = 4000;

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    // iPadOS 13+ reports as Mac with touch.
    (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
  // Exclude in-app/other browsers that cannot add to home screen the same way.
  const isSafari = /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua);
  return isIos && isSafari;
}

function recentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(DISMISS_KEY);
    if (!raw) return false;
    const at = Number(raw);
    return Number.isFinite(at) && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

export default function InstallPrompt() {
  const [visible, setVisible] = useState(false);
  const [iosMode, setIosMode] = useState(false);
  const deferred = useRef<BeforeInstallPromptEvent | null>(null);
  const timer = useRef<number | null>(null);

  const scheduleShow = useCallback(() => {
    if (timer.current !== null) return;
    timer.current = window.setTimeout(() => setVisible(true), SHOW_DELAY_MS);
  }, []);

  useEffect(() => {
    if (isStandalone()) return;
    if (window.location.pathname.startsWith("/admin")) return;
    if (recentlyDismissed()) return;
    // Never tax acquisition: only after the user has had a first chat.
    try { if (window.localStorage.getItem("vibebridge_chatted") !== "1") return; } catch { return; }

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      deferred.current = event as BeforeInstallPromptEvent;
      scheduleShow();
    };
    const onInstalled = () => {
      deferred.current = null;
      setVisible(false);
      try {
        window.localStorage.removeItem(DISMISS_KEY);
      } catch {
        /* ignore */
      }
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);

    if (isIosSafari()) {
      setIosMode(true);
      scheduleShow();
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      if (timer.current !== null) window.clearTimeout(timer.current);
    };
  }, [scheduleShow]);

  const dismiss = useCallback(() => {
    setVisible(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  }, []);

  const install = useCallback(async () => {
    const promptEvent = deferred.current;
    if (!promptEvent) return;
    setVisible(false);
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice.outcome !== "accepted") {
        // Native prompt declined: respect it for the same 14 days.
        try {
          window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* prompt unavailable; stay hidden */
    } finally {
      deferred.current = null;
    }
  }, []);

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-label="Install NextRando"
      className="vb-toast fixed inset-x-0 bottom-0 z-[90] flex justify-center px-3 pointer-events-none"
      style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
    >
      <div className="pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border border-[#E4DCCB] bg-white/95 p-3 shadow-[0_16px_48px_rgba(27,18,53,0.22)] backdrop-blur">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-192.png"
          alt=""
          width={48}
          height={48}
          className="h-12 w-12 shrink-0 rounded-xl"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold leading-tight text-[#1B1235]">Install NextRando</p>
          {iosMode ? (
            <p className="mt-0.5 text-xs leading-snug text-[#57506E]">
              Tap <span aria-label="Share" className="font-semibold text-[#1B1235]">Share</span>
              {" "}then{" "}
              <span className="font-semibold text-[#1B1235]">Add to Home Screen</span> for the
              full app experience.
            </p>
          ) : (
            <p className="mt-0.5 text-xs leading-snug text-[#57506E]">
              One tap from your home screen. Faster, full-screen, works offline.
            </p>
          )}
        </div>
        {!iosMode && (
          <button
            type="button"
            onClick={install}
            className="shrink-0 rounded-xl bg-[#5A32F4] px-4 py-2.5 text-sm font-bold text-white shadow-[0_8px_20px_rgba(90,50,244,0.35)] hover:bg-[#4520C8]"
          >
            Install
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss install prompt"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg leading-none text-[#6E6785] hover:bg-[#EDE8FF] hover:text-[#1B1235]"
        >
          ×
        </button>
      </div>
    </div>
  );
}
