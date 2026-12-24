"use client";

import { STRINGS, type Lang } from "./i18n";

interface HeaderProps {
  signedIn: boolean;
  tier: "FREE" | "PRO";
  friendBadge: number;
  lang: Lang;
  dataSaver: boolean;
  onLangChange: (lang: Lang) => void;
  onDataSaverChange: (value: boolean) => void;
  onFilters: () => void;
  onFriends: () => void;
  onPro: () => void;
  onAccount: () => void;
}

export default function Header(props: HeaderProps) {
  const t = STRINGS[props.lang];
  return (
    <header className="min-h-14 shrink-0 bg-[#0F1729] border-b border-[#2A3D63] flex items-center gap-1.5 sm:gap-2 px-2 sm:px-4 py-1.5">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-lg font-bold tracking-tight bg-[linear-gradient(135deg,#9D8FFF,#5EEAD4)] bg-clip-text text-transparent">VibeBridge</span>
        <span className={`hidden md:inline-flex text-xs px-2 py-1 rounded-full ${props.signedIn ? "bg-[#2EE6A8] text-[#03251B] font-semibold" : "bg-[#182640] text-[#A9BADB]"}`}>
          {props.signedIn ? t.signedIn : t.instantSession}
        </span>
        {props.tier === "PRO" && (
          <span className="text-xs font-bold px-2 py-1 rounded-full bg-[#FFB84D] text-[#2A1A02]">PRO</span>
        )}
      </div>
      <div className="flex-1" />
      <label className="hidden sm:flex items-center gap-1.5 text-xs text-[#A9BADB] cursor-pointer min-h-11 px-1">
        <input type="checkbox" checked={props.dataSaver} onChange={(e) => props.onDataSaverChange(e.target.checked)}
          className="w-4 h-4 accent-[#2EE6A8]" aria-label={t.dataSaver} />
        {t.dataSaver}
      </label>
      <label className="sr-only" htmlFor="lang-select">Language</label>
      <select id="lang-select" value={props.lang} onChange={(e) => props.onLangChange(e.target.value as Lang)}
        className="min-h-11 rounded-lg bg-[#182640] border border-[#2A3D63] text-xs text-[#F4F7FF] px-1.5">
        <option value="en">EN</option>
        <option value="roman">Roman</option>
        <option value="ur">اردو</option>
      </select>
      <button onClick={props.onFilters} className="hidden sm:block min-h-11 px-3 rounded-lg bg-[#182640] border border-[#2A3D63] text-sm text-[#F4F7FF] hover:border-[#6D5DF6]">{t.filters}</button>
      <button onClick={props.onFriends} aria-label={`${t.friends}${props.friendBadge ? `, ${props.friendBadge} pending` : ""}`}
        className="relative min-h-11 px-3 rounded-lg bg-[#182640] border border-[#2A3D63] text-sm text-[#F4F7FF] hover:border-[#6D5DF6]">
        {t.friends}
        {props.friendBadge > 0 && (
          <span aria-hidden className="absolute -top-1.5 -end-1.5 min-w-5 h-5 px-1 rounded-full bg-[#2EE6A8] text-[#03251B] text-[11px] font-bold flex items-center justify-center">{props.friendBadge}</span>
        )}
      </button>
      <button onClick={props.onPro} className="min-h-11 px-3 rounded-lg bg-[#FFB84D] text-[#2A1A02] text-sm font-bold hover:brightness-110">{t.goPro}</button>
      <button onClick={props.onAccount}
        className={`min-h-11 px-3 rounded-lg text-sm font-semibold ${props.signedIn ? "bg-[#2EE6A8] text-[#03251B]" : "text-white bg-[linear-gradient(135deg,#5546D9,#3B5BDB)]"}`}>
        {props.signedIn ? t.account : t.signIn}
      </button>
    </header>
  );
}
