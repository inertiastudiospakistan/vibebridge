"use client";

import { useEffect, useRef, useState } from "react";
import { COUNTRIES, type Filters, type FriendRequestSummary, type FriendSummary, type Gender } from "@/lib/types";

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const previouslyFocused = document.activeElement as HTMLElement | null;
    panelRef.current?.querySelector<HTMLElement>("input, select, button")?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panelRef.current) {
        const focusables = [...panelRef.current.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href]")].filter((el) => !el.hasAttribute("disabled"));
        if (!focusables.length) return;
        const first = focusables[0]; const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("keydown", onKey); previouslyFocused?.focus?.(); };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[rgba(27,18,53,0.45)] p-3 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={title}
        className="vb-rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[26px] border border-[#EDE3D0] bg-white p-5 shadow-[0_28px_70px_rgba(27,18,53,0.28)] sm:p-6"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold tracking-tight text-[#1B1235]">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 rounded-full bg-[#F5EDD8] text-[#57506E] hover:bg-[#EDE3D0]">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputClass = "w-full min-h-11 rounded-xl border border-[#E4DCCB] bg-[#FFFCF4] px-3 py-2 text-base text-[#1B1235] sm:text-sm";
const labelClass = "mb-1.5 block text-xs font-semibold text-[#57506E]";

export function FiltersModal({ filters, tier, onChange, onClose }: {
  filters: Filters; tier: "FREE" | "PRO";
  onChange: (filters: Filters) => void; onClose: () => void;
}) {
  return (
    <Shell title="Match preferences" onClose={onClose}>
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelClass}>Min age</label>
            <input type="number" min={18} max={99} className={inputClass} value={filters.minAge}
              onChange={(e) => onChange({ ...filters, minAge: Math.max(18, Number(e.target.value) || 18) })} />
          </div>
          <div>
            <label className={labelClass}>Max age</label>
            <input type="number" min={18} max={99} className={inputClass} value={filters.maxAge}
              onChange={(e) => onChange({ ...filters, maxAge: Math.max(18, Number(e.target.value) || 80) })} />
          </div>
        </div>
        <div>
          <label className={labelClass}>Gender {tier === "PRO" ? "(Pro: unlimited)" : "(1 free match/day)"}</label>
          <select className={inputClass} value={filters.gender}
            onChange={(e) => onChange({ ...filters, gender: e.target.value as Gender })}>
            <option value="ANY">Any</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="NON_BINARY">Non-binary</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Country {tier === "PRO" ? "(Pro: unlimited)" : "🔒 1 free match/day"}</label>
          <select className={inputClass} value={filters.country}
            onChange={(e) => onChange({ ...filters, country: e.target.value })}>
            {COUNTRIES.map((country) => <option key={country || "any"} value={country}>{country || "Anywhere"}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>City {tier === "PRO" ? "" : "🔒 Pro"}</label>
          <input className={inputClass} value={filters.city} placeholder="Any city"
            onChange={(e) => onChange({ ...filters, city: e.target.value })} />
        </div>
        <label className="flex items-center justify-between gap-3 text-sm text-[#1B1235]">
          <span>Smart Widen<span className="block text-xs text-[#57506E]">Automatically widen if nobody matches</span></span>
          <input type="checkbox" checked={filters.smartWiden} className="w-5 h-5 accent-[#5A32F4]"
            onChange={(e) => onChange({ ...filters, smartWiden: e.target.checked })} />
        </label>
        <button onClick={onClose} className="min-h-12 w-full rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] font-bold text-white shadow-[0_10px_26px_rgba(90,50,244,0.38)]">Done</button>
      </div>
    </Shell>
  );
}

export function FriendsDrawer({ friends, requests, myActorId, onOpen, onRespond, onClose }: {
  friends: FriendSummary[]; requests: FriendRequestSummary[]; myActorId: string;
  onOpen: (friend: FriendSummary) => void;
  onRespond: (requestId: string, accept: boolean) => void;
  onClose: () => void;
}) {
  const incoming = requests.filter((r) => r.toActorId === myActorId);
  const outgoing = requests.filter((r) => r.fromActorId === myActorId);
  return (
    <Shell title="Friends" onClose={onClose}>
      {incoming.length > 0 && (
        <section className="mb-4">
          <h3 className="text-sm font-semibold text-[#1B1235] mb-2">Friend requests</h3>
          <div className="space-y-2">
            {incoming.map((request) => (
              <div key={request.id} className="flex items-center gap-2 rounded-2xl border border-[#EDE3D0] bg-[#FFFCF4] p-3">
                <span className="flex-1 text-sm text-[#1B1235]">{request.fromAlias}</span>
                <button onClick={() => onRespond(request.id, true)} className="min-h-11 rounded-full bg-[#067647] px-4 text-sm font-bold text-white">Accept</button>
                <button onClick={() => onRespond(request.id, false)} className="min-h-11 rounded-full border border-[#F3C2C4] bg-white px-4 text-sm font-bold text-[#C81E1E]">Decline</button>
              </div>
            ))}
          </div>
        </section>
      )}
      <section>
        <h3 className="text-sm font-semibold text-[#1B1235] mb-2">Your friends ({friends.length})</h3>
        {friends.length === 0 ? (
          <p className="text-sm text-[#57506E]">No friends yet. Start a chat and tap Add Friend to keep someone.</p>
        ) : (
          <div className="space-y-2">
            {friends.map((friend) => (
              <button key={friend.actorId} onClick={() => onOpen(friend)}
                className="w-full flex items-center gap-2 text-left rounded-2xl border border-[#EDE3D0] bg-[#FFFCF4] p-3 hover:border-[#067647] hover:shadow-sm">
                <span className={`w-2.5 h-2.5 rounded-full ${friend.online ? "bg-[#067647]" : "bg-[#57506E]"}`} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-[#1B1235] truncate">{friend.alias}
                    {friend.isBot && <span className="shrink-0 rounded-full bg-[#EDE8FF] px-1.5 py-0.5 text-[9px] font-bold text-[#4520C8] ring-1 ring-[#D9CFFF]">✦ AI</span>}
                  </span>
                  <span className="block text-xs text-[#57506E]">{[friend.city, friend.country].filter(Boolean).join(", ") || "Somewhere"}</span>
                </span>
                <span className="text-xs font-bold text-[#4520C8]">Open chat</span>
              </button>
            ))}
          </div>
        )}
        {outgoing.length > 0 && (
          <p className="mt-3 text-xs text-[#57506E]">{outgoing.length} request{outgoing.length === 1 ? "" : "s"} sent, waiting for a reply.</p>
        )}
      </section>
    </Shell>
  );
}

export function ProModal({ tier, busy, onUpgrade, onDowngrade, onClose }: {
  tier: "FREE" | "PRO"; busy: boolean;
  onUpgrade: (planId: string) => void; onDowngrade: () => void; onClose: () => void;
}) {
  const [plan, setPlan] = useState("usd_30day");
  const plans = [
    { id: "usd_7day", label: "7 days", price: "$4.99", per: "$0.71/day", note: "One busy week" },
    { id: "usd_30day", label: "30 days", price: "$9.99", per: "$0.33/day", note: "The full month" },
    { id: "usd_90day", label: "90 days", price: "$19.99", per: "$0.22/day", note: "Best per day" }
  ];
  const rows: Array<[string, string, string]> = [
    ["Instant chat + Skip", "✓", "✓"],
    ["Age filter", "✓ Free", "✓"],
    ["Location filter (country/city)", "1 free match/day", "Unlimited"],
    ["Gender filter", "1 free match/day", "Unlimited"],
    ["🫥 Invisibility (Stealth)", "—", "Hide online + typing"],
    ["⚡ Boost (15 min first + Spotlight)", "1 free/week", "3 every day"],
    ["↩ Reconnect (met today, 24h)", "See the count", "Ask to chat again"],
    ["Matching speed", "Standard queue", "Priority"],
    ["Photo uploads", "5MB", "15MB + HD badge"],
    ["Friend history", "Session + account", "Saved history perks"],
    ["1:1 video calls", "✓", "✓"]
  ];
  return (
    <Shell title="NextRando Pro" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 text-sm mb-4">
        <span className="text-[#57506E]">Feature</span>
        <span className="font-semibold text-[#1B1235]">Free</span>
        <span className="font-bold text-[#8A5A00]">Pro</span>
        {rows.map(([feature, free, pro]) => (
          <div key={feature} className="contents">
            <span className="text-[#57506E] py-1 border-t border-[#E4DCCB]">{feature}</span>
            <span className="text-[#1B1235] py-1 border-t border-[#E4DCCB]">{free}</span>
            <span className="text-[#1B1235] py-1 border-t border-[#E4DCCB]">{pro}</span>
          </div>
        ))}
      </div>
      {tier === "PRO" ? (
        <div className="space-y-2">
          <p className="rounded-2xl bg-[#EAF7DC] p-3 text-sm font-semibold text-[#067647]">You are on Pro. Boost, Reconnect, Stealth and unlimited filters are active.</p>
          <button onClick={onDowngrade} disabled={busy}
            className="min-h-12 w-full rounded-full border border-[#E4DCCB] bg-white font-semibold text-[#1B1235] disabled:opacity-50">
            Switch back to Free (demo)
          </button>
        </div>
      ) : (
        <div className="space-y-2">
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Choose a pass">
            {plans.map((pl) => (
              <button key={pl.id} onClick={() => setPlan(pl.id)} aria-pressed={plan === pl.id}
                className={`rounded-2xl border-2 p-2.5 text-start ${plan === pl.id ? "border-[#5A32F4] bg-[#EDE8FF]" : "border-[#E4DCCB] bg-white"}`}>
                <span className="block text-xs font-bold text-[#57506E]">{pl.label}</span>
                <span className="block text-lg font-extrabold text-[#1B1235]">{pl.price}</span>
                <span className="block text-[11px] font-semibold text-[#4520C8]">{pl.per}</span>
                <span className="block text-[11px] text-[#6E6785]">{pl.note}</span>
              </button>
            ))}
          </div>
          <button onClick={() => onUpgrade(plan)} disabled={busy}
            className="min-h-[52px] w-full rounded-full bg-[#FDBA2D] font-extrabold text-[#1B1235] shadow-[0_10px_26px_rgba(255,184,77,0.45)] disabled:opacity-50">
            {busy ? "Working…" : `Go Pro — ${plans.find((pl) => pl.id === plan)?.price}`}
          </button>
          <p className="text-center text-xs font-semibold text-[#57506E]">Less than a coffee for a month of being seen first.</p>
        </div>
      )}
      <p className="mt-2 text-xs text-[#57506E]">Stop chatting on hard mode. Passes: $4.99/7 days · $9.99/30 days · $19.99/90 days. One payment, no auto-renew. Safety tools are free for everyone.</p>
    </Shell>
  );
}

export function AccountModal({ signedIn, email, busy, error, onSubmit, onDemo, onClose }: {
  signedIn: boolean; email: string | null; busy: boolean; error: string;
  onSubmit: (mode: "signup" | "signin", email: string, password: string) => void;
  onDemo: () => void; onClose: () => void;
}) {
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [emailInput, setEmailInput] = useState("");
  const [password, setPassword] = useState("");
  if (signedIn) {
    return (
      <Shell title="Account" onClose={onClose}>
        <p className="text-sm text-[#1B1235]">Signed in as <strong>{email ?? "your account"}</strong>.</p>
        <p className="mt-2 text-sm text-[#57506E]">Your friends and friend-thread history are saved to this account.</p>
        <button onClick={onClose} className="mt-4 min-h-12 w-full rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] font-bold text-white">Done</button>
      </Shell>
    );
  }
  return (
    <Shell title="Sign In / Account" onClose={onClose}>
      <p className="text-sm text-[#57506E] mb-4">
        Optional — you can chat instantly without an account. Create one so friends survive browser resets.
      </p>
      <div className="flex gap-2 mb-4">
        <button onClick={() => setMode("signup")}
          className={`min-h-11 flex-1 rounded-full text-sm font-bold ${mode === "signup" ? "bg-[#1B1235] text-white" : "bg-[#F5EDD8] text-[#57506E]"}`}>Create account</button>
        <button onClick={() => setMode("signin")}
          className={`min-h-11 flex-1 rounded-full text-sm font-bold ${mode === "signin" ? "bg-[#1B1235] text-white" : "bg-[#F5EDD8] text-[#57506E]"}`}>Sign in</button>
      </div>
      <div className="space-y-3">
        <div>
          <label className={labelClass} htmlFor="account-email">Email</label>
          <input id="account-email" type="email" autoComplete="email" className={inputClass} value={emailInput} onChange={(e) => setEmailInput(e.target.value)} placeholder="you@example.com" />
        </div>
        <div>
          <label className={labelClass} htmlFor="account-password">Password (8+ characters)</label>
          <input id="account-password" type="password" autoComplete="current-password" className={inputClass} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        {error && <p className="text-sm text-[#C81E1E]">{error}</p>}
        <button onClick={() => onSubmit(mode, emailInput, password)} disabled={busy}
          className="min-h-12 w-full rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] font-bold text-white shadow-[0_10px_26px_rgba(90,50,244,0.38)] disabled:opacity-50">
          {busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
        </button>
        <button onClick={onDemo} disabled={busy}
          className="min-h-12 w-full rounded-full border border-[#E4DCCB] bg-white font-semibold text-[#1B1235] disabled:opacity-50">
          Continue with demo account
        </button>
      </div>
    </Shell>
  );
}

export function AgeGateModal({ t, onVerified, onBlocked }: {
  t: Record<string, string>;
  onVerified: (age: number) => void;
  onBlocked: () => void;
}) {
  const [year, setYear] = useState("");
  const [error, setError] = useState("");
  const [confirmFix, setConfirmFix] = useState(false);
  const submit = () => {
    const y = Number(year);
    const age = new Date().getFullYear() - y;
    if (!/^\d{4}$/.test(year) || y < 1900 || age > 110) { setError("Enter the year you were born, e.g. 1998."); return; }
    if (age < 18) {
      if (!confirmFix) { setConfirmFix(true); setError("NextRando is 18+. Wrong year? Fix it and tap again."); return; }
      setError(t.under18); onBlocked(); return;
    }
    onVerified(Math.min(99, age));
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(27,18,53,0.45)] p-4 backdrop-blur-sm">
      <div role="alertdialog" aria-modal="true" aria-label={t.ageGateTitle}
        className="vb-rise w-full max-w-sm rounded-[28px] border border-[#EDE3D0] bg-white p-6 text-center shadow-[0_28px_70px_rgba(27,18,53,0.28)] sm:p-7">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-lg font-extrabold text-white shadow-[0_12px_28px_rgba(90,50,244,0.42)]" aria-hidden>18+</span>
        <h2 className="mt-4 text-[22px] font-extrabold tracking-tight text-[#1B1235]">{t.ageGateTitle}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#57506E]">Adults only. We don&apos;t store your birth year.</p>
        <label className="block text-start text-xs font-medium text-[#57506E] mt-4 mb-1" htmlFor="age-gate-year">Year you were born</label>
        <input id="age-gate-year" type="text" inputMode="numeric" autoComplete="bday-year" autoFocus
          placeholder="e.g. 1998" maxLength={4} value={year}
          onChange={(e) => { setYear(e.target.value.replace(/\D/g, "").slice(0, 4)); setConfirmFix(false); }}
          onKeyDown={(e) => { if (e.key === "Enter") submit(); }} className={inputClass} />
        {error && <p role="alert" className="mt-2 text-sm text-[#C81E1E]">{error}</p>}
        <button onClick={submit} className="mt-5 min-h-[56px] w-full rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-[16px] font-extrabold text-white shadow-[0_12px_30px_rgba(90,50,244,0.42)]">
          I&apos;m 18+ — Start chatting
        </button>
      </div>
    </div>
  );
}
