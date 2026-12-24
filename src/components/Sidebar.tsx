"use client";

import { COUNTRIES, type Filters, type Gender, type Profile, type PublicPartner } from "@/lib/types";
import { PK_CITIES, STRINGS, type Lang } from "./i18n";

export type ChatStatus = "idle" | "waiting" | "matched";

interface SidebarProps {
  open: boolean;
  status: ChatStatus;
  profile: Profile;
  filters: Filters;
  partner: PublicPartner | null;
  matchKind: "stranger" | "friend" | null;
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
}

const inputClass = "w-full min-h-11 bg-[#182640] border border-[#2A3D63] rounded-lg px-3 py-2 text-base sm:text-sm text-[#F4F7FF]";
const labelClass = "block text-xs font-medium text-[#A9BADB] mb-1";

export default function Sidebar(props: SidebarProps) {
  const { profile, filters, status, partner, matchKind } = props;
  const t = STRINGS[props.lang];
  return (
    <aside aria-label={t.matchControls} className="w-72 max-w-[85vw] h-full shrink-0 bg-[#0F1729] border-e border-[#2A3D63] overflow-y-auto p-4 space-y-5">
      <div className="flex items-center justify-between lg:hidden">
        <span className="text-sm font-semibold text-[#F4F7FF]">{t.matchControls}</span>
        <button onClick={props.onClose} aria-label="Close" className="min-w-11 min-h-11 rounded-lg bg-[#182640] text-[#A9BADB]">✕</button>
      </div>
      <section>
        {status === "matched" ? (
          <button onClick={props.onSkip} className="w-full min-h-12 py-3 rounded-xl bg-[#C92F42] text-white font-semibold hover:brightness-110">
            {t.skip}
          </button>
        ) : status === "waiting" ? (
          <div className="space-y-2">
            <button disabled className="w-full py-3 rounded-xl bg-[#6D5DF6] text-white font-semibold opacity-80">
              {t.finding}
            </button>
            <button onClick={props.onStop} className="w-full py-2 rounded-xl bg-[#182640] border border-[#2A3D63] text-sm text-[#F4F7FF]">
              {t.stop}
            </button>
            <p className="text-xs text-[#A9BADB]">
              Queue position {props.queuePosition || 1}
              {filters.smartWiden && props.widenStage > 0 ? " · filters widened to find you a match faster" : ""}
            </p>
          </div>
        ) : (
          <button onClick={props.onStart} className="w-full min-h-12 py-3 rounded-xl text-white font-semibold bg-[linear-gradient(135deg,#5546D9,#3B5BDB)] hover:brightness-110">
            {t.startChat}
          </button>
        )}
        <p className="mt-2 text-[11px] leading-relaxed text-[#A9BADB]">
          {t.adultNotice}
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#F4F7FF]">Your profile</h2>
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
          <input id="sb-city" className={inputClass} value={profile.city} maxLength={64} placeholder="e.g. Lahore" list="pk-cities"
            onChange={(e) => props.onProfileChange({ ...profile, city: e.target.value })} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[#F4F7FF]">Match filters</h2>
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
        </div>
        <div>
          <label className={labelClass} htmlFor="sb-filter-country">Country</label>
          <select id="sb-filter-country" className={inputClass} value={filters.country}
            onChange={(e) => props.onFiltersChange({ ...filters, country: e.target.value })}>
            {COUNTRIES.map((country) => (
              <option key={country || "any"} value={country}>{country || "Anywhere"}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="sb-filter-city">City</label>
          <input id="sb-filter-city" className={inputClass} value={filters.city} maxLength={64} placeholder="Any city" list="pk-cities"
            onChange={(e) => props.onFiltersChange({ ...filters, city: e.target.value })} />
        </div>
        <label className="flex items-center justify-between gap-3 text-sm text-[#F4F7FF]">
          <span>Smart Widen
            <span className="block text-xs text-[#A9BADB]">Widen narrow filters if the queue is quiet</span>
          </span>
          <input type="checkbox" checked={filters.smartWiden} className="w-5 h-5 accent-[#6D5DF6]"
            onChange={(e) => props.onFiltersChange({ ...filters, smartWiden: e.target.checked })} />
        </label>
      </section>

      {partner && (
        <section className="bg-[#182640] border border-[#2A3D63] rounded-xl p-3">
          <div className="flex items-center gap-2">
            <span className={`w-2.5 h-2.5 rounded-full ${partner.online ? "bg-[#2EE6A8]" : "bg-[#A9BADB]"}`} />
            <span className="font-semibold text-[#F4F7FF] truncate">{partner.alias}</span>
            {partner.tier === "PRO" && <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFB84D] text-[#2A1A02]">PRO</span>}
          </div>
          <p className="mt-1 text-xs text-[#A9BADB]">
            {[partner.city, partner.country].filter(Boolean).join(", ") || "Somewhere"} · {partner.age}
          </p>
          <p className="mt-1 text-[11px] text-[#A9BADB]">{matchKind === "friend" ? "Friend Thread" : "Ephemeral Match"}</p>
        </section>
      )}
          <datalist id="pk-cities">{PK_CITIES.map((city) => <option key={city} value={city} />)}</datalist>
      <label className="flex items-center justify-between gap-3 text-sm text-[#F4F7FF]">
        <span>{t.dataSaver}<span className="block text-xs text-[#A9BADB]">Tap-to-load photos, audio-first calls</span></span>
        <input type="checkbox" checked={props.dataSaver} onChange={(e) => props.onDataSaverChange(e.target.checked)} className="w-5 h-5 accent-[#2EE6A8]" aria-label={t.dataSaver} />
      </label>
    </aside>
  );
}
