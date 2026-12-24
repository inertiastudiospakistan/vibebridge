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
    <div className="fixed inset-0 z-40 bg-[rgba(4,7,14,0.72)] flex items-end sm:items-center justify-center p-3" onClick={onClose}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-label={title}
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#0F1729] border border-[#2A3D63] rounded-2xl p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[#F4F7FF]">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="min-w-11 min-h-11 rounded-lg bg-[#182640] text-[#A9BADB]">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inputClass = "w-full min-h-11 bg-[#182640] border border-[#2A3D63] rounded-lg px-3 py-2 text-base sm:text-sm text-[#F4F7FF]";
const labelClass = "block text-xs font-medium text-[#A9BADB] mb-1";

export function FiltersModal({ filters, tier, onChange, onClose }: {
  filters: Filters; tier: "FREE" | "PRO";
  onChange: (filters: Filters) => void; onClose: () => void;
}) {
  return (
    <Shell title="Filters & Preferences" onClose={onClose}>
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
          <label className={labelClass}>Gender</label>
          <select className={inputClass} value={filters.gender}
            onChange={(e) => onChange({ ...filters, gender: e.target.value as Gender })}>
            <option value="ANY">Any</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="NON_BINARY">Non-binary</option>
          </select>
        </div>
        <div>
          <label className={labelClass}>Country</label>
          <select className={inputClass} value={filters.country}
            onChange={(e) => onChange({ ...filters, country: e.target.value })}>
            {COUNTRIES.map((country) => <option key={country || "any"} value={country}>{country || "Anywhere"}</option>)}
          </select>
        </div>
        <div>
          <label className={labelClass}>City {tier === "PRO" ? "(Pro priority)" : ""}</label>
          <input className={inputClass} value={filters.city} placeholder="Any city"
            onChange={(e) => onChange({ ...filters, city: e.target.value })} />
        </div>
        <label className="flex items-center justify-between gap-3 text-sm text-[#F4F7FF]">
          <span>Smart Widen<span className="block text-xs text-[#A9BADB]">Automatically widen if nobody matches</span></span>
          <input type="checkbox" checked={filters.smartWiden} className="w-5 h-5 accent-[#6D5DF6]"
            onChange={(e) => onChange({ ...filters, smartWiden: e.target.checked })} />
        </label>
        <button onClick={onClose} className="w-full py-2.5 rounded-xl bg-[#6D5DF6] hover:bg-[#5546D9] text-white font-medium">Done</button>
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
          <h3 className="text-sm font-semibold text-[#F4F7FF] mb-2">Friend requests</h3>
          <div className="space-y-2">
            {incoming.map((request) => (
              <div key={request.id} className="flex items-center gap-2 bg-[#182640] border border-[#2A3D63] rounded-xl p-3">
                <span className="flex-1 text-sm text-[#F4F7FF]">{request.fromAlias}</span>
                <button onClick={() => onRespond(request.id, true)} className="px-3 py-1.5 rounded-lg bg-[#2EE6A8] text-[#03251B] text-sm">Accept</button>
                <button onClick={() => onRespond(request.id, false)} className="px-3 py-1.5 rounded-lg bg-[#C92F42] text-white text-sm">Decline</button>
              </div>
            ))}
          </div>
        </section>
      )}
      <section>
        <h3 className="text-sm font-semibold text-[#F4F7FF] mb-2">Your friends ({friends.length})</h3>
        {friends.length === 0 ? (
          <p className="text-sm text-[#A9BADB]">No friends yet. Start a chat and tap Add Friend to keep someone.</p>
        ) : (
          <div className="space-y-2">
            {friends.map((friend) => (
              <button key={friend.actorId} onClick={() => onOpen(friend)}
                className="w-full flex items-center gap-2 text-left bg-[#182640] border border-[#2A3D63] rounded-xl p-3 hover:border-[#2EE6A8]">
                <span className={`w-2.5 h-2.5 rounded-full ${friend.online ? "bg-[#2EE6A8]" : "bg-[#A9BADB]"}`} />
                <span className="flex-1 min-w-0">
                  <span className="block text-sm font-medium text-[#F4F7FF] truncate">{friend.alias}</span>
                  <span className="block text-xs text-[#A9BADB]">{[friend.city, friend.country].filter(Boolean).join(", ") || "Somewhere"}</span>
                </span>
                <span className="text-xs text-[#6D5DF6]">Open chat</span>
              </button>
            ))}
          </div>
        )}
        {outgoing.length > 0 && (
          <p className="mt-3 text-xs text-[#A9BADB]">{outgoing.length} request{outgoing.length === 1 ? "" : "s"} sent, waiting for a reply.</p>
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
    ["Age / gender / location filters", "Basic", "Exact range + city priority"],
    ["Matching speed", "Standard queue", "Priority boost"],
    ["Photo uploads", "5MB", "15MB + HD badge"],
    ["Friend history", "Session + account", "Saved history perks"],
    ["1:1 video calls", "✓", "✓"]
  ];
  return (
    <Shell title="VibeBridge Pro" onClose={onClose}>
      <div className="grid grid-cols-3 gap-2 text-sm mb-4">
        <span className="text-[#A9BADB]">Feature</span>
        <span className="font-semibold text-[#F4F7FF]">Free</span>
        <span className="font-semibold text-[#FFB84D]">Pro</span>
        {rows.map(([feature, free, pro]) => (
          <div key={feature} className="contents">
            <span className="text-[#A9BADB] py-1 border-t border-[#2A3D63]">{feature}</span>
            <span className="text-[#F4F7FF] py-1 border-t border-[#2A3D63]">{free}</span>
            <span className="text-[#F4F7FF] py-1 border-t border-[#2A3D63]">{pro}</span>
          </div>
        ))}
      </div>
      {tier === "PRO" ? (
        <div className="space-y-2">
          <p className="text-sm text-[#2EE6A8]">You are on Pro. Priority matching and 15MB photos are active.</p>
          <button onClick={onDowngrade} disabled={busy}
            className="w-full py-2.5 rounded-xl bg-[#182640] border border-[#2A3D63] text-[#F4F7FF] disabled:opacity-50">
            Switch back to Free (demo)
          </button>
        </div>
      ) : (
        <button onClick={onUpgrade} disabled={busy}
          className="w-full py-3 rounded-xl bg-[#FFB84D] text-[#2A1A02] font-semibold disabled:opacity-50">
          {busy ? "Working…" : "Go Pro"}
        </button>
      )}
      <p className="mt-2 text-xs text-[#A9BADB]">With Stripe keys configured this opens Stripe Checkout; locally it uses the demo toggle.</p>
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
        <p className="text-sm text-[#F4F7FF]">Signed in as <strong>{email ?? "your account"}</strong>.</p>
        <p className="mt-2 text-sm text-[#A9BADB]">Your friends and friend-thread history are saved to this account.</p>
        <button onClick={onClose} className="mt-4 w-full py-2.5 rounded-xl bg-[#2EE6A8] text-[#03251B] font-medium">Done</button>
      </Shell>
    );
  }
  return (
    <Shell title="Sign In / Account" onClose={onClose}>
      <p className="text-sm text-[#A9BADB] mb-4">
        Optional — you can chat instantly without an account. Create one so friends survive browser resets.
      </p>
      <div className="flex gap-2 mb-4">
        <button onClick={() => setMode("signup")}
          className={`flex-1 py-2 rounded-lg text-sm ${mode === "signup" ? "bg-[#6D5DF6] text-white" : "bg-[#182640] text-[#A9BADB]"}`}>Create account</button>
        <button onClick={() => setMode("signin")}
          className={`flex-1 py-2 rounded-lg text-sm ${mode === "signin" ? "bg-[#6D5DF6] text-white" : "bg-[#182640] text-[#A9BADB]"}`}>Sign in</button>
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
        {error && <p className="text-sm text-[#C92F42]">{error}</p>}
        <button onClick={() => onSubmit(mode, emailInput, password)} disabled={busy}
          className="w-full py-2.5 rounded-xl bg-[#6D5DF6] hover:bg-[#5546D9] text-white font-medium disabled:opacity-50">
          {busy ? "Working…" : mode === "signup" ? "Create account" : "Sign in"}
        </button>
        <button onClick={onDemo} disabled={busy}
          className="w-full py-2.5 rounded-xl bg-[#182640] border border-[#2A3D63] text-[#F4F7FF] disabled:opacity-50">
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
    <div className="fixed inset-0 z-50 bg-[rgba(4,7,14,0.85)] flex items-center justify-center p-4">
      <div role="alertdialog" aria-modal="true" aria-label={t.ageGateTitle}
        className="w-full max-w-sm bg-[#0F1729] border border-[#2A3D63] rounded-2xl p-6 shadow-2xl text-center">
        <p className="text-2xl font-bold bg-[linear-gradient(135deg,#9D8FFF,#5EEAD4)] bg-clip-text text-transparent">VibeBridge</p>
        <h2 className="mt-3 text-lg font-semibold text-[#F4F7FF]">{t.ageGateTitle}</h2>
        <p className="mt-2 text-sm text-[#A9BADB]">{t.ageGateBody}</p>
        <label className="block text-start text-xs font-medium text-[#A9BADB] mt-4 mb-1" htmlFor="age-gate-dob">Date of birth</label>
        <input id="age-gate-dob" type="date" autoFocus value={dob} max={new Date().toISOString().slice(0, 10)}
          onChange={(e) => setDob(e.target.value)} className={inputClass} />
        {error && <p role="alert" className="mt-2 text-sm text-[#FF8A94]">{error}</p>}
        <button onClick={submit} className="mt-4 w-full min-h-12 rounded-xl text-white font-semibold bg-[linear-gradient(135deg,#5546D9,#3B5BDB)]">
          {t.continue}
        </button>
      </div>
    </div>
  );
}
