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
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-[rgba(20,18,43,0.45)] p-3 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={title}
        className="vb-rise max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-[26px] border border-[#E9E4F8] bg-white p-5 shadow-[0_28px_70px_rgba(20,18,43,0.28)] sm:p-6"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold tracking-tight text-[#14122B]">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="min-h-11 min-w-11 rounded-full bg-[#F1EFFA] text-[#5B5878] hover:bg-[#E9E4F8]">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputClass = "w-full min-h-11 rounded-xl border border-[#E3DEF5] bg-[#FBFAFF] px-3 py-2 text-base text-[#14122B] sm:text-sm";
const labelClass = "mb-1.5 block text-xs font-semibold text-[#5B5878]";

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
        <label className="flex items-center justify-between gap-3 text-sm text-[#14122B]">
          <span>Smart Widen<span className="block text-xs text-[#5B5878]">Automatically widen if nobody matches</span></span>
          <input type="checkbox" checked={filters.smartWiden} className="w-5 h-5 accent-[#6D4AFF]"
            onChange={(e) => onChange({ ...filters, smartWiden: e.target.checked })} />
        </label>
        <button onClick={onClose} className="min-h-12 w-full rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] font-bold text-white shadow-[0_10px_26px_rgba(109,74,255,0.38)]">Done</button>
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
          <h3 className="text-sm font-semibold text-[#14122B] mb-2">Friend requests</h3>
          <div className="space-y-2">
            {incoming.map((request) => (
              <div key={request.id} className="flex items-center gap-2 rounded-2xl border border-[#E9E4F8] bg-[#FBFAFF] p-3">
                <span className="flex-1 text-sm text-[#14122B]">{request.fromAlias}</span>
                <button onClick={() => onRespond(request.id, true)} className="min-h-11 rounded-full bg-[#0FBF8F] px-4 text-sm font-bold text-white">Accept</button>
                <button onClick={() => onRespond(request.id, false)} className="min-h-11 rounded-full border border-[#F3C2C4] bg-white px-4 text-sm font-bold text-[#D92D20]">Decline</button>
              </div>
            ))}
          </div>
        </section>
      )}
      <section>
        <h3 className="text-sm font-semibold text-[#14122B] mb-2">Your friends ({friends.length})</h3>
        {friends.length === 0 ? (
          <p className="text-sm text-[#5B5878]">No friends yet. Start a chat and tap Add Friend to keep someone.</p>
        ) : (
          <div className="space-y-2">
            {friends.map((friend) => (
              <button key={friend.actorId} onClick={() => onOpen(friend)}
                className="w-full flex items-center gap-2 text-left rounded-2xl border border-[#E9E4F8] bg-[#FBFAFF] p-3 hover:border-[#0FBF8F] hover:shadow-sm">
                <span className={`w-2.5 h-2.5 rounded-full ${friend.online ? "bg-[#0FBF8F]" : "bg-[#5B5878]"}`} />
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 text-sm font-medium text-[#14122B] truncate">{friend.alias}
                    {friend.isBot && <span className="shrink-0 rounded-full bg-[#EFEBFF] px-1.5 py-0.5 text-[9px] font-bold text-[#5A38E0] ring-1 ring-[#D9CFFF]">✦ AI</span>}
                  </span>
                  <span className="block text-xs text-[#5B5878]">{[friend.city, friend.country].filter(Boolean).join(", ") || "Somewhere"}</span>
                </span>
                <span className="text-xs font-bold text-[#5A38E0]">Open chat</span>
              </button>
            ))}
          </div>
        )}
        {outgoing.length > 0 && (
          <p className="mt-3 text-xs text-[#5B5878]">{outgoing.length} request{outgoing.length === 1 ? "" : "s"} sent, waiting for a reply.</p>
        )}
      </section>
    </Shell>
  );
}

