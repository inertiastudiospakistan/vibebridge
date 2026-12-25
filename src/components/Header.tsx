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

export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <span
      aria-hidden
      className="inline-flex shrink-0 items-center justify-center rounded-[10px] bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] shadow-[0_6px_16px_rgba(109,74,255,0.35)]"
      style={{ width: size, height: size }}
    >
      <svg width={size * 0.68} height={size * 0.68} viewBox="0 0 24 24" fill="none" aria-hidden>
        <path d="M3 17c3.2-5.4 6.2-8 9-8s5.8 2.6 9 8" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M3 17h18" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
        <circle cx="12" cy="6.4" r="2" fill="#FF6B6B" />
      </svg>
    </span>
  );
}

export default function Header(props: HeaderProps) {
  const t = STRINGS[props.lang];
  return (
    <header className="shrink-0 bg-white/85 backdrop-blur border-b border-[#E9E4F8]">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 sm:px-6">
        <a href="/" className="flex min-w-0 items-center gap-2.5" aria-label="VibeBridge home">
          <LogoMark />
          <span className="truncate text-[19px] font-extrabold tracking-tight text-[#14122B]">VibeBridge</span>
        </a>
        <span className={`ml-1 hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium md:inline-flex ${props.signedIn ? "bg-[#E4F7F0] text-[#067A5B]" : "bg-[#F1EFFA] text-[#5B5878]"}`}>
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#0FBF8F]" />
          {props.signedIn ? t.signedIn : t.instantSession}
        </span>
        {props.tier === "PRO" && (
          <span className="rounded-full bg-[#FFB84D] px-2.5 py-1 text-xs font-bold text-[#2A1A02]">PRO</span>
        )}

        <div className="flex-1" />

        <a href="/safety" className="hidden min-h-11 items-center px-2 text-sm font-medium text-[#5B5878] hover:text-[#14122B] lg:inline-flex">Safety</a>
        <label className="hidden cursor-pointer items-center gap-1.5 px-1 text-xs font-medium text-[#5B5878] min-h-11 xl:flex">
          <input type="checkbox" checked={props.dataSaver} onChange={(e) => props.onDataSaverChange(e.target.checked)}
            className="h-4 w-4 accent-[#0FBF8F]" aria-label={t.dataSaver} />
          {t.dataSaver}
        </label>
        <label className="sr-only" htmlFor="lang-select">Language</label>
        <select id="lang-select" value={props.lang} onChange={(e) => props.onLangChange(e.target.value as Lang)}
          className="hidden min-h-11 rounded-full border border-[#E3DEF5] bg-white px-2.5 text-xs font-medium text-[#14122B] sm:block">
          <option value="en">EN</option>
          <option value="roman">Roman</option>
          <option value="ur">اردو</option>
        </select>
        <button onClick={props.onFriends} aria-label={`${t.friends}${props.friendBadge ? `, ${props.friendBadge} pending` : ""}`}
          className="vb-hide-xs relative min-h-11 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold text-[#14122B] hover:bg-[#F1EFFA]">
          {t.friends}
          {props.friendBadge > 0 && (
            <span aria-hidden className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF6B6B] px-1 text-[11px] font-bold text-white">{props.friendBadge}</span>
          )}
        </button>
        <button onClick={props.onPro}
          className="hidden min-h-11 whitespace-nowrap rounded-full border border-[#FFD9A0] bg-[#FFF6E8] px-3.5 text-sm font-bold text-[#8A5A00] hover:bg-[#FFEDD2] sm:block">
          {t.goPro}
        </button>
        <button onClick={props.onAccount}
          className={`min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-semibold ${props.signedIn ? "bg-[#E4F7F0] text-[#067A5B]" : "bg-[#14122B] text-white hover:bg-[#26224A]"}`}>
          {props.signedIn ? t.account : props.lang === "ur" ? "سائن ان" : "Sign in"}
        </button>
      </div>
    </header>
  );
}
