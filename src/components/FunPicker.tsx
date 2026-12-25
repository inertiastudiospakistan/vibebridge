"use client";

import { useEffect, useMemo, useState } from "react";
import {
  EMOJI_CATEGORIES,
  GIF_CATEGORIES,
  GIF_TILES,
  SKIN_TONES,
  SOUNDS,
  STICKER_PACKS,
  applySkinTone,
  searchEmojis,
  stickerById,
  type GifCategory,
  type GifTile,
  type SoundDef,
  type Sticker,
} from "@/lib/funData";
import { unlockAudio } from "./soundboard";

export type FunPickerTab = "emoji" | "stickers" | "gifs" | "sounds" | "more";
export interface FunMoreItem { icon: string; label: string; group: string; onClick: () => void; }

export interface FunPickerProps {
  open: boolean;
  onClose: () => void;
  onEmoji: (emoji: string) => void;
  onSticker: (sticker: Sticker) => void;
  onGif: (gif: GifTile) => void;
  onSound: (sound: SoundDef) => void;
  initialTab?: FunPickerTab;
  moreItems?: FunMoreItem[];
}

const RECENT_EMOJI_KEY = "vibebridge_recent_emoji";
const RECENT_STICKER_KEY = "vibebridge_recent_stickers";
const SKIN_TONE_KEY = "vibebridge_skin_tone";
const MAX_RECENT = 24;

function loadList(key: string): string[] {
  try {
    const raw = window.localStorage.getItem(key);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string").slice(0, MAX_RECENT)
      : [];
  } catch {
    return [];
  }
}

function saveList(key: string, list: string[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(list.slice(0, MAX_RECENT)));
  } catch {
    // Private mode etc. — recents are a nicety, never an error.
  }
}

const ANIM_CSS = `
@keyframes vb-bounce { 0%,100% { transform: translateY(0) scale(1); } 30% { transform: translateY(-14%) scale(1.06); } 55% { transform: translateY(2%) scale(.97); } }
@keyframes vb-wiggle { 0%,100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg) scale(1.08); } }
@keyframes vb-pop { 0%,100% { transform: scale(1); } 40% { transform: scale(1.22); } 65% { transform: scale(.94); } }
@keyframes vb-spin { 0% { transform: rotate(0deg) scale(1); } 50% { transform: rotate(180deg) scale(1.12); } 100% { transform: rotate(360deg) scale(1); } }
@keyframes vb-float { 0%,100% { transform: translateY(4%); } 50% { transform: translateY(-8%); } }
@keyframes vb-sheet-in { from { transform: translateY(24px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }
.vb-anim-bounce { animation: vb-bounce 1.1s ease-in-out infinite; }
.vb-anim-wiggle { animation: vb-wiggle .7s ease-in-out infinite; }
.vb-anim-pop { animation: vb-pop 1.2s ease-in-out infinite; }
.vb-anim-spin { animation: vb-spin 2.4s ease-in-out infinite; }
.vb-anim-float { animation: vb-float 2.2s ease-in-out infinite; }
.vb-sheet-in { animation: vb-sheet-in .22s ease-out; }
@media (prefers-reduced-motion: reduce) {
  .vb-anim-bounce, .vb-anim-wiggle, .vb-anim-pop, .vb-anim-spin, .vb-anim-float, .vb-sheet-in { animation: none !important; }
}
`;

const TABS: { id: FunPickerTab; label: string; icon: string }[] = [
  { id: "emoji", label: "Emoji", icon: "😀" },
  { id: "stickers", label: "Stickers", icon: "✨" },
  { id: "gifs", label: "GIFs", icon: "🎞️" },
  { id: "sounds", label: "Sounds", icon: "🔊" },
  { id: "more", label: "More", icon: "➕" },
];

