"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage, FriendSummary, GroupInfo, PublicPartner } from "@/lib/types";
import FunPicker from "./FunPicker";
import FunMessage, { EffectBurst } from "./FunMessage";
import { playSound, unlockAudio } from "./soundboard";
import type { ChatStatus } from "./Sidebar";
import type { CallState } from "./useWebRTC";
import { STRINGS, type Lang } from "./i18n";

export interface ChatActions {
  onReact: (messageId: string, emoji: string) => void;
  onEdit: (messageId: string, text: string) => void;
  onDelete: (messageId: string, scope: "everyone" | "me") => void;
  onStar: (messageId: string) => void;
  onPin: (messageId: string) => void;
  onForward: (messageId: string, friendActorId: string) => void;
}

interface ChatStageProps {
  status: ChatStatus;
  partner: PublicPartner | null;
  matchKind: "stranger" | "friend" | "group" | null;
  myActorId: string;
  messages: ChatMessage[];
  typing: boolean;
  recording: boolean;
  friendState: "none" | "requested" | "friends";
  tier: "FREE" | "PRO";
  lang: Lang;
  dataSaver: boolean;
  chatMuted: boolean;
  friends: FriendSummary[];
  callState: CallState;
  incomingFrom: string;
  muted: boolean;
  cameraOff: boolean;
  callError: string;
  localVideoRef: React.RefObject<HTMLVideoElement | null>;
  remoteVideoRef: React.RefObject<HTMLVideoElement | null>;
  actions: ChatActions;
  onAddFriend: () => void;
  onVideoCall: () => void;
  onAcceptCall: () => void;
  onDeclineCall: () => void;
  onEndCall: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
  onSwitchCamera: () => void;
  onReport: () => void;
  onBlock: () => void;
  onSendText: (text: string, replyToMessageId?: string, effect?: string) => void;
  onTyping: (typing: boolean) => void;
  onRecording: (recording: boolean) => void;
  onPhotoSelected: (file: File) => void;
  onFileSelected: (file: File) => void;
  onVoiceRecorded: (file: File, durationMs: number) => void;
  onShareLocation: () => void;
  onToggleChatMute: () => void;
  onClearChat: () => void;
  onExportChat: () => void;
  uploading: boolean;
  group?: GroupInfo | null;
  burst?: { effect: string; key: number } | null;
  onFunSend?: (kind: string, data: Record<string, unknown>) => void;
  onPollVote?: (messageId: string, optionIndex: number) => void;
  onRpsPick?: (messageId: string, pick: string) => void;
  onPromptNew?: () => void;
  onEffect?: (effect: string) => void;
  onGroupPullRandom?: () => void;
  onGroupToggleOpen?: (open: boolean) => void;
  onGroupVoteKick?: (targetActorId: string) => void;
  onGroupSave?: () => void;
  chatTheme?: string;
  vanishing?: boolean;
  typingPreview?: string;
  onTypingPreview?: (preview: string) => void;
}

const EMOJIS = ["😀","😂","😍","🥰","😎","🤔","😅","🙏","👍","❤️","🔥","🎉","😢","😮","👏","💯","🌙","☕","🇵🇰","✨","🙌","😴","🤝","💬"];
const REACTIONS = ["❤️","😂","😮","😢","🙏","👍"];

function dayLabel(date: Date, t: Record<string,string>): string {
  const now = new Date();
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((start(now) - start(date)) / 86400000);
  if (diff === 0) return t.today;
  if (diff === 1) return t.yesterday;
  return date.toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
}

function Ticks({ status }: { status: ChatMessage["status"] }) {
  if (status === "sending") return <span aria-label="sending">◷</span>;
  if (status === "failed") return <span aria-label="failed" className="text-[#D92D20]">!</span>;
  if (status === "sent") return <span aria-label="sent">✓</span>;
  if (status === "delivered") return <span aria-label="delivered">✓✓</span>;
  return <span aria-label="read" className="font-bold text-[#7CF2CD]">✓✓</span>;
}

