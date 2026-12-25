"use client";

import { COUNTRIES, DEFAULT_STEALTH, type Filters, type Gender, type Profile, type PublicPartner, type StealthSettings, type Tier } from "@/lib/types";
import { STRINGS, WORLD_CITIES, type Lang } from "./i18n";

export type ChatStatus = "idle" | "waiting" | "matched";

interface SidebarProps {
  open: boolean;
  status: ChatStatus;
  profile: Profile;
  filters: Filters;
  partner: PublicPartner | null;
  matchKind: "stranger" | "friend" | "group" | null;
  queuePosition: number;
  widenStage: number;
  onProfileChange: (profile: Profile) => void;
  onFiltersChange: (filters: Filters) => void;
  onStart: () => void;
  onSkip: () => void;
  onStop: () => void;
  lang: Lang;
  dataSaver: boolean;
  onDataSaverChange: (value: boolean) => void;
  onClose: () => void;
  tier: Tier;
  genderTrialRemaining: number;
  locationTrialRemaining: number;
  onPro: () => void;
  onStealthChange: (stealth: StealthSettings) => void;
}

const inputClass = "w-full min-h-11 bg-[#FBFAFF] border border-[#E3DEF5] rounded-xl px-3 py-2 text-base sm:text-sm text-[#14122B]";
const labelClass = "block text-xs font-semibold text-[#5B5878] mb-1.5";
const summaryClass = "flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-[#14122B] [&::-webkit-details-marker]:hidden";