export function ProModal({ tier, busy, onUpgrade, onDowngrade, onClose }: {
  tier: "FREE" | "PRO"; busy: boolean;
  onUpgrade: () => void; onDowngrade: () => void; onClose: () => void;
}) {
  const rows: Array<[string, string, string]> = [
    ["Instant chat + Skip", "✓", "✓"],
    ["Age filter", "✓ Free", "✓"],
    ["Location filter (country/city)", "1 free match/day", "Unlimited"],
    ["Gender filter", "1 free match/day", "Unlimited"],
    ["🫥 Invisibility (Stealth)", "—", "Hide online/typing/reads/location"],
    ["Matching speed", "Standard queue", "Priority boost"],
    ["Photo uploads", "5MB", "15MB + HD badge"],
    ["Friend history", "Session + account", "Saved history perks"],
    ["1:1 video calls", "✓", "✓"]
  ];
  return (
    <Shell title="VibeBridge Pro" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 text-sm mb-4">
        <span className="text-[#5B5878]">Feature</span>
        <span className="font-semibold text-[#14122B]">Free</span>
        <span className="font-bold text-[#8A5A00]">Pro</span>
        {rows.map(([feature, free, pro]) => (
          <div key={feature} className="contents">
            <span className="text-[#5B5878] py-1 border-t border-[#E3DEF5]">{feature}</span>
            <span className="text-[#14122B] py-1 border-t border-[#E3DEF5]">{free}</span>
            <span className="text-[#14122B] py-1 border-t border-[#E3DEF5]">{pro}</span>
          </div>
        ))}
      </div>
      {tier === "PRO" ? (
        <div className="space-y-2">
          <p className="rounded-2xl bg-[#E4F7F0] p-3 text-sm font-semibold text-[#067A5B]">You are on Pro. Priority matching and 15MB photos are active.</p>
          <button onClick={onDowngrade} disabled={busy}
            className="min-h-12 w-full rounded-full border border-[#E3DEF5] bg-white font-semibold text-[#14122B] disabled:opacity-50">
            Switch back to Free (demo)
          </button>
        </div>
      ) : (
        <button onClick={onUpgrade} disabled={busy}
          className="min-h-[52px] w-full rounded-full bg-[#FFB84D] font-extrabold text-[#2A1A02] shadow-[0_10px_26px_rgba(255,184,77,0.45)] disabled:opacity-50">
          {busy ? "Working…" : "Go Pro"}
        </button>
      )}
      <p className="mt-2 text-xs text-[#5B5878]">Pro is a $9.99 30-day pass in USD, no auto-renewal. Safety features are free on every plan.</p>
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
        <p className="text-sm text-[#14122B]">Signed in as <strong>{email ?? "your account"}</strong>.</p>
        <p className="mt-2 text-sm text-[#5B5878]">Your friends and friend-thread history are saved to this account.</p>
        <button onClick={onClose} className="mt-4 min-h-12 w-full rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] font-bold text-white">Done</button>
      </Shell>
    );
  }
  return (
    <Shell title="Sign In / Account" onClose={onClose}>
      <p className="text-sm text-[#5B5878] mb-4">
        Optional — you can chat instantly without an account. Create one so friends survive browser resets.
      </p>
      <div className="flex gap-2 mb-4">
        <button onClick={() => setMode("signup")}
          className={`min-h-11 flex-1 rounded-full text-sm font-bold ${mode === "signup" ? "bg-[#14122B] text-white" : "bg-[#F1EFFA] text-[#5B5878]"}`}>Create account</button>
        <button onClick={() => setMode("signin")}
          className={`min-h-11 flex-1 rounded-full text-sm font-bold ${mode === "signin" ? "bg-[#14122B] text-white" : "bg-[#F1EFFA] text-[#5B5878]"}`}>Sign in</button>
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
        {error && <p className="text-sm text-[#E5484D]">{error}</p>}
        <button onClick={() => onSubmit(mode, emailInput, password)} disabled={busy}
          className="min-h-12 w-full rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] font-bold text-white shadow-[0_10px_26px_rgba(109,74,255,0.38)] disabled:opacity-50">
          {busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
        </button>
        <button onClick={onDemo} disabled={busy}
          className="min-h-12 w-full rounded-full border border-[#E3DEF5] bg-white font-semibold text-[#14122B] disabled:opacity-50">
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
  const [dob, setDob] = useState("");
  const [error, setError] = useState("");
  const submit = () => {
    if (!dob) { setError(t.ageGateBody); return; }
    const birth = new Date(`${dob}T00:00:00`);
    const now = new Date();
    let age = now.getFullYear() - birth.getFullYear();
    const monthDiff = now.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) age -= 1;
    if (Number.isNaN(age) || age < 18) { setError(t.under18); onBlocked(); return; }
    onVerified(age);
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[rgba(20,18,43,0.45)] p-4 backdrop-blur-sm">
      <div role="alertdialog" aria-modal="true" aria-label={t.ageGateTitle}
        className="vb-rise w-full max-w-sm rounded-[28px] border border-[#E9E4F8] bg-white p-6 text-center shadow-[0_28px_70px_rgba(20,18,43,0.28)] sm:p-7">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] text-lg font-extrabold text-white shadow-[0_12px_28px_rgba(109,74,255,0.42)]" aria-hidden>18+</span>
        <h2 className="mt-4 text-[22px] font-extrabold tracking-tight text-[#14122B]">{t.ageGateTitle}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#5B5878]">{t.ageGateBody}</p>
        <label className="block text-start text-xs font-medium text-[#5B5878] mt-4 mb-1" htmlFor="age-gate-dob">Date of birth</label>
        <input id="age-gate-dob" type="date" autoFocus value={dob} max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setDob(e.target.value)} className={inputClass} />
        {error && <p role="alert" className="mt-2 text-sm text-[#D92D20]">{error}</p>}
        <button onClick={submit} className="mt-5 min-h-[52px] w-full rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] font-extrabold text-white shadow-[0_12px_30px_rgba(109,74,255,0.42)]">
          {t.continue}
        </button>
      </div>
    </div>
  );
}
