"use client";

import { STRINGS, type Lang } from "./i18n";

interface HeaderProps {
  signedIn: boolean;
  tier: "FREE" | "PRO";
  friendBadge: number;
  lang: Lang;
  dataSaver: boolean;
  onDataSaverChange: (value: boolean) => void;
  onFilters: () => void;
  onFriends: () => void;
  onPro: () => void;
  onAccount: () => void;
}

export function LogoMark({ size = 34 }: { size?: number }) {
  // Brand mark: "The Next Bubble" (public/brand/logo-mark.svg).
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/brand/logo-mark.svg" alt="" aria-hidden width={size} height={size}
      className="shrink-0" style={{ width: size, height: size }} />
  );
}

export default function Header(props: HeaderProps) {
  const t = STRINGS[props.lang];
  return (
    <header className="shrink-0 bg-white/85 backdrop-blur border-b border-[#EDE3D0]">
      <div className="mx-auto flex h-16 w-full max-w-7xl items-center gap-2 px-4 sm:px-6">
        <a href="/" className="flex min-w-0 items-center gap-2.5" aria-label="NextRando home">
          <LogoMark />
          <span className="font-display truncate text-[20px] font-extrabold tracking-tight text-[#1B1235]">Next<span className="text-[#5A32F4]">Rando</span></span>
        </a>
        <span className={`ml-1 hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium md:inline-flex ${props.signedIn ? "bg-[#EAF7DC] text-[#067647]" : "bg-[#F5EDD8] text-[#57506E]"}`}>
          <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-[#067647]" />
          {props.signedIn ? t.signedIn : t.instantSession}
        </span>
        {props.tier === "PRO" && (
          <span className="rounded-full bg-[#FDBA2D] px-2.5 py-1 text-xs font-bold text-[#1B1235]">PRO</span>
        )}

        <div className="flex-1" />

        <a href="/safety" className="hidden min-h-11 items-center px-2 text-sm font-medium text-[#57506E] hover:text-[#1B1235] lg:inline-flex">Safety</a>
        <label className="hidden cursor-pointer items-center gap-1.5 px-1 text-xs font-medium text-[#57506E] min-h-11 xl:flex">
          <input type="checkbox" checked={props.dataSaver} onChange={(e) => props.onDataSaverChange(e.target.checked)}
            className="h-4 w-4 accent-[#067647]" aria-label={t.dataSaver} />
          {t.dataSaver}
        </label>
        <button onClick={props.onFriends} aria-label={`${t.friends}${props.friendBadge ? `, ${props.friendBadge} pending` : ""}`}
          className="vb-hide-xs relative min-h-11 whitespace-nowrap rounded-full px-3.5 text-sm font-semibold text-[#1B1235] hover:bg-[#F5EDD8]">
          {t.friends}
          {props.friendBadge > 0 && (
            <span aria-hidden className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#C81E1E] px-1 text-[11px] font-bold text-white">{props.friendBadge}</span>
          )}
        </button>
        <button onClick={props.onPro}
          className="hidden min-h-11 whitespace-nowrap rounded-full border border-[#FFD9A0] bg-[#FFF6E8] px-3.5 text-sm font-bold text-[#8A5A00] hover:bg-[#FFEDD2] sm:block">
          {t.goPro}
        </button>
        <button onClick={props.onAccount}
          className={`min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-semibold ${props.signedIn ? "bg-[#EAF7DC] text-[#067647]" : "bg-[#1B1235] text-white hover:bg-[#2A1E52]"}`}>
          {props.signedIn ? t.account : "Sign in"}
        </button>
      </div>
    </header>
  );
}
