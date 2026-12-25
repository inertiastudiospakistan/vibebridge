"use client";

import { useMemo } from "react";
import {
  gifById,
  soundById,
  stickerById,
  type FunPayload,
  type GamePayload,
  type PollPayload,
  type PromptPayload,
} from "@/lib/funData";
import { playSound } from "./soundboard";

export interface FunMessageData {
  /** Message id, when the caller has one. Poll/RPS callbacks receive this
   *  (falling back to pollId/gameId) so the parent can find the message. */
  id?: string;
  type: string;
  /** FunPayload, or the raw record off the wire (kind may be implied by type). */
  payload?: FunPayload | Record<string, unknown> | null;
  text?: string | null;
  senderActorId: string;
}

export interface FunMessageProps {
  message: FunMessageData;
  myActorId: string;
  onPollVote?: (pollId: string, optionIndex: number) => void;
  onRpsPick?: (gameId: string, pick: string) => void;
  onPromptAnswer?: (prompt: PromptPayload) => void;
  onNewPrompt?: () => void;
  onPlaySound?: (soundId: string) => void;
}

const ANIM_CSS = `
@keyframes vb-bounce { 0%,100% { transform: translateY(0) scale(1); } 30% { transform: translateY(-14%) scale(1.06); } 55% { transform: translateY(2%) scale(.97); } }
@keyframes vb-wiggle { 0%,100% { transform: rotate(-7deg); } 50% { transform: rotate(7deg) scale(1.08); } }
@keyframes vb-pop { 0%,100% { transform: scale(1); } 40% { transform: scale(1.22); } 65% { transform: scale(.94); } }
@keyframes vb-spin { 0% { transform: rotate(0deg) scale(1); } 50% { transform: rotate(180deg) scale(1.12); } 100% { transform: rotate(360deg) scale(1); } }
@keyframes vb-float { 0%,100% { transform: translateY(4%); } 50% { transform: translateY(-8%); } }
@keyframes vb-burst-fall { 0% { transform: translateY(-6vh) rotate(0deg); opacity: 0; } 8% { opacity: 1; } 100% { transform: translateY(105%) rotate(560deg); opacity: .9; } }
@keyframes vb-burst-rise { 0% { transform: translateY(105%) scale(.6); opacity: 0; } 12% { opacity: 1; } 100% { transform: translateY(-8vh) scale(1.15); opacity: .95; } }
@keyframes vb-burst-shake { 0%,100% { transform: translate(0,0) rotate(0deg); } 20% { transform: translate(-6px,3px) rotate(-4deg); } 40% { transform: translate(6px,-3px) rotate(4deg); } 60% { transform: translate(-5px,-2px) rotate(-3deg); } 80% { transform: translate(5px,2px) rotate(3deg); } }
.vb-anim-bounce { animation: vb-bounce 1.1s ease-in-out infinite; }
.vb-anim-wiggle { animation: vb-wiggle .7s ease-in-out infinite; }
.vb-anim-pop { animation: vb-pop 1.2s ease-in-out infinite; }
.vb-anim-spin { animation: vb-spin 2.4s ease-in-out infinite; }
.vb-anim-float { animation: vb-float 2.2s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .vb-anim-bounce, .vb-anim-wiggle, .vb-anim-pop, .vb-anim-spin, .vb-anim-float { animation: none !important; }
  .vb-burst-particle { display: none !important; }
}
`;

function animClass(anim: string | undefined): string {
  return ["bounce", "wiggle", "pop", "spin", "float"].includes(anim ?? "")
    ? `vb-anim-${anim}`
    : "vb-anim-float";
}

const RPS_PICKS = [
  { id: "rock", label: "Rock", emoji: "✊" },
  { id: "paper", label: "Paper", emoji: "✋" },
  { id: "scissors", label: "Scissors", emoji: "✌️" },
] as const;