export default function ChatStage(props: ChatStageProps) {
  const t = STRINGS[props.lang];
  const [draft, setDraft] = useState("");
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Set<string>>(new Set());
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [showEmoji, setShowEmoji] = useState(false);
  const [pickerTab, setPickerTab] = useState<"emoji" | "stickers" | "gifs" | "sounds" | "more">("emoji");
  const [showFunMenu, setShowFunMenu] = useState(false);
  const [showEffectMenu, setShowEffectMenu] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const [pollDraft, setPollDraft] = useState<{ q: string; a: string; b: string; c: string; d: string } | null>(null);
  const playedSounds = useRef<Set<string>>(new Set());
  const [inkRevealed, setInkRevealed] = useState<Set<string>>(new Set());
  const [previewOn, setPreviewOn] = useState(false);
  const [showDoodle, setShowDoodle] = useState(false);
  const [voiceSpeed, setVoiceSpeed] = useState(1);
  const doodleRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const [showAttach, setShowAttach] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [search, setSearch] = useState("");
  const [showThreadMenu, setShowThreadMenu] = useState(false);
  const [forwardFor, setForwardFor] = useState<string | null>(null);
  const [nearBottom, setNearBottom] = useState(true);
  const [unseen, setUnseen] = useState(0);
  const [recordingSecs, setRecordingSecs] = useState(0);
  const photoRef = useRef<HTMLInputElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const typingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordStartRef = useRef(0);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const prevCountRef = useRef(0);

  const visibleMessages = useMemo(() => {
    if (!search.trim()) return props.messages;
    const q = search.toLowerCase();
    return props.messages.filter((m) => (m.text ?? "").toLowerCase().includes(q));
  }, [props.messages, search]);

  const pinned = props.messages.filter((m) => m.pinned && !m.deletedAt).slice(-3);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const grew = props.messages.length > prevCountRef.current;
    prevCountRef.current = props.messages.length;
    if (nearBottom || !grew) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
      setUnseen(0);
    } else {
      setUnseen((n) => n + 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.messages.length, props.typing, props.recording]);

  useEffect(() => {
    const last = props.messages[props.messages.length - 1];
    if (last?.type === "sound" && last.senderActorId !== props.myActorId && !playedSounds.current.has(last.id)) {
      playedSounds.current.add(last.id);
      const sid = (last.payload as { soundId?: string } | null)?.soundId;
      if (sid) playSound(sid);
    }
  }, [props.messages, props.myActorId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setLightbox(null); setMenuFor(null); setShowEmoji(false); setShowAttach(false); setShowThreadMenu(false); setForwardFor(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const send = (effect?: string) => {
    const text = draft.trim();
    if (!text) return;
    if (editing) props.actions.onEdit(editing.id, text);
    else props.onSendText(text, replyTo?.id, effect);
    setShowEffectMenu(false);
    setDraft(""); setReplyTo(null); setEditing(null); setShowEmoji(false);
    props.onTyping(false);
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const durationMs = Date.now() - recordStartRef.current;
        const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
        const ext = (recorder.mimeType || "audio/webm").includes("mp4") ? "m4a" : "webm";
        props.onVoiceRecorded(new File([blob], `voice-${Date.now()}.${ext}`, { type: blob.type }), durationMs);
        props.onRecording(false);
        setRecordingSecs(0);
        if (recordTimerRef.current) clearInterval(recordTimerRef.current);
      };
      recorderRef.current = recorder;
      recordStartRef.current = Date.now();
      recorder.start();
      props.onRecording(true);
      recordTimerRef.current = setInterval(() => setRecordingSecs(Math.floor((Date.now() - recordStartRef.current) / 1000)), 500);
    } catch {
      props.onRecording(false);
    }
  };

  const stopRecording = () => recorderRef.current?.stop();
  const saveMoment = () => {
    const canvas = document.createElement("canvas"); canvas.width = 720; canvas.height = 1080;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    ctx.fillStyle = "#F6F5FB"; ctx.fillRect(0,0,720,1080);
    ctx.fillStyle = "#6D4AFF"; ctx.fillRect(0,0,720,120);
    ctx.fillStyle = "#fff"; ctx.font = "bold 40px sans-serif"; ctx.fillText("VibeBridge moment", 36, 72);
    let y = 180; ctx.font = "26px sans-serif";
    for (const m of props.messages.slice(-10)) {
      const label = m.senderActorId === props.myActorId ? "Me" : (m.senderAlias ?? props.partner?.alias ?? "Stranger");
      const body = (m.text ?? m.type).slice(0, 60);
      ctx.fillStyle = m.senderActorId === props.myActorId ? "#6D4AFF" : "#fff";
      ctx.beginPath(); ctx.roundRect(m.senderActorId === props.myActorId ? 220 : 36, y, 464, 64, 20); ctx.fill();
      ctx.fillStyle = m.senderActorId === props.myActorId ? "#fff" : "#14122B";
      ctx.fillText(`${label}: ${body}`, (m.senderActorId === props.myActorId ? 244 : 60), y + 40, 420);
      y += 84; if (y > 980) break;
    }
    const a = document.createElement("a"); a.href = canvas.toDataURL("image/png"); a.download = "vibebridge-moment.png"; a.click();
  };
  const isRecording = recordingSecs > 0 || (recorderRef.current?.state === "recording");
  const inCall = props.callState === "active" || props.callState === "calling";
  let lastDay = "";

  return (
    <main className="vb-chat-bg relative flex min-w-0 flex-1 flex-col" style={{ background:
      props.chatTheme === "sunset" ? "linear-gradient(180deg,#FFF1E6,#FFE4EC)" :
      props.chatTheme === "ocean" ? "linear-gradient(180deg,#E6F4FF,#E0FFF7)" :
      props.chatTheme === "mint" ? "linear-gradient(180deg,#E9FBF2,#F6F5FB)" :
      props.chatTheme === "grape" ? "linear-gradient(180deg,#F1E9FF,#FFE9F6)" :
      props.chatTheme === "midnight" ? "linear-gradient(180deg,#17142E,#241E4A)" : undefined }}>
      <div className="flex min-h-16 shrink-0 items-center gap-2 border-b border-[#E9E4F8] bg-white/90 px-3 py-2 backdrop-blur sm:px-4">
        <div className="min-w-0 flex-1">
          {props.group ? (
            <button onClick={() => setShowMembers((v) => !v)} className="flex min-w-0 items-center gap-3 text-start" aria-label="Group members">
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#0FBF8F,#6D4AFF)] text-lg text-white">👥</span>
              <span className="min-w-0">
                <span className="block truncate font-bold text-[#14122B]">{props.group.name} <span className="text-xs font-semibold text-[#8A87A6]">{props.group.members.length}/6</span></span>
                <span className="block truncate text-xs font-medium text-[#5B5878]">{props.group.topic} · {props.group.open ? "🚪 open to randoms" : "🔒 door closed"}</span>
              </span>
            </button>
          ) : props.partner ? (
            <div className="flex min-w-0 items-center gap-3">
              <span className="relative shrink-0">
                <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(135deg,#FF6B6B,#FFB84D)] font-extrabold text-white">
                  {props.partner.alias.slice(0, 1).toUpperCase()}
                </span>
                <span aria-hidden className={`absolute -bottom-0.5 -end-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-white ${props.partner.online ? "bg-[#0FBF8F]" : "bg-[#C9C4DE]"}`} />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2">
                  <span className="truncate font-bold text-[#14122B]">{props.partner.alias}</span>
                  {props.partner.tier === "PRO" && <span className="rounded-full bg-[#FFB84D] px-1.5 py-0.5 text-[10px] font-bold text-[#2A1A02]">PRO</span>}
                  {props.partner.isBot && <span className="shrink-0 rounded-full bg-[#EFEBFF] px-2 py-0.5 text-[10px] font-bold text-[#5A38E0] ring-1 ring-[#D9CFFF]">✦ AI companion</span>}
                  <span className="sr-only">{props.partner.online ? t.online : t.offline}</span>
                </span>
                <span className="block truncate text-xs font-medium text-[#5B5878]" aria-live="polite">
                  {props.recording ? t.recording : props.typing ? t.typing :
                    `${[props.partner.city, props.partner.country].filter(Boolean).join(", ") || t.somewhere} · ${props.partner.online ? t.online : t.offline}${props.partner.mood ? ` · ${props.partner.mood}` : ""}${props.partner.karma ? ` · karma ${props.partner.karma}` : ""}${props.vanishing ? " · vanishing on" : ""}`}
                </span>
              </span>
            </div>
          ) : (
            <p className="text-sm text-[#5B5878]">{props.status === "waiting" ? t.finding : t.startChat}</p>
          )}
        </div>
        {props.group && (
          <>
            <button onClick={props.onGroupPullRandom} className="min-h-11 whitespace-nowrap rounded-full bg-[#6D4AFF] px-4 text-sm font-bold text-white shadow-[0_8px_20px_rgba(109,74,255,0.35)]">🎲<span className="hidden sm:inline"> Pull random</span></button>
            <div className="relative">
              <button onClick={() => setShowThreadMenu((s) => !s)} aria-label="Group options" aria-haspopup="menu"
                className="min-h-11 min-w-11 rounded-full px-2 text-lg text-[#5B5878] hover:bg-[#F1EFFA]">⋮</button>
              {showThreadMenu && (
                <div role="menu" className="absolute end-0 top-12 z-30 w-56 rounded-xl border border-[#E3DEF5] bg-white p-1 shadow-2xl">
                  <button role="menuitem" onClick={() => { props.onGroupToggleOpen?.(!props.group!.open); setShowThreadMenu(false); }} className="w-full rounded-lg px-3 py-2.5 text-start text-sm text-[#14122B] hover:bg-[#EFEBFF]">{props.group.open ? "🔒 Close door" : "🚪 Open door"}</button>
                  <button role="menuitem" onClick={() => { props.onGroupSave?.(); setShowThreadMenu(false); }} className="w-full rounded-lg px-3 py-2.5 text-start text-sm text-[#14122B] hover:bg-[#EFEBFF]">💾 Save squad</button>
                  <button role="menuitem" onClick={() => { setShowMembers(true); setShowThreadMenu(false); }} className="w-full rounded-lg px-3 py-2.5 text-start text-sm text-[#14122B] hover:bg-[#EFEBFF]">👥 Members</button>
                </div>
              )}
            </div>
          </>
        )}
        {props.partner && !props.group && (
          <>
            <button onClick={() => setShowSearch((s) => !s)} aria-label={t.searchChat}
              className="hidden min-h-11 min-w-11 rounded-full px-2 text-lg text-[#5B5878] hover:bg-[#F1EFFA] hover:text-[#14122B] sm:block">⌕</button>
            <button onClick={props.onAddFriend} disabled={props.friendState !== "none"}
              className="hidden min-h-11 whitespace-nowrap rounded-full bg-[#E4F7F0] px-4 text-sm font-bold text-[#067A5B] hover:bg-[#CFF2E4] disabled:opacity-70 sm:block">
              {props.friendState === "friends" ? t.friendsDone : props.friendState === "requested" ? t.requestSent : t.addFriend}
            </button>
            <button onClick={inCall ? props.onEndCall : props.onVideoCall}
              className={`min-h-11 whitespace-nowrap rounded-full px-4 text-sm font-bold text-white ${inCall ? "bg-[#E5484D]" : "bg-[#6D4AFF] shadow-[0_8px_20px_rgba(109,74,255,0.35)] hover:bg-[#5A38E0]"}`}>
              {inCall ? t.endCall : props.lang === "ur" ? t.videoCall : <>{t.videoCall.replace(/ Call$/, "")}<span className="hidden sm:inline"> Call</span></>}
            </button>
            <div className="relative">
              <button onClick={() => setShowThreadMenu((s) => !s)} aria-label="Chat options" aria-haspopup="menu"
                className="min-h-11 min-w-11 rounded-full px-2 text-lg text-[#5B5878] hover:bg-[#F1EFFA] hover:text-[#14122B]">⋮</button>
              {showThreadMenu && (
                <div role="menu" className="absolute end-0 top-12 z-30 w-52 rounded-xl border border-[#E3DEF5] bg-[#FFFFFF] p-1 shadow-2xl">
                  {[
                    [t.addFriend, props.onAddFriend], [props.chatMuted ? t.unmute : t.mute, props.onToggleChatMute],
                    [t.exportChat, props.onExportChat], [t.clearChat, props.onClearChat],
                    [t.report, props.onReport], [t.block, props.onBlock]
                  ].map(([label, fn]) => (
                    <button key={label as string} role="menuitem"
                      onClick={() => { (fn as () => void)(); setShowThreadMenu(false); }}
                      className={`w-full text-start px-3 py-2.5 rounded-lg text-sm hover:bg-[#EFEBFF] ${label === t.block || label === t.report ? "text-[#D92D20]" : "text-[#14122B]"}`}>
                      {label as string}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {props.group && showMembers && (
        <div className="shrink-0 border-b border-[#E3DEF5] bg-white px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-[#8A87A6]">In this room</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {props.group.members.map((m) => (
              <li key={m.actorId} className="flex items-center gap-2 rounded-full border border-[#E9E4F8] bg-[#FBFAFF] py-1 pe-2 ps-1">
                <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-[linear-gradient(135deg,#FF6B6B,#FFB84D)] text-xs font-extrabold text-white">{m.alias.slice(0,1).toUpperCase()}</span>
                <span className="text-sm font-bold text-[#14122B]">{m.alias}</span>
                {m.isBot && <span className="rounded-full bg-[#EFEBFF] px-1.5 py-0.5 text-[10px] font-bold text-[#5A38E0]">✦ AI</span>}
                {props.group!.hostActorId === m.actorId && <span className="text-[10px] font-bold text-[#067A5B]">HOST</span>}
                {m.actorId !== props.myActorId && (
                  <>
                    <button onClick={() => props.onGroupVoteKick?.(m.actorId)} aria-label={`Vote kick ${m.alias}`} className="min-h-8 rounded-full px-2 text-xs font-bold text-[#D92D20] hover:bg-[#FFF1F1]">Kick vote</button>
                    <button onClick={props.onBlock} aria-label={`Block ${m.alias}`} className="min-h-8 rounded-full px-2 text-xs font-semibold text-[#5B5878] hover:bg-[#F1EFFA]">Block</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {showSearch && (
        <div className="shrink-0 px-3 py-2 bg-[#FFFFFF] border-b border-[#E3DEF5]">
          <label className="sr-only" htmlFor="chat-search">{t.searchChat}</label>
          <input id="chat-search" autoFocus value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchChat}
            className="w-full bg-[#FFFFFF] border border-[#E3DEF5] rounded-lg px-3 py-2.5 text-base sm:text-sm text-[#14122B] placeholder:text-[#8A87A6]" />
          {search && <p className="mt-1 text-xs text-[#5B5878]" aria-live="polite">{visibleMessages.length} result{visibleMessages.length === 1 ? "" : "s"}</p>}
        </div>
      )}

      {pinned.length > 0 && (
        <div className="shrink-0 px-3 py-2 bg-[#FFFFFF] border-b border-[#E3DEF5] space-y-1">
          {pinned.map((m) => (
            <p key={m.id} className="text-xs text-[#5B5878] truncate">📌 {m.text ?? m.attachment?.fileName ?? "…"}</p>
          ))}
        </div>
      )}

      {props.callState === "incoming" && (
        <div role="alertdialog" aria-label="Incoming call" className="shrink-0 flex items-center gap-3 px-4 py-3 bg-[#FFFFFF] border-b border-[#E3DEF5]">
          <p className="flex-1 text-sm text-[#14122B]"><strong>{props.incomingFrom}</strong> is calling you…</p>
          <button onClick={props.onAcceptCall} className="min-h-11 px-4 rounded-lg bg-[#0FBF8F] text-[#03251B] font-semibold">Accept</button>
          <button onClick={props.onDeclineCall} className="min-h-11 px-4 rounded-lg bg-[#E5484D] text-white font-semibold">Decline</button>
        </div>
      )}

      {inCall && (
        <section className="shrink-0 bg-[#FFFFFF] border-b border-[#E3DEF5] p-3" aria-label="Video call">
          <div className="relative max-w-3xl mx-auto aspect-video rounded-xl overflow-hidden bg-black">
            <video ref={props.remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <video ref={props.localVideoRef} autoPlay playsInline muted
              className="absolute bottom-3 end-3 w-32 sm:w-44 aspect-video object-cover rounded-lg border border-[#E3DEF5] -scale-x-100" />
            {props.callState === "calling" && (
              <p className="absolute top-3 start-3 text-sm bg-black/60 text-white px-3 py-1 rounded-full">Calling…</p>
            )}
            {props.dataSaver && <p className="absolute top-3 end-3 text-xs bg-black/60 text-[#FFB84D] px-2 py-1 rounded-full">Data saver: audio-first recommended</p>}
          </div>
          <div className="flex flex-wrap justify-center gap-2 mt-3">
            <button onClick={props.onToggleMute} className="min-h-11 px-3 rounded-lg bg-[#FFFFFF] border border-[#E3DEF5] text-sm text-[#14122B]">{props.muted ? "Unmute Mic" : "Mute Mic"}</button>
            <button onClick={props.onToggleCamera} className="min-h-11 px-3 rounded-lg bg-[#FFFFFF] border border-[#E3DEF5] text-sm text-[#14122B]">{props.cameraOff ? "Camera On" : "Camera Off"}</button>
            <button onClick={props.onSwitchCamera} className="min-h-11 px-3 rounded-lg bg-[#FFFFFF] border border-[#E3DEF5] text-sm text-[#14122B]">Switch Camera</button>
            <button onClick={props.onEndCall} className="min-h-11 px-3 rounded-lg bg-[#E5484D] text-white text-sm font-semibold">{t.endCall}</button>
          </div>
        </section>
      )}

      {props.callError && (
        <p role="alert" className="shrink-0 px-4 py-2 text-center text-sm text-[#8A5A00] bg-[#FFF6E8] border-b border-[#E3DEF5]">{props.callError}</p>
      )}

      <div className="relative flex-1 min-h-0 flex flex-col">
        <div ref={scrollRef} role="log" aria-label="Messages" aria-live="polite"
          onScroll={(e) => {
            const el = e.currentTarget;
            const near = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
            setNearBottom(near);
            if (near) setUnseen(0);
          }}
          className="flex flex-1 flex-col overflow-y-auto px-3 py-4 sm:px-4">
          {props.messages.length === 0 && (
            <div className="h-full flex items-center justify-center text-center px-6">
              <div>
                <p className="text-xl font-extrabold tracking-tight text-[#14122B]">{props.partner ? `Say hi to ${props.partner.alias}` : "Meet someone new, keep the good ones."}</p>
                <p className="mt-2 text-sm text-[#5B5878] max-w-md">
                  {props.status === "waiting" ? t.finding : "Instant chat with no sign-up. Skip anytime, add friends, share photos and voice notes, jump on a 1:1 video call."}
                </p>
              </div>
            </div>
          )}
          {props.messages.length > 0 && <div aria-hidden className="mt-auto" />}
          {visibleMessages.map((message) => {
            const mine = message.senderActorId === props.myActorId;
            const date = new Date(message.createdAt);
            const day = dayLabel(date, t);
            const showDay = day !== lastDay;
            lastDay = day;
            const imageUrl = message.attachment?.kind === "image" ? message.attachment.url : message.imageUrl;
            const blurred = Boolean(imageUrl) && ((!mine && props.matchKind !== "friend") || props.dataSaver) && !revealed.has(message.id);
            return (
              <div key={message.id} className="mt-2 first:mt-0">
                {showDay && (
                  <div className="flex justify-center my-3">
                    <span className="text-[11px] px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E3DEF5] text-[#5B5878]">{day}</span>
                  </div>
                )}
                {["sticker","gif","poll","game","sound","prompt"].includes(message.type) && message.payload ? (
                  <div className={`flex ${mine ? "justify-end" : "justify-start"}`} onDoubleClick={() => { props.actions.onReact(message.id, "❤️"); props.onEffect?.("hearts"); }}>
                    <div className="max-w-[88%] sm:max-w-[70%]">
                      {!mine && (props.group || message.senderAlias) && message.type !== "prompt" && (
                        <p className="mb-0.5 ps-1 text-[11px] font-bold text-[#5A38E0]">{message.senderAlias ?? props.partner?.alias}</p>
                      )}
                      <FunMessage message={message} myActorId={props.myActorId}
                        onPollVote={props.onPollVote} onRpsPick={props.onRpsPick}
                        onPromptAnswer={(payload) => { setDraft(`Re: "${(payload as { text?: string })?.text ?? "that prompt"}" — `); document.getElementById("composer")?.focus(); }}
                        onNewPrompt={props.onPromptNew}
                        onPlaySound={(sid) => { unlockAudio(); playSound(sid); }} />
                      {(message.reactions?.length ?? 0) > 0 && (
                        <div className="mt-1 flex gap-1">{message.reactions!.map((r) => (
                          <span key={r.emoji} className="rounded-full border border-[#E3DEF5] bg-[#EFEBFF] px-1.5 py-0.5 text-xs">{r.emoji}{r.count > 1 ? ` ${r.count}` : ""}</span>
                        ))}</div>
                      )}
                    </div>
                  </div>
                ) : message.type === "system" ? (
                  <div className="flex justify-center my-1">
                    <span className="max-w-[90%] text-center text-[11px] font-medium px-3 py-1.5 rounded-full bg-[#EFEBFF] text-[#5A38E0] ring-1 ring-[#D9CFFF]">{message.text}</span>
                  </div>
                ) : (
                <div className={`group flex ${mine ? "justify-end" : "justify-start"} items-end gap-1`}
                  onDoubleClick={() => { props.actions.onReact(message.id, "❤️"); props.onEffect?.("hearts"); }}>
                  <div className="relative max-w-[82%] sm:max-w-[65%]">
                    <div className={`rounded-[20px] px-3.5 py-2.5 shadow-sm ${mine
                      ? "text-white rounded-ee-md bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)]"
                      : "border border-[#EDEAF9] bg-white text-[#14122B] rounded-es-md"}`}>
                      {!mine && props.group && message.senderAlias && <p className="mb-0.5 text-[11px] font-extrabold text-[#5A38E0]">{message.senderAlias}</p>}
                      {message.forwarded && <p className="text-[10px] italic opacity-80">↪ Forwarded</p>}
                      {message.replyTo && !message.deletedAt && (
                        <div className={`mb-1.5 rounded-lg px-2 py-1.5 text-xs border-s-4 ${mine ? "bg-white/15 border-[#7CF2CD]" : "bg-[#F6F5FB] border-[#6D4AFF]"}`}>
                          <span className="block truncate opacity-90">{message.replyTo.deleted ? t.deletedMsg : message.replyTo.snippet}</span>
                        </div>
                      )}
                      {message.deletedAt ? (
                        <p className="text-sm italic opacity-75">🚫 {t.deletedMsg}</p>
                      ) : (
                        <>
                          {imageUrl && (
                            <button onClick={() => blurred ? setRevealed((p) => new Set(p).add(message.id)) : setLightbox(imageUrl)}
                              className="block relative" aria-label={blurred ? t.tapToView : "Open photo"}>
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={imageUrl} alt="Shared photo" loading="lazy"
                                className={`rounded-xl max-h-72 w-auto object-cover ${blurred ? "blur-xl" : ""}`} />
                              {blurred && <span className="absolute inset-0 flex items-center justify-center text-sm font-medium text-white">{t.tapToView}</span>}
                            </button>
                          )}
                          {message.attachment?.kind === "voice" && (
                            <div className="flex items-center gap-2 min-w-52">
                              <span aria-hidden>🎙</span>
                              <span aria-hidden className="flex items-end gap-[2px]">{[8,14,20,12,18,9,15,21,11,16].map((h,i)=>(<span key={i} className="w-[3px] rounded-full bg-current opacity-60" style={{height:h}} />))}</span>
                              <audio controls preload="metadata" src={message.attachment.url} className="h-9 max-w-44"
                                ref={(el) => { if (el) el.playbackRate = voiceSpeed; }} aria-label={t.voice} />
                              <button onClick={() => setVoiceSpeed((v) => v === 1 ? 1.5 : v === 1.5 ? 2 : 1)}
                                aria-label="Voice speed" className="min-h-9 rounded-full bg-black/10 px-2 text-xs font-extrabold">{voiceSpeed}x</button>
                              {message.attachment.durationMs ? <span className="text-xs tabular-nums">{Math.round(message.attachment.durationMs / 1000)}s</span> : null}
                            </div>
                          )}
                          {message.attachment?.kind === "file" && (
                            <a href={message.attachment.url} download={message.attachment.fileName}
                              className="flex items-center gap-2 text-sm underline underline-offset-2">
                              📄 {message.attachment.fileName ?? "Document"}
                              <span className="text-xs opacity-75">{Math.max(1, Math.round(message.attachment.sizeBytes / 1024))} KB</span>
                            </a>
                          )}
                          {message.location && (
                            <a href={`https://www.openstreetmap.org/?mlat=${message.location.lat}&mlon=${message.location.lng}#map=15/${message.location.lat}/${message.location.lng}`}
                              target="_blank" rel="noreferrer" className="block text-sm underline underline-offset-2">
                              📍 {message.location.label ?? `${message.location.lat.toFixed(4)}, ${message.location.lng.toFixed(4)}`}
                            </a>
                          )}
                          {message.text && (message.effect === "ink" && !mine && !inkRevealed.has(message.id) ? (
                            <button onClick={() => setInkRevealed((prev) => new Set(prev).add(message.id))}
                              className="rounded-lg bg-[#14122B] px-3 py-2 text-sm font-bold text-white" aria-label="Reveal invisible ink message">
                              Invisible ink — tap to reveal
                            </button>
                          ) : <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{message.text}</p>)}
                        </>
                      )}
                      <p className={`mt-1 text-[10px] tabular-nums flex items-center gap-1 ${mine ? "text-[#E6EAFF] justify-end" : "text-[#8A87A6]"}`}>
                        {message.starredByMe && <span aria-label="starred">★</span>}
                        {message.pinned && <span aria-label="pinned">📌</span>}
                        {message.editedAt && !message.deletedAt && <span>{t.edited}</span>}
                        <time>{date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time>
                        {mine && <Ticks status={message.status} />}
                      </p>
                    </div>
                    {(message.reactions?.length ?? 0) > 0 && (
                      <div className={`absolute -bottom-3 ${mine ? "end-2" : "start-2"} flex gap-1`}>
                        {message.reactions!.map((r) => (
                          <button key={r.emoji} onClick={() => props.actions.onReact(message.id, r.emoji)}
                            aria-label={`Reaction ${r.emoji} ${r.count}`}
                            className="text-xs px-1.5 py-0.5 rounded-full bg-[#EFEBFF] border border-[#E3DEF5] text-[#14122B]">
                            {r.emoji}{r.count > 1 ? ` ${r.count}` : ""}
                          </button>
                        ))}
                      </div>
                    )}
                    {menuFor === message.id && !message.deletedAt && (
                      <div role="menu" aria-label="Message actions"
                        className={`absolute z-30 bottom-full mb-1 ${mine ? "end-0" : "start-0"} w-56 rounded-xl border border-[#E3DEF5] bg-[#FFFFFF] p-1 shadow-2xl`}>
                        <div className="flex justify-between px-1 py-1">
                          {REACTIONS.map((emoji) => (
                            <button key={emoji} aria-label={`${t.react} ${emoji}`}
                              onClick={() => { props.actions.onReact(message.id, emoji); setMenuFor(null); }}
                              className="min-w-9 min-h-9 text-lg rounded-lg hover:bg-[#EFEBFF]">{emoji}</button>
                          ))}
                        </div>
                        {[
                          [t.reply, () => setReplyTo(message)],
                          ...(mine && message.text ? [[t.edit, () => { setEditing(message); setDraft(message.text ?? ""); }] as [string, () => void]] : []),
                          [t.star, () => props.actions.onStar(message.id)],
                          [t.pin, () => props.actions.onPin(message.id)],
                          [t.copy, () => { void navigator.clipboard?.writeText(message.text ?? ""); }],
                          [t.forward, () => setForwardFor(message.id)],
                          [`${t.delete} (everyone)`, () => props.actions.onDelete(message.id, "everyone")],
                          [`${t.delete} (me)`, () => props.actions.onDelete(message.id, "me")]
                        ].map(([label, fn]) => (
                          <button key={label as string} role="menuitem"
                            onClick={() => { (fn as () => void)(); setMenuFor(null); }}
                            className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#14122B] hover:bg-[#EFEBFF]">{label as string}</button>
                        ))}
                        {forwardFor === message.id && (
                          <div className="border-t border-[#E3DEF5] mt-1 pt-1">
                            {props.friends.length === 0
                              ? <p className="px-3 py-2 text-xs text-[#5B5878]">Add a friend first to forward.</p>
                              : props.friends.map((f) => (
                                <button key={f.actorId} onClick={() => { props.actions.onForward(message.id, f.actorId); setForwardFor(null); setMenuFor(null); }}
                                  className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#0FBF8F] hover:bg-[#EFEBFF]">→ {f.alias}</button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {!message.deletedAt && (
                    <button onClick={() => setMenuFor(menuFor === message.id ? null : message.id)}
                      aria-label="Message actions" aria-haspopup="menu"
                      className="min-w-9 min-h-9 rounded-full text-[#8A87A6] hover:text-[#14122B] hover:bg-white opacity-70 focus:opacity-100">⌄</button>
                  )}
                </div>
                )}
              </div>
            );
          })}
          {(props.typing || props.recording) && (
            <p className="text-xs text-[#5B5878]" aria-live="polite">
              {props.partner?.alias} {props.recording ? t.recording : t.typing}
              {previewOn && props.typingPreview ? <span className="ms-2 rounded-full bg-white px-2 py-0.5 ring-1 ring-[#E9E4F8]">{props.typingPreview}</span> : null}
            </p>
          )}
        </div>
        {!nearBottom && unseen > 0 && (
          <button onClick={() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); setUnseen(0); }}
            className="absolute bottom-3 start-1/2 -translate-x-1/2 px-3 py-2 rounded-full bg-[#6D4AFF] text-white text-xs font-semibold shadow-xl">
            ↓ {unseen} {t.newMessages}
          </button>
        )}
      </div>

      {(replyTo || editing) && (
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#FFFFFF] border-t border-[#E3DEF5]">
          <p className="flex-1 min-w-0 truncate text-xs text-[#5B5878] border-s-4 border-[#0FBF8F] ps-2">
            {editing ? `${t.edit}: ${editing.text}` : `${t.reply}: ${replyTo?.text ?? replyTo?.attachment?.fileName ?? "…"}`}
          </p>
          <button aria-label="Cancel" onClick={() => { setReplyTo(null); setEditing(null); setDraft(""); }}
            className="min-w-9 min-h-9 text-[#5B5878]">✕</button>
        </div>
      )}

      {showEmoji && (
        <FunPicker open initialTab={pickerTab} onClose={() => setShowEmoji(false)}
          onEmoji={(emoji) => setDraft((d) => d + emoji)}
          onSticker={(st) => { props.onFunSend?.("sticker", { stickerId: st.id, pack: st.pack, emoji: st.emoji, label: st.label, anim: st.anim, bg: st.bg }); setShowEmoji(false); }}
          onGif={(gif) => { props.onFunSend?.("gif", { gifId: gif.id, title: gif.title, scene: gif.scene, gradient: gif.gradient, anim: gif.anim }); setShowEmoji(false); }}
          onSound={(sound) => { unlockAudio(); playSound(sound.id); props.onFunSend?.("sound", { soundId: sound.id, label: sound.label, emoji: sound.emoji }); }}
          moreItems={[
            { group: "Play", icon: "💬", label: "Prompt", onClick: () => props.onPromptNew?.() },
            { group: "Play", icon: "📊", label: "Poll", onClick: () => setPollDraft({ q: "", a: "", b: "", c: "", d: "" }) },
            { group: "Play", icon: "⚖️", label: "This or that", onClick: () => props.onFunSend?.("thisorthat", {}) },
            { group: "Play", icon: "✊", label: "RPS game", onClick: () => props.onFunSend?.("rps", {}) },
            { group: "Send", icon: "🖼", label: t.photo, onClick: () => photoRef.current?.click() },
            { group: "Send", icon: "🎙", label: t.voice, onClick: () => { void startRecording(); } },
            { group: "Send", icon: "📄", label: t.document, onClick: () => fileRef.current?.click() },
            { group: "Send", icon: "📍", label: t.location, onClick: () => props.onShareLocation() },
            { group: "Send", icon: "✏️", label: "Doodle", onClick: () => setShowDoodle(true) },
            { group: "Send", icon: "🎉", label: "Confetti", onClick: () => props.onEffect?.("confetti") },
            { group: "Chat", icon: "🎨", label: "Theme", onClick: () => props.onFunSend?.("theme", { theme: ["classic","sunset","ocean","mint","grape","midnight"][(["classic","sunset","ocean","mint","grape","midnight"].indexOf(props.chatTheme ?? "classic") + 1) % 6] }) },
            { group: "Chat", icon: "👻", label: props.vanishing ? "Vanishing off" : "Vanishing", onClick: () => props.onFunSend?.("vanishing", { on: !props.vanishing }) },
            { group: "Chat", icon: "🖋️", label: "Invisible ink", onClick: () => { if (draft.trim()) send("ink"); else document.getElementById("composer")?.focus(); } },
            { group: "Chat", icon: "👀", label: previewOn ? "Preview off" : "Typing preview", onClick: () => setPreviewOn((v) => !v) },
            { group: "Chat", icon: "📸", label: "Save moment", onClick: () => saveMoment() },
          ]} />
      )}

      {pollDraft && (
        <div className="shrink-0 border-t border-[#E3DEF5] bg-white px-3 py-3">
          <div className="mx-auto max-w-lg space-y-2 rounded-2xl border border-[#E9E4F8] bg-[#FBFAFF] p-3">
            <input autoFocus value={pollDraft.q} onChange={(e) => setPollDraft({ ...pollDraft, q: e.target.value })}
              placeholder="Poll question…" aria-label="Poll question"
              className="min-h-11 w-full rounded-xl border border-[#E3DEF5] bg-white px-3 text-base text-[#14122B] sm:text-sm" />
            <div className="grid grid-cols-2 gap-2">
              {(["a","b","c","d"] as const).map((k, i) => (
                <input key={k} value={pollDraft[k]} onChange={(e) => setPollDraft({ ...pollDraft, [k]: e.target.value })}
                  placeholder={`Option ${i + 1}${i > 1 ? " (optional)" : ""}`} aria-label={`Option ${i + 1}`}
                  className="min-h-11 rounded-xl border border-[#E3DEF5] bg-white px-3 text-base text-[#14122B] sm:text-sm" />
              ))}
            </div>
            <div className="flex gap-2">
              <button onClick={() => setPollDraft(null)} className="min-h-11 rounded-full border border-[#E3DEF5] px-4 font-bold">Cancel</button>
              <button disabled={!pollDraft.q.trim() || !pollDraft.a.trim() || !pollDraft.b.trim()}
                onClick={() => { props.onFunSend?.("poll", { question: pollDraft.q, options: [pollDraft.a, pollDraft.b, pollDraft.c, pollDraft.d].map((x) => x.trim()).filter(Boolean) }); setPollDraft(null); }}
                className="min-h-11 flex-1 rounded-full bg-[#6D4AFF] font-bold text-white disabled:opacity-50">Send poll</button>
            </div>
          </div>
        </div>
      )}

      {showDoodle && (
        <div className="shrink-0 border-t border-[#E3DEF5] bg-white px-3 py-3">
          <canvas ref={doodleRef} width={640} height={360} aria-label="Doodle canvas"
            className="mx-auto block h-44 w-full max-w-md touch-none rounded-2xl border border-[#E9E4F8] bg-white"
            onPointerDown={(e) => { drawingRef.current = true; const c = doodleRef.current; const ctx = c?.getContext("2d"); if (!c || !ctx) return; const r = c.getBoundingClientRect(); ctx.strokeStyle = "#6D4AFF"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo((e.clientX-r.left)*640/r.width, (e.clientY-r.top)*360/r.height); }}
            onPointerMove={(e) => { if (!drawingRef.current) return; const c = doodleRef.current; const ctx = c?.getContext("2d"); if (!c || !ctx) return; const r = c.getBoundingClientRect(); ctx.lineTo((e.clientX-r.left)*640/r.width, (e.clientY-r.top)*360/r.height); ctx.stroke(); }}
            onPointerUp={() => { drawingRef.current = false; }} />
          <div className="mx-auto mt-2 flex max-w-md gap-2">
            <button onClick={() => { const c = doodleRef.current; c?.getContext("2d")?.clearRect(0,0,640,360); }} className="min-h-11 flex-1 rounded-full border border-[#E3DEF5] font-bold">Clear</button>
            <button onClick={() => { const c = doodleRef.current; if (!c) return; c.toBlob((blob) => { if (blob) props.onPhotoSelected(new File([blob], "doodle.png", { type: "image/png" })); setShowDoodle(false); }); }}
              className="min-h-11 flex-1 rounded-full bg-[#6D4AFF] font-bold text-white">Send doodle</button>
            <button onClick={() => setShowDoodle(false)} className="min-h-11 rounded-full px-4 font-bold text-[#5B5878]">Close</button>
          </div>
        </div>
      )}

      <div className="flex shrink-0 items-end gap-2 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-2 sm:px-4">
        <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={t.photo}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) props.onPhotoSelected(f); e.target.value = ""; }} />
        <input ref={fileRef} type="file" className="hidden" aria-label={t.document}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) props.onFileSelected(f); e.target.value = ""; }} />
        <button onClick={() => { setPickerTab("more"); setShowEmoji((v) => !(v && pickerTab === "more")); }} disabled={(!props.partner && !props.group) || props.uploading}
          aria-label="More: games, polls, attach" aria-haspopup="menu"
          className="min-h-12 min-w-12 shrink-0 rounded-full border border-[#E3DEF5] bg-white text-lg text-[#14122B] shadow-sm disabled:opacity-50">
          {props.uploading ? "…" : "+"}
        </button>
        <button onClick={() => { setPickerTab("emoji"); setShowEmoji((s) => !s); }} disabled={!props.partner && !props.group} aria-label="Emoji, stickers and GIFs"
          className="min-h-12 min-w-12 shrink-0 rounded-full border border-[#E3DEF5] bg-white text-lg shadow-sm disabled:opacity-50">😊</button>
        <label className="sr-only" htmlFor="composer">{t.typeMessage}</label>
        <textarea id="composer" rows={1} value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;
            props.onTyping(true);
            if (previewOn) props.onTypingPreview?.(e.target.value.slice(0, 120));
            if (typingTimer.current) clearTimeout(typingTimer.current);
            typingTimer.current = setTimeout(() => props.onTyping(false), 1500);
          }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={t.typeMessage} disabled={!props.partner && !props.group}
          className="min-w-0 flex-1 resize-none rounded-[26px] border border-[#E3DEF5] bg-white px-4 py-3.5 text-base text-[#14122B] shadow-[0_6px_24px_rgba(20,18,43,0.08)] placeholder:text-[#8A87A6] disabled:opacity-50 sm:text-[15px]" />
        {draft.trim() || editing ? (
          <span className="relative shrink-0">
            <button onClick={() => send()} onContextMenu={(e) => { e.preventDefault(); setShowEffectMenu((v) => !v); }}
              disabled={!props.partner && !props.group} aria-label={t.send}
              className="min-h-12 rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] px-4 text-sm font-bold text-white disabled:opacity-50">
              {t.send}
            </button>
            <button onClick={() => setShowEffectMenu((v) => !v)} aria-label="Send with effect"
              className="absolute -top-2 -end-1 flex h-6 w-6 items-center justify-center rounded-full border border-[#E3DEF5] bg-white text-[11px] shadow">✨</button>
            {showEffectMenu && (
              <span className="absolute bottom-14 end-0 z-30 flex gap-1 rounded-full border border-[#E3DEF5] bg-white p-1.5 shadow-2xl" role="menu" aria-label="Message effects">
                {[["confetti","🎉"],["hearts","❤️"],["fire","🔥"],["shake","💥"]].map(([fx, icon]) => (
                  <button key={fx} role="menuitem" aria-label={`Send with ${fx}`} onClick={() => send(fx)}
                    className="min-h-11 min-w-11 rounded-full text-lg hover:bg-[#F1EFFA]">{icon}</button>
                ))}
              </span>
            )}
          </span>
        ) : isRecording ? (
          <button onClick={stopRecording} aria-label="Stop recording"
            className="shrink-0 min-h-11 px-4 rounded-full bg-[#E5484D] text-white text-sm font-semibold tabular-nums">
            ⏹ {recordingSecs}s
          </button>
        ) : (
          <button onClick={() => { void startRecording(); }} disabled={!props.partner && !props.group} aria-label={t.voice}
            className="min-h-12 min-w-12 shrink-0 rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] text-lg font-bold text-white shadow-[0_8px_20px_rgba(109,74,255,0.4)] disabled:opacity-50">🎙</button>
        )}
      </div>

      {props.burst && <EffectBurst key={props.burst.key} effect={props.burst.effect} burstKey={props.burst.key} />}
      {lightbox && (
        <div role="dialog" aria-modal="true" aria-label="Photo"
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Shared photo full screen" className="max-h-full max-w-full rounded-xl object-contain" />
          <button autoFocus className="absolute top-4 end-4 min-h-11 px-3 rounded-lg bg-[#FFFFFF] text-[#14122B]">Close</button>
        </div>
      )}
    </main>
  );
}
