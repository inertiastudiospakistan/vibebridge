"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// Admin console (docs/12): login, live dashboard, live rooms + break-glass
// observer (blurred media), users, moderation/reports, Free/Pro feature
// editor, pricing, payments, system controls, audit log.

type Json = Record<string, unknown>;
const inputCls = "bg-[#1F1640] border border-[#2A1E52] rounded-lg px-3 py-2 text-sm text-[#FFF8EC] outline-none focus:border-[#5A32F4]";
const btnCls = "px-3 py-1.5 rounded-lg bg-[#1F1640] border border-[#2A1E52] text-sm text-[#FFF8EC] hover:border-[#5A32F4]";
const primaryCls = "px-3 py-1.5 rounded-lg bg-[#5A32F4] text-white text-sm font-medium";
const dangerCls = "px-3 py-1.5 rounded-lg bg-[#C92F42] text-white text-sm";
const cardCls = "bg-[#1F1640] border border-[#2A1E52] rounded-2xl p-4";

async function api(path: string, options: RequestInit = {}): Promise<{ status: number; body: Json }> {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers ?? {}) }
  });
  return { status: response.status, body: (await response.json().catch(() => ({}))) as Json };
}

const TABS = ["Dashboard", "Live Rooms", "Users", "Moderation", "Features", "Pricing", "Payments", "System", "Audit"] as const;