function rpsEmoji(pick: string | undefined): string {
  return RPS_PICKS.find((p) => p.id === pick)?.emoji ?? "❓";
}

export default function FunMessage({
  message,
  myActorId,
  onPollVote,
  onRpsPick,
  onPromptAnswer,
  onNewPrompt,
  onPlaySound,
}: FunMessageProps) {
  const raw = message.payload;
  const payload: FunPayload | undefined =
    raw && typeof raw === "object"
      ? ((raw as FunPayload).kind
          ? (raw as FunPayload)
          : ({ ...raw, kind: message.type } as FunPayload))
      : undefined;
  const isMine = message.senderActorId === myActorId;
  const kind = payload?.kind ?? message.type;

  if (!payload) {
    return message.text ? <span>{message.text}</span> : null;
  }

  const cardShell = `w-[min(300px,78vw)] rounded-3xl bg-white p-4 text-[#14122B] shadow-[0_2px_10px_rgba(20,18,43,0.06),0_16px_44px_rgba(20,18,43,0.10)] ${
    isMine ? "ring-2 ring-[#6D4AFF]/25" : "ring-1 ring-[#E3DEF5]"
  }`;

  return (
    <div className={kind === "sticker" ? "" : undefined}>
      <style>{ANIM_CSS}</style>

      {payload.kind === "sticker" && (
        <figure
          className="flex w-fit flex-col items-center gap-1 py-1"
          aria-label={`Sticker: ${payload.label ?? stickerById(payload.stickerId)?.label ?? "sticker"}`}
        >
          <span
            className={`${animClass(payload.anim ?? stickerById(payload.stickerId)?.anim)} text-[76px] leading-none drop-shadow-[0_10px_18px_rgba(20,18,43,0.18)]`}
            aria-hidden="true"
          >
            {payload.emoji ?? stickerById(payload.stickerId)?.emoji ?? "✨"}
          </span>
          {(payload.label ?? stickerById(payload.stickerId)?.label) && (
            <figcaption className="rounded-full bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-[#5B5878] shadow-sm">
              {payload.label ?? stickerById(payload.stickerId)?.label}
            </figcaption>
          )}
        </figure>
      )}

      {payload.kind === "gif" && (
        <figure
          className="relative flex h-44 w-[min(300px,78vw)] flex-col items-center justify-center overflow-hidden rounded-3xl shadow-[0_16px_44px_rgba(20,18,43,0.16)]"
          style={{
            background:
              payload.gradient ??
              gifById(payload.gifId)?.gradient ??
              "linear-gradient(135deg,#6D4AFF,#FF6B6B)",
          }}
          aria-label={`GIF: ${payload.title ?? gifById(payload.gifId)?.title ?? ""}`}
        >
          <span className="absolute top-2.5 left-2.5 rounded-md bg-black/35 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-white">
            GIF
          </span>
          <span
            className={`${animClass(payload.anim ?? gifById(payload.gifId)?.anim)} text-7xl leading-none drop-shadow`}
            aria-hidden="true"
          >
            {payload.scene ?? gifById(payload.gifId)?.scene ?? "🎞️"}
          </span>
          <figcaption className="mt-3 px-3 text-center text-sm font-bold text-white drop-shadow">
            {payload.title ?? gifById(payload.gifId)?.title}
          </figcaption>
        </figure>
      )}

      {payload.kind === "sound" && (
        <div className={`${cardShell} !w-auto flex items-center gap-3 !rounded-full !py-2.5 pr-4 pl-2.5`}>
          <button
            type="button"
            aria-label={`Play sound ${payload.label ?? soundById(payload.soundId)?.label ?? ""}`}
            onClick={() => {
              const id = payload.soundId ?? "";
              if (onPlaySound) onPlaySound(id);
              else playSound(id);
            }}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#6D4AFF] text-lg text-white shadow-[0_8px_20px_rgba(109,74,255,0.38)] transition-transform hover:scale-105 active:scale-95"
          >
            ▶
          </button>
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold">
              {payload.emoji ?? soundById(payload.soundId)?.emoji ?? "🔊"}{" "}
              {payload.label ?? soundById(payload.soundId)?.label ?? "Sound"}
            </span>
            <span className="block text-xs text-[#5B5878]">Soundboard</span>
          </span>
        </div>
      )}

      {payload.kind === "prompt" && (
        <div
          className="w-[min(300px,78vw)] rounded-3xl bg-gradient-to-br from-[#6D4AFF] via-[#8B6CFF] to-[#FF6B6B] p-4 text-white shadow-[0_16px_44px_rgba(109,74,255,0.35)]"
          aria-label={`Prompt: ${payload.text ?? ""}`}
        >
          <p className="text-[11px] font-bold tracking-widest uppercase opacity-80">
            💬 {payload.category ?? "Icebreaker"}
          </p>
          <p className="mt-1.5 text-[17px] leading-snug font-bold">{payload.text}</p>
          <div className="mt-3.5 flex gap-2">
            <button
              type="button"
              onClick={() => onPromptAnswer?.(payload)}
              className="min-h-[40px] flex-1 rounded-full bg-white px-3 text-sm font-bold text-[#5A38E0] transition-transform hover:scale-[1.02] active:scale-95"
            >
              Answer
            </button>
            <button
              type="button"
              onClick={() => onNewPrompt?.()}
              aria-label="Get a new prompt"
              className="min-h-[40px] flex-1 rounded-full bg-white/20 px-3 text-sm font-bold text-white ring-1 ring-white/50 transition-transform hover:scale-[1.02] active:scale-95"
            >
              🎲 New prompt
            </button>
          </div>
        </div>
      )}

      {payload.kind === "poll" && (
        <PollCard payload={payload} myActorId={myActorId} shell={cardShell} onVote={onPollVote} fallbackId={message.id} />
      )}

      {payload.kind === "game" && (
        <RpsCard
          payload={payload}
          myActorId={myActorId}
          isMine={isMine}
          shell={cardShell}
          onPick={onRpsPick}
          fallbackId={message.id}
        />
      )}
    </div>
  );
}