export default function Sidebar(props: SidebarProps) {
  const { profile, filters, status, partner, matchKind } = props;
  const t = STRINGS[props.lang];
  return (
    <aside aria-label={t.matchControls} className="h-full w-72 max-w-[85vw] shrink-0 space-y-4 overflow-y-auto border-e border-[#E9E4F8] bg-white p-4">
      <div className="flex items-center justify-between lg:hidden">
        <span className="text-base font-bold text-[#14122B]">{t.matchControls}</span>
        <button onClick={props.onClose} aria-label="Close" className="min-h-11 min-w-11 rounded-full bg-[#F1EFFA] text-[#5B5878]">✕</button>
      </div>

      <section>
        {status === "matched" ? (
          <button onClick={props.onSkip} className="min-h-[52px] w-full rounded-full bg-[#FF6B6B] py-3 font-bold text-white shadow-[0_10px_24px_rgba(255,107,107,0.35)] hover:brightness-105">
            {t.skip}
          </button>
        ) : status === "waiting" ? (
          <div className="space-y-2">
            <button disabled className="w-full rounded-full bg-[#6D4AFF] py-3 font-bold text-white opacity-80">{t.finding}</button>
            <button onClick={props.onStop} className="min-h-11 w-full rounded-full border border-[#E3DEF5] bg-white py-2 text-sm font-semibold text-[#14122B]">{t.stop}</button>
            <p className="text-xs text-[#5B5878]">
              Queue position {props.queuePosition || 1}
              {filters.smartWiden && props.widenStage > 0 ? " · filters widened to find you a match faster" : ""}
            </p>
          </div>
        ) : (
          <button onClick={props.onStart} className="min-h-[52px] w-full rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] py-3 font-bold text-white shadow-[0_10px_26px_rgba(109,74,255,0.38)] hover:brightness-110">
            {t.startChat}
          </button>
        )}
        {status !== "matched" && <p className="mt-2.5 text-[11px] leading-relaxed text-[#8A87A6]">{t.adultNotice}</p>}
      </section>

      {partner && (
        <section className="rounded-2xl border border-[#E9E4F8] bg-[#FBFAFF] p-3.5">
          <div className="flex items-center gap-2.5">
            <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#FF6B6B,#FFB84D)] text-sm font-extrabold text-white">
              {partner.alias.slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className={`h-2 w-2 shrink-0 rounded-full ${partner.online ? "bg-[#0FBF8F]" : "bg-[#C9C4DE]"}`} />
                <span className="truncate font-bold text-[#14122B]">{partner.alias}</span>
                {partner.tier === "PRO" && <span className="rounded-full bg-[#FFB84D] px-1.5 py-0.5 text-[10px] font-bold text-[#2A1A02]">PRO</span>}
                {partner.isBot && <span className="shrink-0 rounded-full bg-[#EFEBFF] px-2 py-0.5 text-[10px] font-bold text-[#5A38E0] ring-1 ring-[#D9CFFF]">✦ AI companion</span>}
              </span>
              <span className="block truncate text-xs text-[#5B5878]">
                {[partner.city, partner.country].filter(Boolean).join(", ") || "Somewhere"} · {partner.age}
              </span>
            </span>
          </div>
          <p className="mt-2 text-[11px] font-medium text-[#8A87A6]">{matchKind === "friend" ? "Friend thread" : matchKind === "group" ? "Group room" : "Ephemeral match"}</p>
        </section>
      )}

      <details className="rounded-2xl border border-[#E9E4F8] px-3.5 py-1" open={status !== "matched"}>
        <summary className={summaryClass}>Your profile <span aria-hidden className="text-[#8A87A6]">⌄</span></summary>
        <div className="space-y-3 pb-3.5">
          <div>
            <label className={labelClass} htmlFor="sb-alias">Display name</label>
            <input id="sb-alias" className={inputClass} value={profile.alias} maxLength={32}
              onChange={(e) => props.onProfileChange({ ...profile, alias: e.target.value })} />
          </div>
          <div>
            <label className={labelClass} htmlFor="sb-age">Your age (18–80+)</label>
            <input id="sb-age" type="number" min={18} max={99} className={inputClass} value={profile.age}
              onChange={(e) => props.onProfileChange({ ...profile, age: Math.max(18, Math.min(99, Number(e.target.value) || 21)) })} />
          </div>
          <div>
            <label className={labelClass} htmlFor="sb-gender">Your gender</label>
            <select id="sb-gender" className={inputClass} value={profile.gender}
              onChange={(e) => props.onProfileChange({ ...profile, gender: e.target.value as Gender })}>
              <option value="ANY">Prefer not to say</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="NON_BINARY">Non-binary</option>
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="sb-country">Country</label>
            <select id="sb-country" className={inputClass} value={profile.country}
              onChange={(e) => props.onProfileChange({ ...profile, country: e.target.value })}>
              {COUNTRIES.map((country) => (
                <option key={country || "any"} value={country}>{country || "Anywhere"}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelClass} htmlFor="sb-city">City (approximate region only)</label>
            <input id="sb-city" className={inputClass} value={profile.city} maxLength={64} placeholder="e.g. London" list="world-cities"
              onChange={(e) => props.onProfileChange({ ...profile, city: e.target.value })} />
          </div>
        </div>
      </details>

      <details className="rounded-2xl border border-[#E9E4F8] px-3.5 py-1">
        <summary className={summaryClass}>Match preferences <span aria-hidden className="text-[#8A87A6]">⌄</span></summary>
        <div className="space-y-3 pb-3.5">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className={labelClass} htmlFor="sb-min-age">Min age</label>
              <input id="sb-min-age" type="number" min={18} max={99} className={inputClass} value={filters.minAge}
                onChange={(e) => props.onFiltersChange({ ...filters, minAge: Math.max(18, Number(e.target.value) || 18) })} />
            </div>
            <div>
              <label className={labelClass} htmlFor="sb-max-age">Max age</label>
              <input id="sb-max-age" type="number" min={18} max={99} className={inputClass} value={filters.maxAge}
                onChange={(e) => props.onFiltersChange({ ...filters, maxAge: Math.max(18, Number(e.target.value) || 80) })} />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="sb-filter-gender">Looking for</label>
            <select id="sb-filter-gender" className={inputClass} value={filters.gender}
              onChange={(e) => props.onFiltersChange({ ...filters, gender: e.target.value as Gender })}>
              <option value="ANY">Any</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="NON_BINARY">Non-binary</option>
            </select>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#8A87A6]">
              {props.tier === "PRO" ? "Pro: unlimited gender filtering."
                : props.genderTrialRemaining > 0 ? "1 free gender-filtered match today · Pro = unlimited."
                : "Free gender match used today · Pro = unlimited."}
            </p>
          </div>
          <div>
            <label className={labelClass} htmlFor="sb-filter-country">Country {props.tier === "PRO" ? "" : "🔒 Pro"}</label>
            <select id="sb-filter-country" className={inputClass} value={filters.country}
              onChange={(e) => props.onFiltersChange({ ...filters, country: e.target.value })}>
              {COUNTRIES.map((country) => (
                <option key={country || "any"} value={country}>{country || "Anywhere"}</option>
              ))}
            </select>
          </div>
          <p className="-mt-1 text-[11px] leading-relaxed text-[#8A87A6]">
            {props.tier === "PRO" ? "Pro: unlimited location filtering."
              : props.locationTrialRemaining > 0 ? "1 free location-filtered match today · Pro = unlimited."
              : "Free location match used today · Pro = unlimited."}
          </p>
          <div>
            <label className={labelClass} htmlFor="sb-filter-city">City {props.tier === "PRO" ? "" : "🔒 Pro"}</label>
            <input id="sb-filter-city" className={inputClass} value={filters.city} maxLength={64} placeholder="Any city" list="world-cities"
              onChange={(e) => props.onFiltersChange({ ...filters, city: e.target.value })} />
          </div>
          <label className="flex items-center justify-between gap-3 text-sm font-medium text-[#14122B]">
            <span>Smart Widen
              <span className="block text-xs font-normal text-[#5B5878]">Widen narrow filters if the queue is quiet</span>
            </span>
            <input type="checkbox" checked={filters.smartWiden} className="h-5 w-5 shrink-0 accent-[#6D4AFF]"
              onChange={(e) => props.onFiltersChange({ ...filters, smartWiden: e.target.checked })} />
          </label>
        </div>
      </details>

      <details className="rounded-2xl border border-[#E9E4F8] px-3.5 py-1">
        <summary className={summaryClass}>
          <span>🫥 Invisibility <span className="ms-1 rounded-full bg-[#FFB84D] px-1.5 py-0.5 text-[10px] font-bold text-[#2A1A02]">PRO</span></span>
          <span aria-hidden className="text-[#8A87A6]">⌄</span>
        </summary>
        <div className="space-y-1 pb-3.5">
          <p className="pb-1 text-[11px] leading-relaxed text-[#8A87A6]">Stealth Mode hides your signals from other people — never from moderation, reports or blocks.</p>
          {([
            ["hideOnline", "Hide online status", "Others see “recently”, no green dot"],
            ["hideTyping", "Hide typing", "No typing indicator or preview"],
            ["hideReadReceipts", "Hide read receipts", "No blue ticks from you"],
            ["hideLocation", "Hide city & country", "You appear as “Somewhere”"],
            ["hideMood", "Hide mood", "Mood stays private"],
            ["invisibleEntrance", "Invisible entrance", "No join announcement in rooms"],
            ["ghostBrowse", "Ghost browse rooms", "Quiet entrance, no typing/read signals"]
          ] as Array<[keyof StealthSettings, string, string]>).map(([key, label, hint]) => {
            const stealth = profile.stealth ?? DEFAULT_STEALTH;
            const locked = props.tier !== "PRO";
            return (
              <label key={key} className="flex min-h-11 items-center justify-between gap-3 text-sm font-medium text-[#14122B]">
                <span>{locked ? "🔒 " : ""}{label}
                  <span className="block text-xs font-normal text-[#5B5878]">{hint}</span>
                </span>
                <input type="checkbox" checked={!locked && stealth[key]} disabled={locked}
                  aria-label={label}
                  className="h-5 w-5 shrink-0 accent-[#6D4AFF] disabled:opacity-40"
                  onChange={(e) => props.onStealthChange({ ...stealth, [key]: e.target.checked })} />
              </label>
            );
          })}
          <p className="pt-1 text-[11px] text-[#8A87A6]">Still counted honestly in room members — no fake-empty rooms.</p>
          {props.tier !== "PRO" && (
            <button onClick={props.onPro} className="mt-2 min-h-11 w-full rounded-full bg-[#FFB84D] font-extrabold text-[#2A1A02] shadow-[0_8px_20px_rgba(255,184,77,0.4)]">
              Unlock with Pro
            </button>
          )}
        </div>
      </details>

      <datalist id="world-cities">{WORLD_CITIES.map((city) => <option key={city} value={city} />)}</datalist>
      <label className="flex items-center justify-between gap-3 rounded-2xl border border-[#E9E4F8] px-3.5 py-3 text-sm font-medium text-[#14122B]">
        <span>{t.dataSaver}<span className="block text-xs font-normal text-[#5B5878]">Tap-to-load photos, audio-first calls</span></span>
        <input type="checkbox" checked={props.dataSaver} onChange={(e) => props.onDataSaverChange(e.target.checked)} className="h-5 w-5 shrink-0 accent-[#0FBF8F]" aria-label={t.dataSaver} />
      </label>
    </aside>
  );
}