export default function AdminPage() {
  const [admin, setAdmin] = useState<Json | null>(null);
  const [tab, setTab] = useState<(typeof TABS)[number]>("Dashboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [metrics, setMetrics] = useState<Json>({});
  const [rooms, setRooms] = useState<Json[]>([]);
  const [observer, setObserver] = useState<{ room: Json; messages: Json[] } | null>(null);
  const [observeReason, setObserveReason] = useState("");
  const [unblurred, setUnblurred] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [users, setUsers] = useState<Json[]>([]);
  const [reports, setReports] = useState<Json[]>([]);
  const [features, setFeatures] = useState<Json[]>([]);
  const [matrix, setMatrix] = useState<Record<string, { FREE: boolean | number; PRO: boolean | number }>>({});
  const [plans, setPlans] = useState<Json[]>([]);
  const [payments, setPayments] = useState<Json[]>([]);
  const [system, setSystem] = useState<Json>({});
  const [audit, setAudit] = useState<Json[]>([]);
  const observerRoomRef = useRef<string>("");

  const flash = (text: string) => { setNotice(text); window.setTimeout(() => setNotice(""), 4000); };

  const loadTab = useCallback(async (which: string) => {
    if (which === "Dashboard") setMetrics((await api("/api/admin/metrics")).body);
    if (which === "Live Rooms") setRooms(((await api("/api/admin/live/rooms")).body.rooms as Json[]) ?? []);
    if (which === "Moderation") setReports(((await api("/api/admin/reports")).body.reports as Json[]) ?? []);
    if (which === "Features") {
      const { body } = await api("/api/admin/features");
      setFeatures((body.features as Json[]) ?? []);
      setMatrix((body.matrix as typeof matrix) ?? {});
    }
    if (which === "Pricing") setPlans(((await api("/api/admin/pricing")).body.plans as Json[]) ?? []);
    if (which === "Payments") setPayments(((await api("/api/admin/payments")).body.payments as Json[]) ?? []);
    if (which === "System") setSystem(((await api("/api/admin/system")).body.config as Json) ?? {});
    if (which === "Audit") setAudit(((await api("/api/admin/audit")).body.audit as Json[]) ?? []);
  }, []);

  useEffect(() => {
    api("/api/admin/auth/me").then(({ status, body }) => {
      if (status === 200) { setAdmin(body.admin as Json); void loadTab("Dashboard"); }
    });
  }, [loadTab]);

  useEffect(() => {
    if (!admin) return;
    void loadTab(tab);
    if (tab !== "Dashboard" && tab !== "Live Rooms") return;
    const timer = window.setInterval(() => void loadTab(tab), 3000);
    return () => window.clearInterval(timer);
  }, [admin, tab, loadTab]);

  // Live observer refresh (break-glass session already audited on open).
  useEffect(() => {
    if (!observer) return;
    const timer = window.setInterval(async () => {
      const { body } = await api(`/api/admin/live/rooms/${observerRoomRef.current}/observe`, {
        method: "POST", body: JSON.stringify({ reason: observeReason || "live moderation refresh" })
      });
      if (body.room) setObserver({ room: body.room as Json, messages: (body.messages as Json[]) ?? [] });
    }, 2500);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [observer?.room?.roomId]);

  async function login() {
    setError("");
    const { status, body } = await api("/api/admin/auth/login", {
      method: "POST", body: JSON.stringify({ email, password })
    });
    if (status !== 200) { setError(String(body.error ?? "Login failed")); return; }
    setAdmin(body.admin as Json);
  }

  async function observe(roomId: string, action: "observe" | "unblur" | "end" = "observe") {
    if (observeReason.trim().length < 4) { flash("Enter a reason first — it goes in the audit log."); return; }
    const { status, body } = await api(`/api/admin/live/rooms/${roomId}/observe`, {
      method: "POST", body: JSON.stringify({ reason: observeReason, action })
    });
    if (status !== 200) { flash(String(body.error ?? "Observe failed")); return; }
    if (action === "end") { setObserver(null); flash("Room ended."); void loadTab("Live Rooms"); return; }
    if (action === "unblur") setUnblurred(true);
    observerRoomRef.current = roomId;
    setObserver({ room: body.room as Json, messages: (body.messages as Json[]) ?? [] });
  }

  async function searchUsers() {
    const { body } = await api(`/api/admin/users?q=${encodeURIComponent(userQuery)}`);
    setUsers((body.users as Json[]) ?? []);
  }

  async function userAction(actorId: string, action: string) {
    const reason = window.prompt(`Reason for ${action} (audit-logged):`) ?? "";
    if (!reason) return;
    const { status, body } = await api(`/api/admin/users/${actorId}`, {
      method: "POST", body: JSON.stringify({ action, reason })
    });
    flash(status === 200 ? `Done: ${action}` : String(body.error ?? "Failed"));
    void searchUsers();
  }

  if (!admin) {
    return (
      <main className="min-h-screen bg-[#150E2B] text-[#FFF8EC] flex items-center justify-center p-4">
        <div className={`${cardCls} w-full max-w-sm space-y-3`}>
          <h1 className="text-xl font-bold">NextRando Admin</h1>
          <p className="text-sm text-[#B3A8D9]">Staff only. Every action, including viewing chat/media, is audit-logged.</p>
          <input className={`${inputCls} w-full`} placeholder="Staff email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={`${inputCls} w-full`} type="password" placeholder="Password" value={password}
            onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void login(); }} />
          {error && <p className="text-sm text-[#FF8A94]">{error}</p>}
          <button className={`${primaryCls} w-full py-2.5`} onClick={() => void login()}>Sign in</button>
          <p className="text-[11px] text-[#B3A8D9]">Bootstrap: ADMIN_BOOTSTRAP_EMAIL / ADMIN_BOOTSTRAP_PASSWORD.</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#150E2B] text-[#FFF8EC]">
      <header className="h-14 bg-[#1F1640] border-b border-[#2A1E52] flex items-center gap-3 px-4">
        <span className="font-bold">NextRando Admin</span>
        <span className="text-xs px-2 py-1 rounded-full bg-[#C92F42] text-white font-semibold">LIVE DATA</span>
        <span className="text-sm text-[#B3A8D9]">{String(admin.email)} · {String(admin.role)}</span>
        <div className="flex-1" />
        {notice && <span className="text-sm text-[#FDBA2D]">{notice}</span>}
        <button className={btnCls} onClick={async () => { await api("/api/admin/auth/logout", { method: "POST" }); setAdmin(null); }}>Sign out</button>
      </header>
      <div className="flex">
        <nav className="w-44 shrink-0 p-3 space-y-1">
          {TABS.map((name) => (
            <button key={name} onClick={() => setTab(name)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm ${tab === name ? "bg-[#5A32F4] text-white" : "text-[#B3A8D9] hover:bg-[#1F1640]"}`}>
              {name}
            </button>
          ))}
        </nav>
        <section className="flex-1 min-w-0 p-4 space-y-4">
          {tab === "Dashboard" && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {Object.entries(metrics).map(([key, value]) => (
                <div key={key} className={cardCls}>
                  <p className="text-xs text-[#B3A8D9]">{key}</p>
                  <p className="text-2xl font-bold">{String(value)}</p>
                </div>
              ))}
            </div>
          )}

          {tab === "Live Rooms" && (
            <div className="space-y-3">
              <div className={`${cardCls} flex gap-2 items-center`}>
                <input className={`${inputCls} flex-1`} placeholder="Break-glass reason (required, audit-logged)"
                  value={observeReason} onChange={(e) => setObserveReason(e.target.value)} />
                <button className={btnCls} onClick={() => void loadTab("Live Rooms")}>Refresh</button>
              </div>
              <div className={cardCls}>
                {rooms.length === 0 ? <p className="text-sm text-[#B3A8D9]">No live rooms right now.</p> : (
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-[#B3A8D9]"><th>Room</th><th>Kind</th><th>Actors</th><th>Msgs</th><th>Media</th><th>Call</th><th /></tr></thead>
                    <tbody>
                      {rooms.map((room) => (
                        <tr key={String(room.roomId)} className="border-t border-[#2A1E52]">
                          <td className="py-2 font-mono text-xs">{String(room.roomId).slice(0, 18)}…</td>
                          <td>{String(room.kind)}</td>
                          <td>{((room.aliases as string[]) ?? []).join(" ↔ ") || ((room.actorIds as string[]) ?? []).join(", ")}</td>
                          <td>{String(room.messageCount)}</td>
                          <td>{String(room.mediaCount)}</td>
                          <td>{room.callActive ? "🎥" : "—"}</td>
                          <td><button className={primaryCls} onClick={() => void observe(String(room.roomId))}>Observe</button></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              {observer && (
                <div className={cardCls}>
                  <div className="flex items-center gap-2 mb-3">
                    <h2 className="font-semibold flex-1">Observing {String(observer.room.roomId)} <span className="text-xs text-[#FDBA2D]">read-only · audited</span></h2>
                    <button className={btnCls} onClick={() => void observe(String(observer.room.roomId), "unblur")}>Unblur media (logged)</button>
                    <button className={dangerCls} onClick={() => void observe(String(observer.room.roomId), "end")}>End room</button>
                    <button className={btnCls} onClick={() => { setObserver(null); setUnblurred(false); }}>Close</button>
                  </div>
                  <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                    {observer.messages.length === 0 && <p className="text-sm text-[#B3A8D9]">No messages yet in this room.</p>}
                    {observer.messages.map((message, index) => (
                      <div key={String(message.id ?? index)} className="bg-[#1F1640] border border-[#2A1E52] rounded-xl px-3 py-2 text-sm">
                        <span className="text-[#B3A8D9] text-xs">{String(message.senderActorId ?? "")} · {String(message.createdAt ?? "")}</span>
                        {message.text ? <p>{String(message.text)}</p> : null}
                        {message.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={String(message.imageUrl)} alt="Shared media (moderation)"
                            className={`mt-1 max-h-56 rounded-lg ${unblurred ? "" : "blur-xl"}`} />
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === "Users" && (
            <div className="space-y-3">
              <div className={`${cardCls} flex gap-2`}>
                <input className={`${inputCls} flex-1`} placeholder="Actor ID or email" value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void searchUsers(); }} />
                <button className={primaryCls} onClick={() => void searchUsers()}>Search</button>
              </div>
              {users.map((user) => (
                <div key={String(user.actorId)} className={`${cardCls} flex flex-wrap items-center gap-2`}>
                  <div className="flex-1 min-w-48">
                    <p className="font-semibold">{String((user.profile as Json)?.alias ?? user.actorId)}</p>
                    <p className="text-xs text-[#B3A8D9]">{String(user.actorId)} · {String(user.kind)} · {String(user.tier)}
                      {user.riskScore !== undefined ? ` · risk ${String(user.riskScore)}` : ""}{user.blocked ? " · BLOCKED" : ""}</p>
                    <p className="text-xs text-[#B3A8D9]">{String(user.email ?? "guest")}</p>
                  </div>
                  <button className={dangerCls} onClick={() => void userAction(String(user.actorId), "ban")}>Ban</button>
                  <button className={btnCls} onClick={() => void userAction(String(user.actorId), "unban")}>Unban</button>
                  <button className={btnCls} onClick={() => void userAction(String(user.actorId), "tier_pro")}>Grant Pro</button>
                  <button className={btnCls} onClick={() => void userAction(String(user.actorId), "tier_free")}>Revoke Pro</button>
                  <button className={btnCls} onClick={() => void userAction(String(user.actorId), "risk_reset")}>Reset risk</button>
                </div>
              ))}
            </div>
          )}

          {tab === "Moderation" && (
            <div className={cardCls}>
              <h2 className="font-semibold mb-2">Reports queue ({reports.length})</h2>
              {reports.length === 0 ? <p className="text-sm text-[#B3A8D9]">No reports.</p> : (
                <table className="w-full text-sm">
                  <thead><tr className="text-left text-[#B3A8D9]"><th>Reporter</th><th>Reported</th><th>Reason</th><th>When</th></tr></thead>
                  <tbody>{reports.map((report, index) => (
                    <tr key={String(report.id ?? index)} className="border-t border-[#2A1E52]">
                      <td className="py-2 font-mono text-xs">{String(report.reporterId ?? "")}</td>
                      <td className="font-mono text-xs">{String(report.reportedId ?? "")}</td>
                      <td>{String(report.reason ?? "")}</td>
                      <td>{String(report.createdAt ?? "")}</td>
                    </tr>
                  ))}</tbody>
                </table>
              )}
            </div>
          )}

          {tab === "Features" && (
            <div className={cardCls}>
              <h2 className="font-semibold mb-1">Free vs Pro features</h2>
              <p className="text-xs text-[#B3A8D9] mb-3">Safety features are hard-locked on for every plan. Changes apply live.</p>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[#B3A8D9]"><th>Feature</th><th>Free</th><th>Pro</th></tr></thead>
                <tbody>
                  {features.map((feature) => {
                    const key = String(feature.key);
                    const row = matrix[key] ?? { FREE: false, PRO: false };
                    const locked = Boolean(feature.safetyLocked);
                    const cell = (tier: "FREE" | "PRO") => feature.kind === "number" ? (
                      <input type="number" min={0} className={`${inputCls} w-24`} value={Number(row[tier])}
                        onChange={(e) => setMatrix({ ...matrix, [key]: { ...row, [tier]: Number(e.target.value) } })} />
                    ) : (
                      <input type="checkbox" className="w-5 h-5 accent-[#5A32F4]" checked={Boolean(row[tier])} disabled={locked}
                        onChange={(e) => setMatrix({ ...matrix, [key]: { ...row, [tier]: e.target.checked } })} />
                    );
                    return (
                      <tr key={key} className="border-t border-[#2A1E52]">
                        <td className="py-2">{String(feature.label)}{locked ? <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded bg-[#C8F04B] text-[#1B1235] font-bold">SAFETY LOCKED</span> : null}
                          <span className="block text-xs text-[#B3A8D9]">{String(feature.description)}</span></td>
                        <td>{cell("FREE")}</td>
                        <td>{cell("PRO")}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <button className={`${primaryCls} mt-3`} onClick={async () => {
                const { status, body } = await api("/api/admin/features", { method: "PUT", body: JSON.stringify({ matrix }) });
                flash(status === 200 ? `Saved (version ${String(body.version)})` : String(body.error ?? "Save failed"));
              }}>Save features</button>
            </div>
          )}

          {tab === "Pricing" && (
            <div className={cardCls}>
              <h2 className="font-semibold mb-3">Pricing — USD plans</h2>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[#B3A8D9]"><th>Plan</th><th>Currency</th><th>Amount (minor)</th><th>Days</th><th>Kind</th></tr></thead>
                <tbody>
                  {plans.map((plan, index) => (
                    <tr key={String(plan.id)} className="border-t border-[#2A1E52]">
                      <td className="py-2">{String(plan.name)} <span className="text-xs text-[#B3A8D9]">{String(plan.id)}</span></td>
                      <td>{String(plan.currency)}</td>
                      <td><input type="number" className={`${inputCls} w-28`} value={Number(plan.amountMinor)}
                        onChange={(e) => {
                          const next = [...plans];
                          next[index] = { ...plan, amountMinor: Number(e.target.value) };
                          setPlans(next);
                        }} /></td>
                      <td>{String(plan.days)}</td>
                      <td>{String(plan.kind)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button className={`${primaryCls} mt-3`} onClick={async () => {
                const { status } = await api("/api/admin/pricing", { method: "PUT", body: JSON.stringify({ plans }) });
                flash(status === 200 ? "Pricing saved." : "Save failed (permission?)");
              }}>Save pricing</button>
            </div>
          )}

          {tab === "Payments" && (
            <div className={cardCls}>
              <h2 className="font-semibold mb-2">Payments ({payments.length})</h2>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[#B3A8D9]"><th>When</th><th>Provider</th><th>Actor</th><th>Plan</th><th>Amount</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={String(payment.id)} className="border-t border-[#2A1E52]">
                      <td className="py-2 text-xs">{String(payment.createdAt).slice(0, 19).replace("T", " ")}</td>
                      <td>{String(payment.provider)}</td>
                      <td className="font-mono text-xs">{String(payment.actorId).slice(0, 16)}…</td>
                      <td>{String(payment.planId)}</td>
                      <td>{String(payment.currency)} {(Number(payment.amountMinor) / 100).toLocaleString()}</td>
                      <td>{String(payment.status)}</td>
                      <td>{payment.status === "paid" && (
                        <button className={btnCls} onClick={async () => {
                          const reason = window.prompt("Refund reason (audit-logged):") ?? "";
                          if (!reason) return;
                          const { status, body } = await api("/api/admin/payments/refund", {
                            method: "POST", body: JSON.stringify({ paymentId: payment.id, reason })
                          });
                          flash(status === 200 ? "Refunded." : String(body.error ?? "Refund failed"));
                          void loadTab("Payments");
                        }}>Refund</button>
                      )}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === "System" && (
            <div className={`${cardCls} space-y-3 max-w-xl`}>
              <h2 className="font-semibold">System controls</h2>
              <label className="flex items-center justify-between text-sm">Maintenance mode
                <input type="checkbox" className="w-5 h-5 accent-[#C92F42]" checked={Boolean(system.maintenanceMode)}
                  onChange={(e) => setSystem({ ...system, maintenanceMode: e.target.checked })} /></label>
              <label className="flex items-center justify-between text-sm">Pause matching queue
                <input type="checkbox" className="w-5 h-5 accent-[#FDBA2D]" checked={Boolean(system.queuePaused)}
                  onChange={(e) => setSystem({ ...system, queuePaused: e.target.checked })} /></label>
              <div className="rounded-lg border border-[#2A1E52] p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">✦ AI companions ({Number(system.botCount ?? 0)} personas)</p>
                    <p className="text-xs text-[#B3A8D9]">Disclosed bots fill the queue when no human matches in time. Turn off once real traffic is decent — existing bot chats finish, no new bot matches.</p>
                  </div>
                  <input type="checkbox" aria-label="AI companions enabled" className="w-5 h-5 accent-[#5A32F4]"
                    checked={system.botsEnabled !== false}
                    onChange={(e) => setSystem({ ...system, botsEnabled: e.target.checked })} />
                </div>
                <div>
                  <label className="block text-xs text-[#B3A8D9] mb-1">Bot fill delay (seconds waiting before a companion joins)</label>
                  <input type="number" min={0} max={120} className={`${inputCls} w-32`}
                    value={Math.round(Number(system.botsFillDelayMs ?? 6000) / 1000)}
                    onChange={(e) => setSystem({ ...system, botsFillDelayMs: Math.max(0, Math.min(120, Number(e.target.value) || 0)) * 1000 })} />
                </div>
              </div>
              <div className="rounded-lg border border-[#2A1E52] p-3 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-semibold">⚡ Visibility Boost</p>
                    <p className="text-xs text-[#B3A8D9]">15 min matched-first + Spotlight. Pro includes daily Boosts; free 1/week. Bots never boosted; Stealth cannot spotlight.</p>
                  </div>
                  <input type="checkbox" aria-label="Boost enabled" className="w-5 h-5 accent-[#5A32F4]"
                    checked={system.boostEnabled !== false}
                    onChange={(e) => setSystem({ ...system, boostEnabled: e.target.checked })} />
                </div>
                <div>
                  <label className="block text-xs text-[#B3A8D9] mb-1">Pro Boosts per day</label>
                  <input type="number" min={0} max={20} className={`${inputCls} w-32`}
                    value={Number(system.boostProDaily ?? 3)}
                    onChange={(e) => setSystem({ ...system, boostProDaily: Math.max(0, Math.min(20, Number(e.target.value) || 0)) })} />
                </div>
              </div>
              <div>
                <label className="block text-xs text-[#B3A8D9] mb-1">Announcement (English)</label>
                <input className={`${inputCls} w-full`} value={String(system.announcement ?? "")}
                  onChange={(e) => setSystem({ ...system, announcement: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs text-[#B3A8D9] mb-1">Banned words (comma separated)</label>
                <input className={`${inputCls} w-full`} value={((system.bannedWords as string[]) ?? []).join(", ")}
                  onChange={(e) => setSystem({ ...system, bannedWords: e.target.value.split(",").map((w) => w.trim()).filter(Boolean) })} />
              </div>
              <button className={primaryCls} onClick={async () => {
                const { status } = await api("/api/admin/system", { method: "PUT", body: JSON.stringify(system) });
                flash(status === 200 ? "System config saved." : "Save failed (permission?)");
              }}>Save system config</button>
            </div>
          )}

          {tab === "Audit" && (
            <div className={cardCls}>
              <h2 className="font-semibold mb-2">Audit log ({audit.length})</h2>
              <table className="w-full text-sm">
                <thead><tr className="text-left text-[#B3A8D9]"><th>When</th><th>Admin</th><th>Action</th><th>Target</th><th>Reason</th></tr></thead>
                <tbody>
                  {audit.map((entry) => (
                    <tr key={String(entry.id)} className="border-t border-[#2A1E52]">
                      <td className="py-2 text-xs">{String(entry.createdAt).slice(0, 19).replace("T", " ")}</td>
                      <td>{String(entry.adminEmail)}</td>
                      <td>{String(entry.action)}</td>
                      <td className="font-mono text-xs">{String(entry.target)}</td>
                      <td>{String(entry.reason)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