function PollCard({
  payload,
  myActorId,
  shell,
  onVote,
  fallbackId,
}: {
  payload: PollPayload;
  myActorId: string;
  shell: string;
  onVote?: (pollId: string, optionIndex: number) => void;
  fallbackId?: string;
}) {
  const options = payload.options ?? [];
  const votes = payload.votes ?? {};
  const counts = options.map((_, i) => votes[i]?.length ?? 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const myVote = options.findIndex((_, i) => (votes[i] ?? []).includes(myActorId));

  return (
    <div className={shell} aria-label={`Poll: ${payload.question ?? ""}`}>
      <p className="text-[11px] font-bold tracking-widest text-[#6D4AFF] uppercase">📊 Poll</p>
      <p className="mt-1 text-[16px] leading-snug font-bold">{payload.question}</p>
      <div className="mt-3 flex flex-col gap-2">
        {options.map((option, i) => {
          const pct = total > 0 ? Math.round((counts[i] / total) * 100) : 0;
          const mine = myVote === i;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={mine}
              aria-label={`Vote for ${option}, ${counts[i]} votes, ${pct} percent${mine ? ", your vote" : ""}`}
              onClick={() => onVote?.(fallbackId ?? payload.pollId ?? "", i)}
              className={`relative min-h-[44px] overflow-hidden rounded-2xl text-left ring-1 transition-transform active:scale-[0.99] ${
                mine ? "ring-2 ring-[#6D4AFF]" : "ring-[#E3DEF5] hover:ring-[#C9BFF2]"
              }`}
            >
              <span
                aria-hidden="true"
                className={`absolute inset-y-0 left-0 transition-[width] duration-500 ${
                  mine ? "bg-[#6D4AFF]/25" : "bg-[#EFEBFF]"
                }`}
                style={{ width: `${pct}%` }}
              />
              <span className="relative flex items-center justify-between gap-2 px-3.5 py-2.5">
                <span className="text-sm font-semibold">
                  {mine ? "✓ " : ""}
                  {option}
                </span>
                <span className="shrink-0 text-xs font-bold text-[#5B5878]">
                  {pct}% · {counts[i]}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2.5 text-xs text-[#8A87A6]">
        {total} {total === 1 ? "vote" : "votes"}
        {myVote >= 0 ? " · tap another option to change yours" : " · tap to vote"}
      </p>
    </div>
  );
}

function RpsCard({
  payload,
  myActorId,
  isMine,
  shell,
  onPick,
  fallbackId,
}: {
  payload: GamePayload;
  myActorId: string;
  isMine: boolean;
  shell: string;
  onPick?: (gameId: string, pick: string) => void;
  fallbackId?: string;
}) {
  const players = payload.players ?? {};
  const state = payload.state ?? "invited";
  const me = players[myActorId];
  const opponents = Object.entries(players).filter(([id]) => id !== myActorId);
  const opponent = opponents[0]?.[1];
  const myPick = me?.pick;
  const done = state === "done";
  const winner = payload.winner ?? null;
  const score = payload.score ?? {};

  const headline = done
    ? winner === null
      ? "🤝 It's a draw!"
      : winner === myActorId
        ? "🏆 You win!"
        : `🏆 ${players[winner]?.alias ?? "Opponent"} wins!`
    : myPick
      ? "⏳ Locked in — waiting for the reveal…"
      : state === "invited" && !isMine
        ? "✊✋✌️ You've been challenged!"
        : "✊✋✌️ Rock, paper, scissors";

  return (
    <div className={shell} aria-label="Rock paper scissors game">
      <p className="text-[11px] font-bold tracking-widest text-[#FF6B6B] uppercase">
        🎮 Mini-game
      </p>
      <p className="mt-1 text-[16px] leading-snug font-bold">{headline}</p>

      {done ? (
        <div className="mt-3 flex items-stretch justify-center gap-2 text-center">
          <div className="flex-1 rounded-2xl bg-[#F6F5FB] px-2 py-3">
            <div className="text-4xl" aria-hidden="true">{rpsEmoji(myPick)}</div>
            <div className="mt-1 truncate text-xs font-bold">{me?.alias ?? "You"}</div>
            <div className="text-[11px] text-[#5B5878] capitalize">{myPick ?? "—"}</div>
          </div>
          <div className="flex items-center text-sm font-black text-[#8A87A6]">VS</div>
          <div className="flex-1 rounded-2xl bg-[#F6F5FB] px-2 py-3">
            <div className="text-4xl" aria-hidden="true">{rpsEmoji(opponent?.pick)}</div>
            <div className="mt-1 truncate text-xs font-bold">{opponent?.alias ?? "Opponent"}</div>
            <div className="text-[11px] text-[#5B5878] capitalize">{opponent?.pick ?? "—"}</div>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-1.5 text-sm text-[#5B5878]">
            {myPick
              ? `You picked ${rpsEmoji(myPick)} ${myPick}. ${opponent?.alias ?? "Your opponent"}'s pick stays hidden until you both lock in.`
              : isMine
                ? "Pick yours — your opponent won't see it until the reveal."
                : `${opponent?.alias ?? "Your opponent"} is waiting. Pick to play!`}
          </p>
          {!myPick && (
            <div className="mt-3 flex gap-2">
              {RPS_PICKS.map((pick) => (
                <button
                  key={pick.id}
                  type="button"
                  aria-label={`Play ${pick.label}`}
                  onClick={() => onPick?.(fallbackId ?? payload.gameId ?? "", pick.id)}
                  className="flex min-h-[64px] flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl bg-[#F6F5FB] ring-1 ring-[#E3DEF5] transition-all hover:bg-[#EFEBFF] hover:ring-[#6D4AFF] active:scale-95"
                >
                  <span className="text-3xl" aria-hidden="true">{pick.emoji}</span>
                  <span className="text-xs font-bold">{pick.label}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {Object.keys(score).length > 0 && (
        <p className="mt-3 text-center text-xs font-semibold text-[#5B5878]">
          Score:{" "}
          {Object.entries(score)
            .map(([id, n]) => `${players[id]?.alias ?? (id === myActorId ? "You" : "Opponent")} ${n}`)
            .join(" · ")}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Full-chat effect overlay                                            */
/* ------------------------------------------------------------------ */

const EFFECT_PARTICLES: Record<string, { glyphs: string[]; mode: "fall" | "rise" | "shake" }> = {
  confetti: { glyphs: ["🎉", "🎊", "✨", "🟣", "🟠", "🟢", "🔴"], mode: "fall" },
  hearts: { glyphs: ["❤️", "💕", "💖", "🩷", "💘"], mode: "rise" },
  fire: { glyphs: ["🔥", "🔥", "✨", "💥"], mode: "rise" },
  stars: { glyphs: ["⭐", "🌟", "✨", "💫"], mode: "fall" },
  sparkles: { glyphs: ["✨", "💫", "⭐"], mode: "rise" },
  party: { glyphs: ["🎉", "🥳", "🎈", "🎊"], mode: "fall" },
  shake: { glyphs: ["💥", "⚡", "😱", "❗"], mode: "shake" },
  snow: { glyphs: ["❄️", "☃️", "🌨️"], mode: "fall" },
  rain: { glyphs: ["🌧️", "💧", "☔"], mode: "fall" },
};

/**
 * Floating particle overlay for message.effect values ("confetti", "hearts",
 * "fire", "shake", …). Parent renders it over the chat area and bumps
 * `burstKey` to retrigger. Pointer-events-none, reduced-motion safe.
 */
export function EffectBurst({
  effect,
  burstKey,
}: {
  effect: string;
  burstKey: number;
}) {
  const particles = useMemo(() => {
    const def = EFFECT_PARTICLES[effect];
    if (!def) return [];
    // Deterministic pseudo-random spread seeded by burstKey, so re-renders
    // don't reshuffle particles mid-flight.
    let seed = (burstKey * 2654435761) % 2147483647 || 1;
    const rand = () => {
      seed = (seed * 48271) % 2147483647;
      return seed / 2147483647;
    };
    return Array.from({ length: def.mode === "shake" ? 14 : 28 }, (_, i) => ({
      id: i,
      glyph: def.glyphs[Math.floor(rand() * def.glyphs.length)],
      left: rand() * 96,
      top: rand() * 80,
      size: 18 + rand() * 26,
      delay: rand() * 0.45,
      duration: 1.6 + rand() * 1.4,
    }));
  }, [effect, burstKey]);

  const def = EFFECT_PARTICLES[effect];
  if (!def || particles.length === 0) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-40 overflow-hidden"
    >
      <style>{ANIM_CSS}</style>
      {particles.map((p) => (
        <span
          key={p.id}
          className="vb-burst-particle absolute leading-none select-none"
          style={{
            left: `${p.left}%`,
            top: def.mode === "shake" ? `${p.top}%` : def.mode === "fall" ? "-8%" : undefined,
            bottom: def.mode === "rise" ? "-8%" : undefined,
            fontSize: p.size,
            animation:
              def.mode === "shake"
                ? `vb-burst-shake .45s ease-in-out ${p.delay}s 3`
                : def.mode === "fall"
                  ? `vb-burst-fall ${p.duration}s ease-in ${p.delay}s forwards`
                  : `vb-burst-rise ${p.duration}s ease-out ${p.delay}s forwards`,
          }}
        >
          {p.glyph}
        </span>
      ))}
    </div>
  );
}
