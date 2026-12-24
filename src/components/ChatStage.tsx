"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ChatMessage, FriendSummary, PublicPartner } from "@/lib/types";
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
  matchKind: "stranger" | "friend" | null;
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
  onSendText: (text: string, replyToMessageId?: string) => void;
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
  if (status === "failed") return <span aria-label="failed" className="text-[#FF8A94]">!</span>;
  if (status === "sent") return <span aria-label="sent">✓</span>;
  if (status === "delivered") return <span aria-label="delivered">✓✓</span>;
  return <span aria-label="read" className="text-[#2EE6A8] font-bold">✓✓</span>;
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setLightbox(null); setMenuFor(null); setShowEmoji(false); setShowAttach(false); setShowThreadMenu(false); setForwardFor(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const send = () => {
    const text = draft.trim();
    if (!text) return;
    if (editing) props.actions.onEdit(editing.id, text);
    else props.onSendText(text, replyTo?.id);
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
  const isRecording = recordingSecs > 0 || (recorderRef.current?.state === "recording");
  const inCall = props.callState === "active" || props.callState === "calling";
  let lastDay = "";

  return (
    <main className="flex-1 min-w-0 flex flex-col bg-[#080D18]">
      <div className="min-h-14 shrink-0 flex items-center gap-2 px-3 sm:px-4 py-2 border-b border-[#2A3D63] bg-[#0F1729]">
        <div className="min-w-0 flex-1">
          {props.partner ? (
            <>
              <p className="font-semibold text-[#F4F7FF] truncate">
                <span aria-hidden className={`inline-block w-2.5 h-2.5 rounded-full mr-2 ${props.partner.online ? "bg-[#2EE6A8]" : "bg-[#A9BADB]"}`} />
                {props.partner.alias}
                {props.partner.tier === "PRO" && <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#FFB84D] text-[#2A1A02]">PRO</span>}
                <span className="sr-only">{props.partner.online ? t.online : t.offline}</span>
              </p>
              <p className="text-xs text-[#A9BADB] truncate" aria-live="polite">
                {props.recording ? t.recording : props.typing ? t.typing :
                  `${[props.partner.city, props.partner.country].filter(Boolean).join(", ") || t.somewhere} · ${props.partner.online ? t.online : t.offline}`}
              </p>
            </>
          ) : (
            <p className="text-sm text-[#A9BADB]">{props.status === "waiting" ? t.finding : t.startChat}</p>
          )}
        </div>
        {props.partner && (
          <>
            <button onClick={() => setShowSearch((s) => !s)} aria-label={t.searchChat}
              className="min-w-11 min-h-11 px-2 rounded-lg text-[#A9BADB] hover:text-[#F4F7FF]">⌕</button>
            <button onClick={props.onAddFriend} disabled={props.friendState !== "none"}
              className="hidden sm:block min-h-11 px-3 rounded-lg bg-[#2EE6A8] text-[#03251B] text-sm font-semibold disabled:opacity-70">
              {props.friendState === "friends" ? t.friendsDone : props.friendState === "requested" ? t.requestSent : t.addFriend}
            </button>
            <button onClick={inCall ? props.onEndCall : props.onVideoCall}
              className={`min-h-11 px-3 rounded-lg text-white text-sm font-semibold ${inCall ? "bg-[#C92F42]" : "bg-[#6D5DF6] hover:bg-[#5546D9]"}`}>
              {inCall ? t.endCall : t.videoCall}
            </button>
            <div className="relative">
              <button onClick={() => setShowThreadMenu((s) => !s)} aria-label="Chat options" aria-haspopup="menu"
                className="min-w-11 min-h-11 px-2 rounded-lg text-[#A9BADB] hover:text-[#F4F7FF]">⋮</button>
              {showThreadMenu && (
                <div role="menu" className="absolute end-0 top-12 z-30 w-52 rounded-xl border border-[#2A3D63] bg-[#182640] p-1 shadow-2xl">
                  {[
                    [t.addFriend, props.onAddFriend], [props.chatMuted ? t.unmute : t.mute, props.onToggleChatMute],
                    [t.exportChat, props.onExportChat], [t.clearChat, props.onClearChat],
                    [t.report, props.onReport], [t.block, props.onBlock]
                  ].map(([label, fn]) => (
                    <button key={label as string} role="menuitem"
                      onClick={() => { (fn as () => void)(); setShowThreadMenu(false); }}
                      className={`w-full text-start px-3 py-2.5 rounded-lg text-sm hover:bg-[#203354] ${label === t.block || label === t.report ? "text-[#FF8A94]" : "text-[#F4F7FF]"}`}>
                      {label as string}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showSearch && (
        <div className="shrink-0 px-3 py-2 bg-[#0F1729] border-b border-[#2A3D63]">
          <label className="sr-only" htmlFor="chat-search">{t.searchChat}</label>
          <input id="chat-search" autoFocus value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder={t.searchChat}
            className="w-full bg-[#182640] border border-[#2A3D63] rounded-lg px-3 py-2.5 text-base sm:text-sm text-[#F4F7FF] placeholder:text-[#8498BE]" />
          {search && <p className="mt-1 text-xs text-[#A9BADB]" aria-live="polite">{visibleMessages.length} result{visibleMessages.length === 1 ? "" : "s"}</p>}
        </div>
      )}

      {pinned.length > 0 && (
        <div className="shrink-0 px-3 py-2 bg-[#0F1729] border-b border-[#2A3D63] space-y-1">
          {pinned.map((m) => (
            <p key={m.id} className="text-xs text-[#A9BADB] truncate">📌 {m.text ?? m.attachment?.fileName ?? "…"}</p>
          ))}
        </div>
      )}

      {props.callState === "incoming" && (
        <div role="alertdialog" aria-label="Incoming call" className="shrink-0 flex items-center gap-3 px-4 py-3 bg-[#182640] border-b border-[#2A3D63]">
          <p className="flex-1 text-sm text-[#F4F7FF]"><strong>{props.incomingFrom}</strong> is calling you…</p>
          <button onClick={props.onAcceptCall} className="min-h-11 px-4 rounded-lg bg-[#2EE6A8] text-[#03251B] font-semibold">Accept</button>
          <button onClick={props.onDeclineCall} className="min-h-11 px-4 rounded-lg bg-[#C92F42] text-white font-semibold">Decline</button>
        </div>
      )}

      {inCall && (
        <section className="shrink-0 bg-[#0F1729] border-b border-[#2A3D63] p-3" aria-label="Video call">
          <div className="relative max-w-3xl mx-auto aspect-video rounded-xl overflow-hidden bg-black">
            <video ref={props.remoteVideoRef} autoPlay playsInline className="w-full h-full object-cover" />
            <video ref={props.localVideoRef} autoPlay playsInline muted
              className="absolute bottom-3 end-3 w-32 sm:w-44 aspect-video object-cover rounded-lg border border-[#2A3D63] -scale-x-100" />
            {props.callState === "calling" && (
              <p className="absolute top-3 start-3 text-sm bg-black/60 text-white px-3 py-1 rounded-full">Calling…</p>
            )}
            {props.dataSaver && <p className="absolute top-3 end-3 text-xs bg-black/60 text-[#FFB84D] px-2 py-1 rounded-full">Data saver: audio-first recommended</p>}
          </div>
          <div className="flex flex-wrap justify-center gap-2 mt-3">
            <button onClick={props.onToggleMute} className="min-h-11 px-3 rounded-lg bg-[#182640] border border-[#2A3D63] text-sm text-[#F4F7FF]">{props.muted ? "Unmute Mic" : "Mute Mic"}</button>
            <button onClick={props.onToggleCamera} className="min-h-11 px-3 rounded-lg bg-[#182640] border border-[#2A3D63] text-sm text-[#F4F7FF]">{props.cameraOff ? "Camera On" : "Camera Off"}</button>
            <button onClick={props.onSwitchCamera} className="min-h-11 px-3 rounded-lg bg-[#182640] border border-[#2A3D63] text-sm text-[#F4F7FF]">Switch Camera</button>
            <button onClick={props.onEndCall} className="min-h-11 px-3 rounded-lg bg-[#C92F42] text-white text-sm font-semibold">{t.endCall}</button>
          </div>
        </section>
      )}

      {props.callError && (
        <p role="alert" className="shrink-0 px-4 py-2 text-center text-sm text-[#FFB84D] bg-[#0F1729] border-b border-[#2A3D63]">{props.callError}</p>
      )}

      <div className="relative flex-1 min-h-0 flex flex-col">
        <div ref={scrollRef} role="log" aria-label="Messages" aria-live="polite"
          onScroll={(e) => {
            const el = e.currentTarget;
            const near = el.scrollHeight - el.scrollTop - el.clientHeight < 160;
            setNearBottom(near);
            if (near) setUnseen(0);
          }}
          className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-2">
          {props.messages.length === 0 && (
            <div className="h-full flex items-center justify-center text-center px-6">
              <div>
                <p className="text-xl font-semibold text-[#F4F7FF]">Meet someone new, keep the good ones.</p>
                <p className="mt-2 text-sm text-[#A9BADB] max-w-md">
                  {props.status === "waiting" ? t.finding : "Instant chat with no sign-up. Skip anytime, add friends, share photos and voice notes, jump on a 1:1 video call."}
                </p>
              </div>
            </div>
          )}
          {visibleMessages.map((message) => {
            const mine = message.senderActorId === props.myActorId;
            const date = new Date(message.createdAt);
            const day = dayLabel(date, t);
            const showDay = day !== lastDay;
            lastDay = day;
            const imageUrl = message.attachment?.kind === "image" ? message.attachment.url : message.imageUrl;
            const blurred = Boolean(imageUrl) && ((!mine && props.matchKind !== "friend") || props.dataSaver) && !revealed.has(message.id);
            return (
              <div key={message.id}>
                {showDay && (
                  <div className="flex justify-center my-3">
                    <span className="text-[11px] px-3 py-1 rounded-full bg-[#182640] border border-[#2A3D63] text-[#A9BADB]">{day}</span>
                  </div>
                )}
                <div className={`group flex ${mine ? "justify-end" : "justify-start"} items-end gap-1`}>
                  <div className="relative max-w-[82%] sm:max-w-[65%]">
                    <div className={`rounded-2xl px-3 py-2 shadow-sm ${mine
                      ? "text-white rounded-ee-md bg-[linear-gradient(135deg,#5546D9,#3B5BDB)]"
                      : "bg-[#182640] text-[#F4F7FF] border border-[#2A3D63] rounded-es-md"}`}>
                      {message.forwarded && <p className="text-[10px] italic opacity-80">↪ Forwarded</p>}
                      {message.replyTo && !message.deletedAt && (
                        <div className={`mb-1.5 rounded-lg px-2 py-1.5 text-xs border-s-4 ${mine ? "bg-white/15 border-[#2EE6A8]" : "bg-[#0F1729] border-[#6D5DF6]"}`}>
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
                              <audio controls preload="metadata" src={message.attachment.url} className="h-9 max-w-56" aria-label={t.voice} />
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
                          {message.text && <p className="text-[15px] leading-relaxed whitespace-pre-wrap break-words">{message.text}</p>}
                        </>
                      )}
                      <p className={`mt-1 text-[10px] tabular-nums flex items-center gap-1 ${mine ? "text-[#E6EAFF] justify-end" : "text-[#8498BE]"}`}>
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
                            className="text-xs px-1.5 py-0.5 rounded-full bg-[#203354] border border-[#2A3D63] text-[#F4F7FF]">
                            {r.emoji}{r.count > 1 ? ` ${r.count}` : ""}
                          </button>
                        ))}
                      </div>
                    )}
                    {menuFor === message.id && !message.deletedAt && (
                      <div role="menu" aria-label="Message actions"
                        className={`absolute z-30 bottom-full mb-1 ${mine ? "end-0" : "start-0"} w-56 rounded-xl border border-[#2A3D63] bg-[#182640] p-1 shadow-2xl`}>
                        <div className="flex justify-between px-1 py-1">
                          {REACTIONS.map((emoji) => (
                            <button key={emoji} aria-label={`${t.react} ${emoji}`}
                              onClick={() => { props.actions.onReact(message.id, emoji); setMenuFor(null); }}
                              className="min-w-9 min-h-9 text-lg rounded-lg hover:bg-[#203354]">{emoji}</button>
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
                            className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#F4F7FF] hover:bg-[#203354]">{label as string}</button>
                        ))}
                        {forwardFor === message.id && (
                          <div className="border-t border-[#2A3D63] mt-1 pt-1">
                            {props.friends.length === 0
                              ? <p className="px-3 py-2 text-xs text-[#A9BADB]">Add a friend first to forward.</p>
                              : props.friends.map((f) => (
                                <button key={f.actorId} onClick={() => { props.actions.onForward(message.id, f.actorId); setForwardFor(null); setMenuFor(null); }}
                                  className="w-full text-start px-3 py-2 rounded-lg text-sm text-[#2EE6A8] hover:bg-[#203354]">→ {f.alias}</button>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  {!message.deletedAt && (
                    <button onClick={() => setMenuFor(menuFor === message.id ? null : message.id)}
                      aria-label="Message actions" aria-haspopup="menu"
                      className="min-w-9 min-h-9 rounded-full text-[#8498BE] hover:text-[#F4F7FF] hover:bg-[#182640] opacity-70 focus:opacity-100">⌄</button>
                  )}
                </div>
              </div>
            );
          })}
          {(props.typing || props.recording) && (
            <p className="text-xs text-[#A9BADB]" aria-live="polite">
              {props.partner?.alias} {props.recording ? t.recording : t.typing}
            </p>
          )}
        </div>
        {!nearBottom && unseen > 0 && (
          <button onClick={() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); setUnseen(0); }}
            className="absolute bottom-3 start-1/2 -translate-x-1/2 px-3 py-2 rounded-full bg-[#6D5DF6] text-white text-xs font-semibold shadow-xl">
            ↓ {unseen} {t.newMessages}
          </button>
        )}
      </div>

      {(replyTo || editing) && (
        <div className="shrink-0 flex items-center gap-2 px-3 py-2 bg-[#0F1729] border-t border-[#2A3D63]">
          <p className="flex-1 min-w-0 truncate text-xs text-[#A9BADB] border-s-4 border-[#2EE6A8] ps-2">
            {editing ? `${t.edit}: ${editing.text}` : `${t.reply}: ${replyTo?.text ?? replyTo?.attachment?.fileName ?? "…"}`}
          </p>
          <button aria-label="Cancel" onClick={() => { setReplyTo(null); setEditing(null); setDraft(""); }}
            className="min-w-9 min-h-9 text-[#A9BADB]">✕</button>
        </div>
      )}

      {showEmoji && (
        <div className="shrink-0 px-3 py-2 bg-[#0F1729] border-t border-[#2A3D63]" role="group" aria-label="Emoji picker">
          <div className="grid grid-cols-8 sm:grid-cols-12 gap-1 max-w-xl">
            {EMOJIS.map((emoji) => (
              <button key={emoji} aria-label={`Emoji ${emoji}`} onClick={() => setDraft((d) => d + emoji)}
                className="min-h-10 text-xl rounded-lg hover:bg-[#182640]">{emoji}</button>
            ))}
          </div>
        </div>
      )}

      {showAttach && (
        <div className="shrink-0 px-3 py-3 bg-[#0F1729] border-t border-[#2A3D63]" role="menu" aria-label="Attach">
          <div className="grid grid-cols-4 gap-2 max-w-md">
            {[
              ["🖼", t.photo, () => photoRef.current?.click()],
              ["🎙", t.voice, () => { void startRecording(); }],
              ["📄", t.document, () => fileRef.current?.click()],
              ["📍", t.location, () => props.onShareLocation()]
            ].map(([icon, label, fn]) => (
              <button key={label as string} role="menuitem" onClick={() => { (fn as () => void)(); setShowAttach(false); }}
                className="flex flex-col items-center gap-1 py-3 rounded-xl bg-[#182640] border border-[#2A3D63] text-xs text-[#F4F7FF] hover:border-[#6D5DF6]">
                <span className="text-xl" aria-hidden>{icon as string}</span>{label as string}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="shrink-0 bg-[#0F1729] border-t border-[#2A3D63] px-3 sm:px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] flex items-end gap-2">
        <input ref={photoRef} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" aria-label={t.photo}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) props.onPhotoSelected(f); e.target.value = ""; }} />
        <input ref={fileRef} type="file" className="hidden" aria-label={t.document}
          onChange={(e) => { const f = e.target.files?.[0]; if (f) props.onFileSelected(f); e.target.value = ""; }} />
        <button onClick={() => setShowAttach((s) => !s)} disabled={!props.partner || props.uploading}
          aria-label="Attach" aria-haspopup="menu"
          className="shrink-0 min-w-11 min-h-11 rounded-full bg-[#182640] border border-[#2A3D63] text-lg text-[#F4F7FF] disabled:opacity-50">
          {props.uploading ? "…" : "+"}
        </button>
        <button onClick={() => setShowEmoji((s) => !s)} disabled={!props.partner} aria-label="Emoji"
          className="shrink-0 min-w-11 min-h-11 rounded-full bg-[#182640] border border-[#2A3D63] text-lg disabled:opacity-50">😊</button>
        <label className="sr-only" htmlFor="composer">{t.typeMessage}</label>
        <textarea id="composer" rows={1} value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = "auto";
            e.target.style.height = `${Math.min(120, e.target.scrollHeight)}px`;
            props.onTyping(true);
            if (typingTimer.current) clearTimeout(typingTimer.current);
            typingTimer.current = setTimeout(() => props.onTyping(false), 1500);
          }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
          placeholder={t.typeMessage} disabled={!props.partner}
          className="flex-1 min-w-0 resize-none bg-[#182640] border border-[#2A3D63] rounded-3xl px-4 py-3 text-base sm:text-[15px] text-[#F4F7FF] placeholder:text-[#8498BE] disabled:opacity-50" />
        {draft.trim() || editing ? (
          <button onClick={send} disabled={!props.partner} aria-label={t.send}
            className="shrink-0 min-w-11 min-h-11 px-4 rounded-full text-white text-sm font-semibold bg-[linear-gradient(135deg,#5546D9,#3B5BDB)] disabled:opacity-50">
            {t.send}
          </button>
        ) : isRecording ? (
          <button onClick={stopRecording} aria-label="Stop recording"
            className="shrink-0 min-h-11 px-4 rounded-full bg-[#C92F42] text-white text-sm font-semibold tabular-nums">
            ⏹ {recordingSecs}s
          </button>
        ) : (
          <button onClick={() => { void startRecording(); }} disabled={!props.partner} aria-label={t.voice}
            className="shrink-0 min-w-11 min-h-11 rounded-full bg-[#2EE6A8] text-[#03251B] text-lg font-bold disabled:opacity-50">🎙</button>
        )}
      </div>

      {lightbox && (
        <div role="dialog" aria-modal="true" aria-label="Photo"
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4" onClick={() => setLightbox(null)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="Shared photo full screen" className="max-h-full max-w-full rounded-xl object-contain" />
          <button autoFocus className="absolute top-4 end-4 min-h-11 px-3 rounded-lg bg-[#182640] text-[#F4F7FF]">Close</button>
        </div>
      )}
    </main>
  );
}