export default function FunPicker({
  open,
  onClose,
  onEmoji,
  onSticker,
  onGif,
  onSound,
  initialTab,
  moreItems,
}: FunPickerProps) {
  const [tab, setTab] = useState<FunPickerTab>(initialTab ?? "emoji");
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState<string>("smileys");
  const [packId, setPackId] = useState<string>(STICKER_PACKS[0]?.id ?? "vibes");
  const [gifCategory, setGifCategory] = useState<GifCategory | "all">("all");
  const [skinTone, setSkinTone] = useState<string>("default");
  const [recentEmojis, setRecentEmojis] = useState<string[]>([]);
  const [recentStickerIds, setRecentStickerIds] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab ?? "emoji");
    setQuery("");
    setRecentEmojis(loadList(RECENT_EMOJI_KEY));
    setRecentStickerIds(loadList(RECENT_STICKER_KEY));
    try {
      const saved = window.localStorage.getItem(SKIN_TONE_KEY);
      if (saved && SKIN_TONES.some((t) => t.id === saved)) setSkinTone(saved);
    } catch {
      // ignore
    }
  }, [open, initialTab]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const visibleEmojis = useMemo<string[]>(() => {
    const q = query.trim();
    let list: string[];
    if (q) list = searchEmojis(q);
    else if (categoryId === "recent") list = recentEmojis;
    else
      list =
        EMOJI_CATEGORIES.find((c) => c.id === categoryId)?.emojis ??
        EMOJI_CATEGORIES[0].emojis;
    return list.map((e) => applySkinTone(e, skinTone));
  }, [query, categoryId, recentEmojis, skinTone]);

  const activePack =
    STICKER_PACKS.find((p) => p.id === packId) ?? STICKER_PACKS[0];
  const recentStickers = useMemo(
    () =>
      recentStickerIds
        .map((id) => stickerById(id))
        .filter((s): s is Sticker => Boolean(s)),
    [recentStickerIds]
  );

  const visibleGifs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GIF_TILES.filter((g) => {
      if (gifCategory !== "all" && g.category !== gifCategory) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) || g.category.includes(q) || g.scene.includes(q)
      );
    });
  }, [query, gifCategory]);

  if (!open) return null;

  const pickEmoji = (emoji: string) => {
    const next = [emoji, ...recentEmojis.filter((e) => e !== emoji)].slice(0, MAX_RECENT);
    setRecentEmojis(next);
    saveList(RECENT_EMOJI_KEY, next);
    onEmoji(emoji); // Stay open: people usually send a few in a row.
  };

  const pickSticker = (sticker: Sticker) => {
    const next = [sticker.id, ...recentStickerIds.filter((id) => id !== sticker.id)].slice(
      0,
      MAX_RECENT
    );
    setRecentStickerIds(next);
    saveList(RECENT_STICKER_KEY, next);
    onSticker(sticker);
    onClose();
  };

  const pickGif = (gif: GifTile) => {
    onGif(gif);
    onClose();
  };

  const pickSound = (sound: SoundDef) => {
    unlockAudio(); // Inside the tap, so playback isn't autoplay-blocked.
    onSound(sound);
    onClose();
  };

  const chooseSkinTone = (id: string) => {
    setSkinTone(id);
    try {
      window.localStorage.setItem(SKIN_TONE_KEY, id);
    } catch {
      // ignore
    }
  };

  const searchPlaceholder =
    tab === "emoji"
      ? "Search emoji — heart, fire, cat, pizza…"
      : tab === "gifs"
        ? "Search GIFs — laugh, coffee, party…"
        : "Search…";

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Emoji, stickers, GIFs and sounds">
      <style>{ANIM_CSS}</style>
      <button
        type="button"
        aria-label="Close picker"
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-[#14122B]/25 sm:bg-transparent"
      />
      <div className="vb-sheet-in absolute inset-x-0 bottom-0 flex max-h-[72dvh] flex-col overflow-hidden rounded-t-3xl bg-white text-[#14122B] shadow-[0_12px_40px_rgba(20,18,43,0.22)] sm:inset-x-auto sm:right-4 sm:bottom-24 sm:max-h-[560px] sm:w-[430px] sm:rounded-3xl sm:border sm:border-[#E3DEF5]">
        {/* Header: tabs + close */}
        <div className="flex items-center gap-1 border-b border-[#E3DEF5] px-3 pt-3 pb-2">
          <div role="tablist" aria-label="Picker sections" className="flex flex-1 gap-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => {
                  setTab(t.id);
                  setQuery("");
                }}
                className={`min-h-[40px] flex-1 rounded-full px-2 text-sm font-semibold transition-colors ${
                  tab === t.id
                    ? "bg-[#6D4AFF] text-white shadow-[0_6px_18px_rgba(109,74,255,0.35)]"
                    : "bg-[#F6F5FB] text-[#5B5878] hover:bg-[#EFEBFF]"
                }`}
              >
                <span aria-hidden="true">{t.icon}</span> {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="ml-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F6F5FB] text-lg text-[#5B5878] hover:bg-[#EFEBFF]"
          >
            ✕
          </button>
        </div>

        {/* Search (emoji + GIFs) */}
        {(tab === "emoji" || tab === "gifs") && (
          <div className="px-3 pt-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              className="h-11 w-full rounded-2xl border border-[#E3DEF5] bg-[#F6F5FB] px-4 text-sm text-[#14122B] outline-none placeholder:text-[#8A87A6] focus:border-[#6D4AFF] focus:bg-white"
            />
          </div>
        )}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
          {tab === "emoji" && (
            <>
              <div className="mb-2 flex items-center gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Emoji categories">
                {recentEmojis.length > 0 && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={categoryId === "recent" && !query}
                    aria-label="Recent emojis"
                    title="Recent"
                    onClick={() => {
                      setCategoryId("recent");
                      setQuery("");
                    }}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
                      categoryId === "recent" && !query ? "bg-[#EFEBFF] ring-2 ring-[#6D4AFF]" : "hover:bg-[#F6F5FB]"
                    }`}
                  >
                    🕘
                  </button>
                )}
                {EMOJI_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={categoryId === cat.id && !query}
                    aria-label={cat.label}
                    title={cat.label}
                    onClick={() => {
                      setCategoryId(cat.id);
                      setQuery("");
                    }}
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
                      categoryId === cat.id && !query ? "bg-[#EFEBFF] ring-2 ring-[#6D4AFF]" : "hover:bg-[#F6F5FB]"
                    }`}
                  >
                    {cat.icon}
                  </button>
                ))}
                <div className="ml-auto flex shrink-0 items-center gap-0.5 pl-2" role="group" aria-label="Skin tone">
                  {SKIN_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      aria-label={`Skin tone: ${tone.label}`}
                      aria-pressed={skinTone === tone.id}
                      title={tone.label}
                      onClick={() => chooseSkinTone(tone.id)}
                      className={`flex h-9 w-9 items-center justify-center rounded-full text-base ${
                        skinTone === tone.id ? "bg-[#EFEBFF] ring-2 ring-[#6D4AFF]" : "hover:bg-[#F6F5FB]"
                      }`}
                    >
                      {tone.swatch}
                    </button>
                  ))}
                </div>
              </div>

              {visibleEmojis.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#5B5878]">
                  No emoji matches “{query}”. Try “heart”, “fire” or “cat”.
                </p>
              ) : (
                <div className="grid grid-cols-8 gap-0.5 sm:grid-cols-9" role="listbox" aria-label="Emojis">
                  {visibleEmojis.map((emoji, i) => (
                    <button
                      key={`${emoji}-${i}`}
                      type="button"
                      aria-label={`Send emoji ${emoji}`}
                      onClick={() => pickEmoji(emoji)}
                      className="flex h-11 min-w-[40px] items-center justify-center rounded-xl text-[22px] leading-none transition-transform hover:scale-125 hover:bg-[#F6F5FB] active:scale-110"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === "stickers" && (
            <>
              <div className="mb-3 flex gap-1" role="tablist" aria-label="Sticker packs">
                {STICKER_PACKS.map((pack) => (
                  <button
                    key={pack.id}
                    type="button"
                    role="tab"
                    aria-selected={packId === pack.id}
                    onClick={() => setPackId(pack.id)}
                    className={`min-h-[40px] flex-1 rounded-full px-2 text-sm font-semibold ${
                      packId === pack.id
                        ? "bg-[#FF6B6B] text-white"
                        : "bg-[#F6F5FB] text-[#5B5878] hover:bg-[#EFEBFF]"
                    }`}
                  >
                    <span aria-hidden="true">{pack.icon}</span> {pack.label}
                  </button>
                ))}
              </div>

              {recentStickers.length > 0 && (
                <>
                  <p className="mb-1.5 text-xs font-semibold tracking-wide text-[#8A87A6] uppercase">Recent</p>
                  <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
                    {recentStickers.map((sticker) => (
                      <button
                        key={`recent-${sticker.id}`}
                        type="button"
                        aria-label={`Send sticker ${sticker.label}`}
                        title={sticker.label}
                        onClick={() => pickSticker(sticker)}
                        style={{ background: sticker.bg }}
                        className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-3xl shadow-sm transition-transform hover:scale-105"
                      >
                        <span className={`vb-anim-${sticker.anim}`} aria-hidden="true">{sticker.emoji}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              <div className="grid grid-cols-4 gap-2">
                {activePack.stickers.map((sticker) => (
                  <button
                    key={sticker.id}
                    type="button"
                    aria-label={`Send sticker ${sticker.label}`}
                    onClick={() => pickSticker(sticker)}
                    style={{ background: sticker.bg }}
                    className="flex aspect-square flex-col items-center justify-center gap-1 rounded-3xl p-1 shadow-sm transition-transform hover:scale-[1.04] active:scale-95"
                  >
                    <span className={`vb-anim-${sticker.anim} text-4xl leading-none`} aria-hidden="true">
                      {sticker.emoji}
                    </span>
                    <span className="w-full truncate text-center text-[11px] font-medium text-[#14122B]/70">
                      {sticker.label}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "gifs" && (
            <>
              <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="GIF categories">
                {GIF_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={gifCategory === cat.id}
                    onClick={() => setGifCategory(cat.id)}
                    className={`min-h-[36px] shrink-0 rounded-full px-3.5 text-sm font-semibold ${
                      gifCategory === cat.id
                        ? "bg-[#0FBF8F] text-white"
                        : "bg-[#F6F5FB] text-[#5B5878] hover:bg-[#EFEBFF]"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              {visibleGifs.length === 0 ? (
                <p className="py-10 text-center text-sm text-[#5B5878]">
                  No GIF matches “{query}”. Try “laugh” or “coffee”.
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {visibleGifs.map((gif) => (
                    <button
                      key={gif.id}
                      type="button"
                      aria-label={`Send GIF ${gif.title}`}
                      onClick={() => pickGif(gif)}
                      style={{ background: gif.gradient }}
                      className="relative flex h-28 flex-col items-center justify-center overflow-hidden rounded-3xl shadow-sm transition-transform hover:scale-[1.02] active:scale-95"
                    >
                      <span className="absolute top-2 left-2 rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white">
                        GIF
                      </span>
                      <span className={`vb-anim-${gif.anim} text-5xl leading-none drop-shadow`} aria-hidden="true">
                        {gif.scene}
                      </span>
                      <span className="mt-2 px-2 text-center text-xs font-semibold text-white drop-shadow">
                        {gif.title}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {tab === "more" && (
          <div className="overflow-y-auto px-4 pb-4" role="tabpanel" aria-label="More">
            {["Play", "Send", "Chat"].map((group) => (
              <div key={group} className="mt-3">
                <p className="text-xs font-extrabold uppercase tracking-wide text-[#8A87A6]">{group}</p>
                <div className="mt-2 grid grid-cols-4 gap-2">
                  {(moreItems ?? []).filter((i) => i.group === group).map((item) => (
                    <button key={item.label} onClick={() => { item.onClick(); onClose(); }}
                      className="flex min-h-[64px] flex-col items-center justify-center gap-1 rounded-2xl border border-[#E9E4F8] bg-[#FBFAFF] px-1 text-center text-xs font-bold text-[#14122B] hover:border-[#C9BFF2]">
                      <span className="text-xl" aria-hidden>{item.icon}</span>{item.label}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {tab === "sounds" && (
            <>
              <p className="mb-3 text-sm text-[#5B5878]">
                Tap one to send it — it plays for both of you. 🔊
              </p>
              <div className="grid grid-cols-2 gap-2">
                {SOUNDS.map((sound) => (
                  <button
                    key={sound.id}
                    type="button"
                    aria-label={`Send sound ${sound.label}: ${sound.desc}`}
                    onClick={() => pickSound(sound)}
                    className="flex min-h-[96px] flex-col items-start justify-center gap-1 rounded-3xl border border-[#E3DEF5] bg-[#F6F5FB] p-3.5 text-left transition-colors hover:border-[#6D4AFF] hover:bg-[#EFEBFF] active:scale-[0.98]"
                  >
                    <span className="text-3xl leading-none" aria-hidden="true">{sound.emoji}</span>
                    <span className="text-sm font-bold text-[#14122B]">{sound.label}</span>
                    <span className="text-xs text-[#5B5878]">{sound.desc}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
