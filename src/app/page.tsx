"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import Header, { LogoMark } from "@/components/Header";
import Sidebar, { type ChatStatus } from "@/components/Sidebar";
import ChatStage from "@/components/ChatStage";
import InstallPrompt from "@/components/InstallPrompt";
import { AccountModal, AgeGateModal, FiltersModal, FriendsDrawer, ProModal } from "@/components/Modals";
import { STRINGS, WORLD_CITIES, type Lang } from "@/components/i18n";
import { useWebRTC } from "@/components/useWebRTC";
import { EVENTS } from "@/lib/events";
import { validateUpload } from "@/lib/uploads";
import {
  COUNTRIES, DEFAULT_FILTERS, DEFAULT_PROFILE,
  type ChatMessage, type Filters, type FriendRequestSummary, type FriendSummary,
  type Gender, type GroupInfo, type Profile, type PublicPartner, type QueueMode, type Tier
} from "@/lib/types";

interface SessionResponse {
  actorId: string;
  kind: "anon" | "user";
  email: string | null;
  profile: Profile;
  tier: Tier;
  token?: string;
  iceServers?: Array<{ urls: string | string[]; username?: string; credential?: string }>;
}

type Modal = "filters" | "friends" | "pro" | "account" | null;

export default function HomePage() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [actorId, setActorId] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState<string | null>(null);
  const [tier, setTier] = useState<Tier>("FREE");
  const [profile, setProfile] = useState<Profile>(DEFAULT_PROFILE);
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [status, setStatus] = useState<ChatStatus>("idle");
  const [roomId, setRoomId] = useState<string | null>(null);
  const [matchKind, setMatchKind] = useState<"stranger" | "friend" | "group" | null>(null);
  const [queueMode, setQueueMode] = useState<QueueMode>("any");
  const queueModeRef = useRef<QueueMode>("any"); queueModeRef.current = queueMode;
  const [group, setGroup] = useState<GroupInfo | null>(null);
  const [burst, setBurst] = useState<{ effect: string; key: number } | null>(null);
  const [chatTheme, setChatTheme] = useState("classic");
  const [vanishing, setVanishing] = useState(false);
  const [typingPreview, setTypingPreview] = useState("");
  const [lastPartner, setLastPartner] = useState<PublicPartner | null>(null);
  const [showSkipSheet, setShowSkipSheet] = useState(false);
  const [passport, setPassport] = useState<string[]>([]);
  const [quest, setQuest] = useState({ chats: 0, minutes: 0 });
  const matchStartRef = useRef(0);
  const partnerRef = useRef<PublicPartner | null>(null);
  const [partner, setPartner] = useState<PublicPartner | null>(null);
  partnerRef.current = partner;
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [queuePosition, setQueuePosition] = useState(0);
  const [boost, setBoost] = useState<{ active: boolean; expiresAt: number | null; remainingToday: number; canBoost: boolean; reason: string }>({ active: false, expiresAt: null, remainingToday: 1, canBoost: true, reason: "" });
  const [boostNow, setBoostNow] = useState(Date.now());
  const [spotlight, setSpotlight] = useState<PublicPartner[]>([]);
  const [reconnect, setReconnect] = useState<{ count: number; people: PublicPartner[] }>({ count: 0, people: [] });
  const [invite, setInvite] = useState<{ fromActorId: string; fromAlias: string; kind: string } | null>(null);
  const [genderTrialRemaining, setGenderTrialRemaining] = useState(1);
  const [locationTrialRemaining, setLocationTrialRemaining] = useState(1);
  const [widenStage, setWidenStage] = useState(0);
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [requests, setRequests] = useState<FriendRequestSummary[]>([]);
  const [friendState, setFriendState] = useState<"none" | "requested" | "friends">("none");
  const [modal, setModal] = useState<Modal>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const shareInvite = useCallback(async () => {
    const url = `${window.location.origin}/?start=rooms&ref=share`;
    const text = "Bored? Hit Next, land in a room with games. No sign-up — come say hi:";
    try {
      if (navigator.share) { await navigator.share({ title: "NextRando", text, url }); return; }
      throw new Error("no-share");
    } catch {
      try { await navigator.clipboard.writeText(`${text} ${url}`); setShareCopied(true); setTimeout(() => setShareCopied(false), 2500); } catch { /* clipboard unavailable */ }
    }
  }, []);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: number; text: string }>>([]);
  const [recording, setRecording] = useState(false);
  const [chatMuted, setChatMuted] = useState(false);
  const [lang] = useState<Lang>("en");
  const [dataSaver, setDataSaver] = useState(false);
  const [ageVerified, setAgeVerified] = useState<boolean | null>(null);
  const [ageBlocked, setAgeBlocked] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [pendingStart, setPendingStart] = useState(false);
  const profileHydrated = useRef(false);
  const t = STRINGS[lang];
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [iceServers, setIceServers] = useState<Array<{ urls: string | string[]; username?: string; credential?: string }>>([
    { urls: "stun:stun.l.google.com:19302" }
  ]);
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const filtersRef = useRef(filters);
  filtersRef.current = filters;
  const roomRef = useRef<string | null>(null);
  roomRef.current = roomId;

  const webrtc = useWebRTC(socket, roomId, iceServers);

  const flashNotice = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((toast) => toast.id !== id)), 4200);
  }, []);

  useEffect(() => {
    const ageRaw = window.localStorage.getItem("vibebridge_age_verified");
    if (ageRaw === "1") { window.localStorage.setItem("vibebridge_age_verified", String(Date.now())); setAgeVerified(true); }
    else setAgeVerified(Boolean(ageRaw) && Date.now() - Number(ageRaw) < 30 * 24 * 60 * 60 * 1000);
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    setDataSaver(window.localStorage.getItem("vibebridge_data_saver") === "1" || Boolean(nav.connection?.saveData) || nav.connection?.effectiveType === "2g" || nav.connection?.effectiveType === "slow-2g");
    window.localStorage.removeItem("vibebridge_token");
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get("mode");
    if (modeParam === "solo" || modeParam === "rooms" || modeParam === "any") setQueueMode(modeParam);
    const startParam = params.get("start");
    if (startParam === "solo" || startParam === "rooms" || startParam === "any") { setQueueMode(startParam); setPendingStart(true); }
    try {
      setPassport(JSON.parse(window.localStorage.getItem("vibebridge_passport") ?? "[]"));
      const q = JSON.parse(window.localStorage.getItem("vibebridge_quest") ?? "{}");
      if (q.day === new Date().toDateString()) setQuest({ chats: q.chats ?? 0, minutes: q.minutes ?? 0 });
    } catch { /* ignore */ }
  }, []);


  // ---- session bootstrap: instant anonymous session, no signup required ----
  useEffect(() => {
    let cancelled = false;
    let activeSocket: Socket | null = null;
    async function boot() {
      const response = await fetch("/api/session", { credentials: "same-origin" });
      const session = (await response.json()) as SessionResponse;
      if (cancelled) return;
      setActorId(session.actorId);
      setSignedIn(session.kind === "user");
      setEmail(session.email);
      setTier(session.tier);
      try {
        const saved = JSON.parse(window.localStorage.getItem("vibebridge_profile") ?? "null");
        setProfile(saved ? { ...session.profile, ...saved, stealth: session.profile.stealth } : session.profile);
      } catch { setProfile(session.profile); }
      profileHydrated.current = true;
      if (session.iceServers?.length) setIceServers(session.iceServers);

      const nextSocket = io({ path: "/socket.io", withCredentials: true, transports: ["websocket", "polling"] });
      activeSocket = nextSocket;
      setSocket(nextSocket);

      nextSocket.on(EVENTS.sessionReady, (payload: SessionResponse & { iceServers?: typeof iceServers }) => {
        setActorId(payload.actorId);
        setSignedIn(payload.kind === "user");
        setEmail(payload.email);
        setTier(payload.tier);
        if (payload.iceServers?.length) setIceServers(payload.iceServers);
      });
      nextSocket.on(EVENTS.queueWaiting, (payload: { position: number; widenStage: number; genderTrialRemaining?: number; locationTrialRemaining?: number; notice?: string }) => {
        if (payload.position > 0) setStatus((current) => (current === "matched" ? current : "waiting"));
        if (payload.position > 0) setQueuePosition(payload.position);
        setWidenStage(payload.widenStage);
        if (typeof payload.genderTrialRemaining === "number") setGenderTrialRemaining(payload.genderTrialRemaining);
        if (typeof payload.locationTrialRemaining === "number") setLocationTrialRemaining(payload.locationTrialRemaining);
        if (payload.notice) flashNotice(payload.notice);
      });
      nextSocket.on(EVENTS.stealthState, (payload: { stealth: Profile["stealth"]; genderTrialRemaining?: number; locationTrialRemaining?: number }) => {
        setProfile((prev) => ({ ...prev, stealth: payload.stealth }));
        if (typeof payload.genderTrialRemaining === "number") setGenderTrialRemaining(payload.genderTrialRemaining);
        if (typeof payload.locationTrialRemaining === "number") setLocationTrialRemaining(payload.locationTrialRemaining);
      });
      nextSocket.on(EVENTS.boostState, (payload: typeof boost) => setBoost(payload));
      nextSocket.on(EVENTS.spotlightState, (payload: { people: PublicPartner[] }) => setSpotlight(payload.people ?? []));
      nextSocket.on(EVENTS.reconnectState, (payload: { count: number; people: PublicPartner[] }) => setReconnect({ count: payload.count ?? 0, people: payload.people ?? [] }));
      nextSocket.on(EVENTS.reconnectInvite, (payload: { fromActorId: string; fromAlias: string; kind: string }) => setInvite(payload));
      nextSocket.on(EVENTS.matchFound, (payload: {
        roomId: string; kind: "stranger" | "friend" | "group"; partner: PublicPartner;
        history: ChatMessage[]; iceServers?: typeof iceServers; group?: GroupInfo;
      }) => {
        setRoomId(payload.roomId);
        setMatchKind(payload.kind);
        setGroup(payload.group ?? null);
        setPartner(payload.partner);
        setMessages(payload.history ?? []);
        setStatus("matched");
        setTyping(false);
        setFriendState(payload.kind === "friend" ? "friends" : "none");
        if (payload.iceServers?.length) setIceServers(payload.iceServers);
        setModal(null);
        setSidebarOpen(false);
        setShowSkipSheet(false);
        matchStartRef.current = Date.now();
        try { window.localStorage.setItem("vibebridge_chatted", "1"); } catch { /* ignore */ }
        setQuest((prev) => {
          const next = { chats: prev.chats + 1, minutes: prev.minutes };
          window.localStorage.setItem("vibebridge_quest", JSON.stringify({ ...next, day: new Date().toDateString() }));
          return next;
        });
        const entrance = profileRef.current.entrance;
        if (entrance && entrance !== "none") setBurst({ effect: entrance === "ninja" ? "stars" : "confetti", key: Date.now() });
      });
      nextSocket.on(EVENTS.matchEnded, (payload: { roomId: string | null; reason: string }) => {
        if (payload.roomId && roomRef.current && payload.roomId !== roomRef.current) return;
        const mins = matchStartRef.current ? (Date.now() - matchStartRef.current) / 60000 : 0;
        const country = partnerRef.current?.country;
        if (mins >= 2 && country) {
          setPassport((prev) => {
            if (prev.includes(country)) return prev;
            const next = [...prev, country];
            window.localStorage.setItem("vibebridge_passport", JSON.stringify(next));
            return next;
          });
          flashNotice(`Passport stamp: ${country}`);
        }
        if (mins >= 1) setQuest((prev) => {
          const next = { chats: prev.chats, minutes: prev.minutes + Math.round(mins) };
          window.localStorage.setItem("vibebridge_quest", JSON.stringify({ ...next, day: new Date().toDateString() }));
          return next;
        });
        setPartner(null);
        setRoomId(null);
        setMatchKind(null);
        setGroup(null);
        setMessages([]);
        setTyping(false);
        setRecording(false);
        setChatMuted(false);
        setFriendState("none");
        setStatus((current) => (payload.reason === "skip" ? "waiting" : current === "waiting" ? "waiting" : "idle"));
        if (payload.reason !== "skip") flashNotice(mins >= 1 ? "Good one. They're in People you met today for 24 hours." : "Chat ended");
        nextSocket.emit(EVENTS.reconnectList);
      });
      nextSocket.on(EVENTS.chatMessage, (message: ChatMessage) => {
        setMessages((prev) => {
          const optimistic = message.clientMsgId ? prev.findIndex((m) => m.clientMsgId === message.clientMsgId) : -1;
          if (optimistic >= 0) { const next = [...prev]; next[optimistic] = message; return next; }
          return prev.some((m) => m.id === message.id) ? prev : [...prev, message];
        });
        if (message.senderActorId !== session.actorId && roomRef.current) {
          nextSocket.emit(EVENTS.chatRead, { roomId: roomRef.current });
        }
      });
      nextSocket.on(EVENTS.chatEdited, (payload: { messageId: string; text: string; editedAt: string }) => {
        setMessages((prev) => prev.map((m) => m.id === payload.messageId ? { ...m, text: payload.text, editedAt: payload.editedAt } : m));
      });
      nextSocket.on(EVENTS.chatDeleted, (payload: { messageId: string; scope?: string; deletedAt?: string }) => {
        setMessages((prev) => payload.scope === "me"
          ? prev.filter((m) => m.id !== payload.messageId)
          : prev.map((m) => m.id === payload.messageId ? { ...m, deletedAt: payload.deletedAt ?? new Date().toISOString(), text: null, imageUrl: null, attachment: null } : m));
      });
      nextSocket.on(EVENTS.chatReaction, (payload: { messageId: string; reactions: ChatMessage["reactions"] }) => {
        setMessages((prev) => prev.map((m) => m.id === payload.messageId ? { ...m, reactions: payload.reactions } : m));
      });
      nextSocket.on(EVENTS.chatPinned, (payload: { messageId: string; pinned: boolean }) => {
        setMessages((prev) => prev.map((m) => m.id === payload.messageId ? { ...m, pinned: payload.pinned } : m));
      });
      nextSocket.on(EVENTS.chatHistoryResult, (payload: { messages: ChatMessage[] }) => {
        if (Array.isArray(payload.messages)) setMessages(payload.messages);
      });
      nextSocket.on(EVENTS.chatRecordingRelay, (payload: { recording: boolean }) => setRecording(payload.recording));
      nextSocket.on(EVENTS.conversationUpdated, (payload: { muted?: boolean; cleared?: boolean }) => {
        if (typeof payload.muted === "boolean") setChatMuted(payload.muted);
        if (payload.cleared) setMessages([]);
      });
      nextSocket.on(EVENTS.chatTypingRelay, (payload: { typing: boolean; preview?: string }) => { setTyping(payload.typing); setTypingPreview(payload.preview ?? ""); });
      nextSocket.on(EVENTS.chatReadRelay, () => {
        setMessages((prev) => prev.map((m) => (m.senderActorId === session.actorId ? { ...m, status: "read" as const } : m)));
      });
      nextSocket.on(EVENTS.chatError, (payload: { message: string }) => flashNotice(payload.message));
      nextSocket.on(EVENTS.funUpdate, (payload: { message?: ChatMessage; theme?: string; vanishing?: boolean }) => {
        if (payload.theme) setChatTheme(payload.theme);
        if (typeof payload.vanishing === "boolean") setVanishing(payload.vanishing);
        if (payload.message) setMessages((prev) => prev.map((m) => m.id === payload.message!.id ? { ...m, payload: payload.message!.payload, text: payload.message!.text } : m));
      });
      nextSocket.on(EVENTS.funBurst, (payload: { effect: string }) => {
        setBurst({ effect: payload.effect, key: Date.now() + Math.random() });
      });
      nextSocket.on(EVENTS.groupState, (payload: { group: GroupInfo }) => setGroup(payload.group));
      nextSocket.on(EVENTS.friendsState, (payload: { friends: FriendSummary[]; requests: FriendRequestSummary[] }) => {
        setFriends(payload.friends);
        setRequests(payload.requests);
      });
      nextSocket.on(EVENTS.friendRequestReceived, () => flashNotice("New friend request"));
      nextSocket.on(EVENTS.friendUpdated, (payload: { status: string }) => {
        if (payload.status === "requested") setFriendState("requested");
        if (payload.status === "friends") { setFriendState("friends"); flashNotice("You are now friends ✓"); }
        if (payload.status === "declined") setFriendState("none");
        nextSocket.emit(EVENTS.friendsList);
      });
      nextSocket.on(EVENTS.presence, (payload: { actorId: string; online: boolean }) => {
        setFriends((prev) => prev.map((f) => (f.actorId === payload.actorId ? { ...f, online: payload.online } : f)));
        setPartner((prev) => (prev && prev.actorId === payload.actorId ? { ...prev, online: payload.online } : prev));
      });
    }
    boot().catch(() => flashNotice("Could not start a session. Refresh to try again."));
    return () => {
      cancelled = true;
      activeSocket?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!boost.active) return;
    const id = window.setInterval(() => setBoostNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [boost.active]);
  const boostMinsLeft = boost.expiresAt ? Math.max(0, Math.ceil((boost.expiresAt - boostNow) / 60000)) : 0;

  useEffect(() => {
    if (!profileHydrated.current) return;
    try { window.localStorage.setItem("vibebridge_profile", JSON.stringify(profile)); } catch { /* ignore */ }
  }, [profile]);

  const startChat = useCallback(() => {
    if (!socket || !ageVerified) { setPendingStart(true); return; }
    setPendingStart(false);
    setMessages([]);
    setStatus("waiting");
    socket.emit(EVENTS.queueJoin, { profile: profileRef.current, filters: filtersRef.current, mode: queueModeRef.current, ageAttested: true });
  }, [socket, ageVerified]);

  // Zero dead taps: a Start tap (or ?start= deep link, or age-gate confirm)
  // fires the moment session+socket+age are all ready.
  useEffect(() => {
    if (pendingStart && socket && ageVerified && status === "idle") startChat();
  }, [pendingStart, socket, ageVerified, status, startChat]);

  const skip = useCallback(() => {
    if (!socket) return;
    if (partnerRef.current) { setLastPartner(partnerRef.current); setShowSkipSheet(true); }
    webrtc.cleanupCall();
    setStatus("waiting");
    setMessages([]);
    socket.emit(EVENTS.matchSkip, { profile: profileRef.current, filters: filtersRef.current, mode: queueModeRef.current });
  }, [socket, webrtc]);

  const stopSearching = useCallback(() => {
    socket?.emit(EVENTS.queueLeave);
    setStatus("idle");
  }, [socket]);

  const sendText = useCallback((text: string, replyToMessageId?: string, effect?: string) => {
    if (!socket || !roomRef.current) return;
    const clientMsgId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const replied = replyToMessageId ? messages.find((m) => m.id === replyToMessageId) : undefined;
    setMessages((prev) => [...prev, {
      id: clientMsgId, clientMsgId, roomId: roomRef.current!, conversationId: "",
      senderActorId: actorId, type: "text", text, imageUrl: null,
      replyTo: replied ? { messageId: replied.id, senderActorId: replied.senderActorId, snippet: replied.text ?? "…", deleted: Boolean(replied.deletedAt) } : null,
      createdAt: new Date().toISOString(), status: "sending"
    }]);
    socket.emit(EVENTS.chatSend, { roomId: roomRef.current, text, type: "text", clientMsgId, replyToMessageId, effect });
  }, [socket, actorId, messages]);

  const sendTyping = useCallback((isTyping: boolean) => {
    if (!socket || !roomRef.current) return;
    socket.emit(EVENTS.chatTyping, { roomId: roomRef.current, typing: isTyping });
  }, [socket]);

  const funSend = useCallback((kind: string, data: Record<string, unknown>) => {
    socket?.emit(EVENTS.funSend, { roomId: roomRef.current, kind, data });
  }, [socket]);
  const createGroup = useCallback(() => {
    if (!socket) return;
    if (!ageVerified) { flashNotice(t.ageGateBody); return; }
    setMessages([]); setStatus("waiting");
    socket.emit(EVENTS.groupCreate, { name: "Random room", topic: "Drop in, say hi, be kind", open: true, profile: profileRef.current, ageAttested: true });
  }, [socket, ageVerified, flashNotice, t]);

  const uploadAndSend = useCallback(async (file: File, kind: "image" | "voice" | "file", durationMs?: number) => {
    if (kind === "image") {
      const validation = validateUpload({ contentType: file.type, size: file.size, tier });
      if (!validation.ok) { flashNotice(validation.error ?? "That image cannot be sent."); return; }
    }
    if (file.size > (tier === "PRO" ? 15 : 5) * 1024 * 1024) {
      flashNotice(`File too large. Limit is ${tier === "PRO" ? "15MB" : "5MB"} on your plan.`);
      return;
    }
    setUploading(true);
    try {
      const presignResponse = await fetch("/api/uploads/presign", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contentType: file.type, size: file.size, kind, fileName: file.name, durationMs })
      });
      const presign = await presignResponse.json();
      if (!presignResponse.ok) throw new Error(presign.error || "Upload failed");
      const uploadResponse = await fetch(presign.uploadUrl, {
        method: "PUT", credentials: "same-origin",
        headers: { "Content-Type": file.type }, body: file
      });
      if (!uploadResponse.ok) throw new Error("Upload failed");
      const url = presign.imageUrl ?? presign.fileUrl ?? presign.url;
      const clientMsgId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      socket?.emit(EVENTS.chatSend, {
        roomId: roomRef.current, clientMsgId,
        type: kind === "image" ? "image" : kind,
        imageUrl: kind === "image" ? url : undefined,
        attachment: { id: presign.attachment?.id ?? presign.attachmentId ?? clientMsgId, kind, url, mimeType: file.type, sizeBytes: file.size, fileName: file.name, durationMs }
      });
    } catch (error) {
      flashNotice(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }, [flashNotice, socket, tier]);

  const photoSelected = useCallback((file: File) => { void uploadAndSend(file, "image"); }, [uploadAndSend]);
  const fileSelected = useCallback((file: File) => { void uploadAndSend(file, "file"); }, [uploadAndSend]);
  const voiceRecorded = useCallback((file: File, durationMs: number) => { void uploadAndSend(file, "voice", durationMs); }, [uploadAndSend]);

  const shareLocation = useCallback(() => {
    if (!navigator.geolocation) { flashNotice("Location is not available on this device."); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => socket?.emit(EVENTS.chatSend, {
        roomId: roomRef.current, type: "location",
        clientMsgId: `c_${Date.now()}`,
        location: { lat: pos.coords.latitude, lng: pos.coords.longitude, label: "Shared location" }
      }),
      () => flashNotice("Location permission was denied."),
      { timeout: 10000 }
    );
  }, [flashNotice, socket]);

  const chatActions = {
    onReact: (messageId: string, emoji: string) => socket?.emit(EVENTS.chatReact, { roomId: roomRef.current, messageId, emoji }),
    onEdit: (messageId: string, text: string) => {
      setMessages((prev) => prev.map((m) => m.id === messageId ? { ...m, text, editedAt: new Date().toISOString() } : m));
      socket?.emit(EVENTS.chatEdit, { roomId: roomRef.current, messageId, text });
    },
    onDelete: (messageId: string, scope: "everyone" | "me") => {
      setMessages((prev) => scope === "me" ? prev.filter((m) => m.id !== messageId)
        : prev.map((m) => m.id === messageId ? { ...m, deletedAt: new Date().toISOString(), text: null, imageUrl: null, attachment: null } : m));
      socket?.emit(EVENTS.chatDelete, { roomId: roomRef.current, messageId, scope });
    },
    onStar: (messageId: string) => {
      setMessages((prev) => prev.map((m) => m.id === messageId ? { ...m, starredByMe: !m.starredByMe } : m));
      socket?.emit(EVENTS.chatStar, { roomId: roomRef.current, messageId });
    },
    onPin: (messageId: string) => socket?.emit(EVENTS.chatPin, { roomId: roomRef.current, messageId }),
    onForward: (messageId: string, friendActorId: string) => {
      socket?.emit(EVENTS.chatForward, { roomId: roomRef.current, messageId, targetActorId: friendActorId });
      flashNotice("Forwarded ✓");
    }
  };

  const toggleChatMute = useCallback(() => {
    const next = !chatMuted;
    setChatMuted(next);
    socket?.emit(EVENTS.conversationMute, { roomId: roomRef.current, muted: next });
    flashNotice(next ? "Chat muted" : "Chat unmuted");
  }, [chatMuted, flashNotice, socket]);

  const clearChat = useCallback(() => {
    setMessages([]);
    socket?.emit(EVENTS.conversationClear, { roomId: roomRef.current });
    flashNotice("Chat cleared");
  }, [flashNotice, socket]);

  const exportChat = useCallback(() => {
    const lines = messages.map((m) => `[${new Date(m.createdAt).toLocaleString()}] ${m.senderActorId === actorId ? "Me" : partner?.alias ?? "Partner"}: ${m.deletedAt ? "(deleted)" : m.text ?? m.attachment?.fileName ?? m.location?.label ?? "(media)"}`);
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "nextrando-chat.txt"; a.click();
    URL.revokeObjectURL(url);
  }, [messages, actorId, partner]);

  const addFriend = useCallback(() => {
    if (!socket || !partner) return;
    socket.emit(EVENTS.friendRequest, { targetActorId: partner.actorId });
    setFriendState("requested");
    if (!signedIn) flashNotice("Tip: create a free account so this friend survives browser resets.");
  }, [flashNotice, partner, signedIn, socket]);

  const respondFriend = useCallback((requestId: string, accept: boolean) => {
    socket?.emit(EVENTS.friendRespond, { requestId, accept });
  }, [socket]);

  const openFriend = useCallback((friend: FriendSummary) => {
    socket?.emit(EVENTS.friendOpen, { friendActorId: friend.actorId });
    setModal(null);
  }, [socket]);

  const report = useCallback(() => {
    if (!socket || !partner) return;
    socket.emit(EVENTS.reportSubmit, { targetActorId: partner.actorId, reason: "reported from chat" });
  }, [partner, socket]);

  const block = useCallback(() => {
    if (!socket || !partner) return;
    socket.emit(EVENTS.blockUser, { targetActorId: partner.actorId });
  }, [partner, socket]);

  const applySession = useCallback((session: SessionResponse) => {
    setActorId(session.actorId);
    setSignedIn(session.kind === "user");
    setEmail(session.email);
    setTier(session.tier);
    setProfile(session.profile);
    // Reconnect the socket with the upgraded identity (same actorId for guests).
    socket?.disconnect();
    window.setTimeout(() => window.location.reload(), 150);
  }, [socket]);

  const submitAccount = useCallback(async (mode: "signup" | "signin", emailInput: string, password: string) => {
    setBusy(true);
    setAccountError("");
    try {
      const response = await fetch("/api/auth/optional-signup", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, email: emailInput, password, profile: profileRef.current })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Account request failed");
      applySession(data as SessionResponse);
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Account request failed");
    } finally {
      setBusy(false);
    }
  }, [applySession]);

  const demoAccount = useCallback(async () => {
    setBusy(true);
    setAccountError("");
    try {
      const response = await fetch("/api/auth/optional-signup", {
        method: "POST", credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "demo", profile: profileRef.current })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Demo sign-in failed");
      applySession(data as SessionResponse);
    } catch (error) {
      setAccountError(error instanceof Error ? error.message : "Demo sign-in failed");
    } finally {
      setBusy(false);
    }
  }, [applySession]);

  const upgradePro = useCallback(async (planId = "usd_30day") => {
    setBusy(true);
    try {
      const response = await fetch("/api/billing/checkout", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ planId }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout failed");
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setTier("PRO");
      flashNotice("Pro is on — Boost, Reconnect, Stealth and unlimited filters. Go be seen."); socket?.emit(EVENTS.reconnectList); socket?.emit(EVENTS.spotlightList);
    } catch (error) {
      flashNotice(error instanceof Error ? error.message : "Checkout failed");
    } finally {
      setBusy(false);
    }
  }, [flashNotice]);

  const downgradePro = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/billing/checkout", { method: "DELETE", credentials: "same-origin" });
      if (response.ok) {
        setTier("FREE");
        flashNotice("Back on the Free plan.");
      }
    } finally {
      setBusy(false);
    }
  }, [flashNotice]);

  const incomingRequests = requests.filter((r) => r.toActorId === actorId).length;

  if (ageBlocked) {
    return (
      <div className="h-dvh flex items-center justify-center bg-[#FFF8EC] text-[#1B1235] p-6 text-center">
        <div>
          <p className="text-2xl font-bold">NextRando</p>
          <p className="mt-3 text-[#57506E]">{t.under18}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh flex flex-col bg-[#FFF8EC] text-[#1B1235]">
      <Header
        signedIn={signedIn}
        tier={tier}
        friendBadge={incomingRequests}
        lang={lang}
        dataSaver={dataSaver}
        onDataSaverChange={(value) => { setDataSaver(value); window.localStorage.setItem("vibebridge_data_saver", value ? "1" : "0"); }}
        onFilters={() => setModal("filters")}
        onFriends={() => { socket?.emit(EVENTS.friendsList); setModal("friends"); }}
        onPro={() => setModal("pro")}
        onAccount={() => setModal("account")}
      />
      {invite && status !== "matched" && (
        <div className="mx-auto mt-3 flex w-[calc(100%-2rem)] max-w-xl items-center gap-3 rounded-3xl border border-[#EDE3D0] bg-white p-3.5 shadow-[0_16px_44px_rgba(27,18,53,0.12)]" role="alert">
          <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EDE8FF] font-extrabold text-[#4520C8]">{invite.fromAlias.slice(0, 1).toUpperCase()}</span>
          <p className="min-w-0 flex-1 text-sm text-[#1B1235]"><strong>{invite.fromAlias}</strong> {invite.kind === "spotlight" ? "saw your Boost and wants to chat." : "wants to chat again."} Your choice.</p>
          <button onClick={() => { socket?.emit(EVENTS.reconnectRespond, { fromActorId: invite.fromActorId, accept: true }); setInvite(null); }}
            className="min-h-11 shrink-0 rounded-full bg-[#5A32F4] px-4 text-sm font-bold text-white">Accept</button>
          <button onClick={() => { socket?.emit(EVENTS.reconnectRespond, { fromActorId: invite.fromActorId, accept: false }); setInvite(null); }}
            className="min-h-11 shrink-0 rounded-full border border-[#E4DCCB] px-3 text-sm font-bold text-[#57506E]">Pass</button>
        </div>
      )}
      <div className="relative flex min-h-0 flex-1">
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-[rgba(27,18,53,0.45)]" onClick={() => setSidebarOpen(false)} aria-hidden />
            <div className="absolute inset-y-0 start-0 shadow-2xl">
              <Sidebar
                open status={status} profile={profile} filters={filters} partner={partner}
              matchKind={matchKind} queuePosition={queuePosition} widenStage={widenStage}
              lang={lang} dataSaver={dataSaver}
              onDataSaverChange={(value) => { setDataSaver(value); window.localStorage.setItem("vibebridge_data_saver", value ? "1" : "0"); }}
              onClose={() => setSidebarOpen(false)}
              tier={tier} genderTrialRemaining={genderTrialRemaining} locationTrialRemaining={locationTrialRemaining} onPro={() => setModal("pro")}
              onStealthChange={(stealth) => { setProfile((prev) => ({ ...prev, stealth })); socket?.emit(EVENTS.stealthUpdate, { stealth }); }}
              onProfileChange={setProfile} onFiltersChange={setFilters}
                onStart={() => { setSidebarOpen(false); startChat(); }} onSkip={skip} onStop={stopSearching}
              />
            </div>
          </div>
        )}

        {status === "matched" ? (
          <>
            <div className="hidden shrink-0 lg:block">
              <Sidebar
                open status={status} profile={profile} filters={filters} partner={partner}
              matchKind={matchKind} queuePosition={queuePosition} widenStage={widenStage}
              lang={lang} dataSaver={dataSaver}
              onDataSaverChange={(value) => { setDataSaver(value); window.localStorage.setItem("vibebridge_data_saver", value ? "1" : "0"); }}
              onClose={() => setSidebarOpen(false)}
              tier={tier} genderTrialRemaining={genderTrialRemaining} locationTrialRemaining={locationTrialRemaining} onPro={() => setModal("pro")}
              onStealthChange={(stealth) => { setProfile((prev) => ({ ...prev, stealth })); socket?.emit(EVENTS.stealthUpdate, { stealth }); }}
              onProfileChange={setProfile} onFiltersChange={setFilters}
                onStart={startChat} onSkip={skip} onStop={stopSearching}
              />
            </div>
        <ChatStage
          status={status}
          partner={partner}
          matchKind={matchKind}
          myActorId={actorId}
          messages={messages}
          typing={typing}
          recording={recording}
          friendState={friendState}
          tier={tier}
          lang={lang}
          dataSaver={dataSaver}
          chatMuted={chatMuted}
          friends={friends}
          callState={webrtc.callState}
          incomingFrom={webrtc.incomingFrom}
          muted={webrtc.muted}
          cameraOff={webrtc.cameraOff}
          callError={webrtc.callError}
          localVideoRef={webrtc.localVideoRef}
          remoteVideoRef={webrtc.remoteVideoRef}
          actions={chatActions}
          onAddFriend={addFriend}
          onVideoCall={webrtc.startCall}
          onAcceptCall={webrtc.acceptCall}
          onDeclineCall={webrtc.declineCall}
          onEndCall={webrtc.endCall}
          onToggleMute={webrtc.toggleMute}
          onToggleCamera={webrtc.toggleCamera}
          onSwitchCamera={webrtc.switchCamera}
          onReport={report}
          onBlock={block}
          onSendText={sendText}
          onTyping={sendTyping}
          onRecording={(value) => socket?.emit(EVENTS.chatRecording, { roomId: roomRef.current, recording: value })}
          onPhotoSelected={photoSelected}
          onFileSelected={fileSelected}
          onVoiceRecorded={voiceRecorded}
          onShareLocation={shareLocation}
          onToggleChatMute={toggleChatMute}
          onClearChat={clearChat}
          onExportChat={exportChat}
          uploading={uploading}
          group={group}
          burst={burst}
          onFunSend={funSend}
          onPollVote={(messageId, optionIndex) => socket?.emit(EVENTS.funPollVote, { roomId: roomRef.current, messageId, optionIndex })}
          onRpsPick={(messageId, pick) => socket?.emit(EVENTS.funRpsPick, { roomId: roomRef.current, messageId, pick })}
          onPromptNew={() => socket?.emit(EVENTS.funPromptNew, { roomId: roomRef.current })}
          onEffect={(effect) => socket?.emit(EVENTS.funEffect, { roomId: roomRef.current, effect })}
          onGroupPullRandom={() => socket?.emit(EVENTS.groupPullRandom, { roomId: roomRef.current })}
          onGroupToggleOpen={(open) => socket?.emit(EVENTS.groupToggleOpen, { roomId: roomRef.current, open })}
          onGroupVoteKick={(targetActorId) => socket?.emit(EVENTS.groupVoteKick, { roomId: roomRef.current, targetActorId })}
          onGroupSave={() => socket?.emit(EVENTS.groupSave, { roomId: roomRef.current })}
          chatTheme={chatTheme} vanishing={vanishing} typingPreview={typingPreview}
          onTypingPreview={(preview) => socket?.emit(EVENTS.chatTyping, { roomId: roomRef.current, typing: true, preview })}
        />
          </>
        ) : status === "waiting" ? (
          <main className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10">
            <div className="vb-rise w-full max-w-md text-center">
              <div className="relative mx-auto flex h-40 w-40 items-center justify-center" aria-hidden>
                <span className="vb-ring absolute inset-0 rounded-full border-2 border-[#B7A6FF]" />
                <span className="vb-ring vb-ring-2 absolute inset-0 rounded-full border-2 border-[#B7A6FF]" />
                <span className="vb-ring vb-ring-3 absolute inset-0 rounded-full border-2 border-[#B7A6FF]" />
                <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-2xl font-extrabold text-white shadow-[0_14px_34px_rgba(90,50,244,0.4)]">
                  {(profile.alias || "N").slice(0, 1).toUpperCase()}
                </span>
                <span className="absolute end-2 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,#5A32F4,#4520C8)] text-xs font-extrabold text-white ring-4 ring-[#FFF8EC]">?</span>
                <span className="absolute bottom-3 start-2 flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,#0369A1,#5A32F4)] text-xs font-extrabold text-white ring-4 ring-[#FFF8EC]">?</span>
              </div>
              <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-[#1B1235]">{t.finding}</h1>
              <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-[#57506E]" aria-live="polite">
                Queue position {queuePosition || 1}
                {filters.smartWiden && widenStage > 0
                  ? " — filters widened so you match faster."
                  : " — hang tight, this usually takes a few seconds."}
              </p>
              {showSkipSheet && lastPartner && (
                <div className="mx-auto mt-6 max-w-sm rounded-3xl border border-[#EDE3D0] bg-white p-4 text-start shadow-[0_16px_44px_rgba(27,18,53,0.08)]">
                  <p className="text-sm font-extrabold text-[#1B1235]">That was {lastPartner.alias}. Quick tag?</p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {[["funny","Funny"],["good-listener","Good listener"],["chaos","Chaos"],["kind","Kind"]].map(([tag,label]) => (
                      <button key={tag} onClick={() => { socket?.emit(EVENTS.vibeTag, { targetActorId: lastPartner.actorId, tag }); setShowSkipSheet(false); }}
                        className="min-h-10 rounded-full border border-[#EDE3D0] px-3 text-xs font-bold text-[#1B1235]">{label}</button>
                    ))}
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {[["vibe-off","Vibe off"],["boring","Boring"],["bot-spam","Bot/Spam"],["creep","Creep"]].map(([reason,label]) => (
                      <button key={reason} onClick={() => { socket?.emit(EVENTS.skipReason, { targetActorId: lastPartner.actorId, reason }); setShowSkipSheet(false); }}
                        className="min-h-10 rounded-full bg-[#FFFCF4] px-3 text-xs font-semibold text-[#57506E] ring-1 ring-[#EDE3D0]">{label}</button>
                    ))}
                  </div>
                  <button onClick={() => { setShowSkipSheet(false); socket?.emit(EVENTS.undoNext, {}); }}
                    className="mt-3 min-h-11 w-full rounded-full bg-[#1B1235] text-sm font-bold text-white">Undo Next — bring them back</button>
                </div>
              )}
              {!boost.active && (
                <div className="mx-auto mt-6 max-w-sm rounded-3xl border border-[#EDE3D0] bg-white p-4 text-start shadow-sm">
                  <p className="text-sm font-extrabold text-[#1B1235]">Still in line?</p>
                  <p className="mt-1 text-sm text-[#57506E]">Boost jumps you to the front for 15 minutes and puts your card in Spotlight. Waiting is free. Being first is Pro.</p>
                  <button onClick={() => { if (boost.canBoost) { socket?.emit(EVENTS.boostActivate, { profile: profileRef.current }); startChat(); } else setModal("pro"); }}
                    className="mt-2.5 min-h-11 rounded-full bg-[#1B1235] px-5 text-sm font-extrabold text-white">{boost.canBoost ? "Boost me" : "Get Pro and boost"}</button>
                </div>
              )}
              {boost.active && <p className="mx-auto mt-6 w-fit rounded-full bg-[#EAF7DC] px-3 py-1.5 text-sm font-bold text-[#067647]">Boost on · {boostMinsLeft} min left · matched first</p>}
              <button onClick={stopSearching}
                className="mt-7 min-h-[52px] rounded-full border border-[#E4DCCB] bg-white px-8 font-bold text-[#1B1235] shadow-sm hover:border-[#B7A6FF]">
                {t.stop}
              </button>
              <p className="mt-5 text-xs font-medium text-[#6E6785]">18+ moderated · Skip anytime · Report &amp; block in one tap</p>
            </div>
          </main>
        ) : (
          <main className="flex-1 overflow-y-auto">
            <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 pb-32 pt-8 sm:px-6 sm:pb-16 lg:min-h-full lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-12">
              <section className="max-w-xl">
                <p className="vb-rise inline-flex items-center gap-2 rounded-full border border-[#E4DCCB] bg-white px-3 py-1.5 text-xs font-bold text-[#4520C8]">
                  <span aria-hidden className="h-2 w-2 rounded-full bg-[#067647]" />
                  Free random chat · No sign-up
                </p>
                <h1 className="vb-rise vb-rise-1 mt-5 text-[42px] font-extrabold leading-[1.04] tracking-tight text-[#1B1235] sm:text-6xl">
                  Hit Next. Meet someone new.
                </h1>
                <p className="vb-rise vb-rise-2 mt-4 text-[17px] leading-relaxed text-[#57506E]">
                  Meet a stranger, talk like friends. Skip anytime — and when a conversation clicks, add them and keep it.
                </p>

                <div className="vb-rise vb-rise-3 mt-7 rounded-3xl border border-[#EDE3D0] bg-white p-4 shadow-[0_2px_10px_rgba(27,18,53,0.06),0_16px_44px_rgba(27,18,53,0.08)] sm:p-5">
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-lg font-extrabold text-white">
                      {(profile.alias || "N").slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <label className="sr-only" htmlFor="hero-alias">Display name</label>
                      <input id="hero-alias" value={profile.alias} maxLength={32}
                        onChange={(e) => setProfile({ ...profile, alias: e.target.value })}
                        className="w-full min-w-0 bg-transparent text-[17px] font-bold text-[#1B1235]" />
                      <p className="text-xs font-medium text-[#6E6785]">This is how strangers see you</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <label className="sr-only" htmlFor="hero-age">Your age</label>
                      <input id="hero-age" type="number" min={18} max={99} value={profile.age}
                        onChange={(e) => setProfile({ ...profile, age: Math.max(18, Math.min(99, Number(e.target.value) || 21)) })}
                        className="min-h-11 w-[68px] rounded-xl border border-[#E4DCCB] bg-[#FFFCF4] px-2 text-center text-base font-semibold text-[#1B1235] sm:text-sm" />
                      <span className="text-xs font-medium text-[#6E6785]">yrs</span>
                    </div>
                  </div>

                  <button onClick={() => setShowPrefs((v) => !v)} aria-expanded={showPrefs}
                    className="mt-3 flex min-h-11 w-full items-center justify-between rounded-xl border border-[#E4DCCB] bg-[#FFFCF4] px-3 text-sm font-bold text-[#4520C8] sm:hidden">
                    Preferences <span className="font-semibold text-[#6E6785]">optional — defaults match fastest {showPrefs ? "▴" : "▾"}</span>
                  </button>
                  <div className={showPrefs ? "" : "hidden sm:block"}>
                  <div className="mt-4 flex flex-wrap gap-1.5 sm:gap-2" role="group" aria-label="Your gender">
                    {([["ANY", "Any"], ["MALE", "Male"], ["FEMALE", "Female"], ["NON_BINARY", "Non-binary"]] as Array<[Gender, string]>).map(([value, label]) => (
                      <button key={value} onClick={() => setProfile({ ...profile, gender: value })}
                        aria-pressed={profile.gender === value}
                        className={`min-h-11 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold sm:px-3.5 sm:text-sm ${profile.gender === value ? "bg-[#1B1235] text-white" : "border border-[#E4DCCB] bg-white text-[#57506E] hover:border-[#B7A6FF]"}`}>
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Your mood">
                    {["", "Bored", "Gaming", "Late night", "Coffee chat", "Bold", "Deep talk"].map((mood) => (
                      <button key={mood || "none"} onClick={() => setProfile({ ...profile, mood: mood || undefined })} aria-pressed={(profile.mood ?? "") === mood}
                        className={`min-h-9 whitespace-nowrap rounded-full px-2.5 text-xs font-semibold ${(profile.mood ?? "") === mood ? "bg-[#EDE8FF] text-[#4520C8] ring-1 ring-[#B7A6FF]" : "border border-[#EDE3D0] text-[#57506E]"}`}>
                        {mood || "No mood"}
                      </button>
                    ))}
                  </div>
                  {(passport.length > 0 || quest.chats > 0) && (
                    <p className="mt-3 text-xs font-semibold text-[#57506E]">
                      {passport.length > 0 && <>{passport.length} passport stamp{passport.length === 1 ? "" : "s"} · </>}
                      Today: {quest.chats} chats · {quest.minutes} min{quest.chats >= 5 ? " · Daily quest done" : " · 5 chats = daily quest"}
                    </p>
                  )}
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="sr-only" htmlFor="hero-country">Country</label>
                      <select id="hero-country" value={profile.country}
                        onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                        className="min-h-11 w-full rounded-xl border border-[#E4DCCB] bg-[#FFFCF4] px-3 text-base text-[#1B1235] sm:text-sm">
                        {COUNTRIES.map((country) => (
                          <option key={country || "any"} value={country}>{country || "Anywhere"}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="sr-only" htmlFor="hero-city">City (approximate region only)</label>
                      <input id="hero-city" value={profile.city} maxLength={64} placeholder="City (optional)" list="world-cities-hero"
                        onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                        className="min-h-11 w-full rounded-xl border border-[#E4DCCB] bg-[#FFFCF4] px-3 text-base text-[#1B1235] placeholder:text-[#6E6785] sm:text-sm" />
                      <datalist id="world-cities-hero">{WORLD_CITIES.map((city) => <option key={city} value={city} />)}</datalist>
                    </div>
                  </div>

                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-1 rounded-full border border-[#E4DCCB] bg-[#FFFCF4] p-1" role="group" aria-label="Match mode">
                    {([["any", "🎲 Any"], ["solo", "💬 1-on-1"], ["rooms", "👥 Rooms"]] as Array<[QueueMode, string]>).map(([value, label]) => (
                      <button key={value} onClick={() => setQueueMode(value)} aria-pressed={queueMode === value}
                        className={`min-h-11 whitespace-nowrap rounded-full px-2 text-sm font-bold ${queueMode === value ? "bg-[#1B1235] text-white shadow" : "text-[#57506E] hover:bg-white"}`}>
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-center text-xs font-medium text-[#6E6785]">
                    {queueMode === "any" ? "Next can land a stranger or a live group room" : queueMode === "solo" ? "Classic one-on-one random chat" : "Fall into a group room with people already talking"}
                  </p>
                  <button onClick={startChat}
                    className="mt-3 min-h-[60px] w-full rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-[17px] font-extrabold text-white shadow-[0_12px_30px_rgba(90,50,244,0.42)] hover:brightness-110">
                    {!socket ? "Connecting…" : queueMode === "rooms" ? "Find a room" : t.startChat}
                  </button>
                  <button onClick={createGroup}
                    className="mt-2 min-h-[52px] w-full rounded-full border-2 border-[#E4DCCB] bg-white text-[15px] font-extrabold text-[#1B1235] hover:border-[#B7A6FF]">
                    👥 Create a group room
                  </button>
                  <button onClick={shareInvite}
                    className="mt-2 min-h-[44px] w-full rounded-full bg-[#EAF7DC] text-[14px] font-extrabold text-[#067647] hover:brightness-95">
                    {shareCopied ? "✓ Invite link copied — send it to a friend" : "↗ Bring a friend — rooms are better together"}
                  </button>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button onClick={() => setModal("filters")}
                      className="min-h-11 whitespace-nowrap rounded-full px-2 text-sm font-bold text-[#4520C8] hover:bg-[#F5EDD8]">
                      Match preferences
                    </button>
                    <button onClick={() => setSidebarOpen(true)}
                      className="min-h-11 whitespace-nowrap rounded-full px-2 text-sm font-semibold text-[#57506E] hover:bg-[#F5EDD8] lg:hidden">
                      Profile
                    </button>
                    <span className="hidden text-xs font-medium text-[#6E6785] sm:block">
                      Ages {filters.minAge}–{filters.maxAge}{filters.country ? ` · ${filters.country}` : ""}
                    </span>
                  </div>
                </div>

                <ul className="vb-rise vb-rise-4 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-semibold text-[#57506E]">
                  <li className="flex items-center gap-1.5"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EAF7DC] text-[11px] text-[#067647]">✓</span>Moderated</li>
                  <li className="flex items-center gap-1.5"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EAF7DC] text-[11px] text-[#067647]">✓</span>No sign-up needed</li>
                  <li className="flex items-center gap-1.5"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EAF7DC] text-[11px] text-[#067647]">✓</span>Skip anytime</li>
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-[#6E6785]">{t.adultNotice}</p>

                <div className="mt-6 space-y-3">
                  {tier === "FREE" && (genderTrialRemaining === 0 || locationTrialRemaining === 0) && (
                    <section aria-label="Free filtered match used" className="rounded-3xl border border-[#F5D48A] bg-[#FFF6DE] p-4">
                      <h2 className="font-extrabold text-[#1B1235]">Your free one is gone. Keep choosing.</h2>
                      <p className="mt-0.5 text-sm text-[#57506E]">Free filtered matches reset tomorrow. Pro chooses unlimited — gender, location, every time.</p>
                      <button onClick={() => setModal("pro")} className="mt-2.5 min-h-11 rounded-full bg-[#FDBA2D] px-5 text-sm font-extrabold text-[#1B1235]">Keep choosing — Go Pro</button>
                    </section>
                  )}
                  <section aria-label="Visibility Boost" className="rounded-3xl border border-[#EDE3D0] bg-white p-4 shadow-[0_2px_10px_rgba(27,18,53,0.06)]">
                    <div className="flex items-start gap-3">
                      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#C8F04B] text-lg font-extrabold text-[#1B1235]">»</span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-extrabold text-[#1B1235]">Boost — everyone else waits. You go first.</h2>
                        <p className="mt-0.5 text-sm leading-relaxed text-[#57506E]">15 minutes at the front of the line, face-up in Spotlight where people pick you. {tier === "PRO" ? "" : "Your free weekly Boost is sitting there unused."} {tier === "PRO" ? "Pro: 3 Boosts a day." : "Pro gets 3 a day."}</p>
                        {boost.active ? (
                          <p className="mt-2 inline-flex rounded-full bg-[#EAF7DC] px-3 py-1.5 text-sm font-bold text-[#067647]" aria-live="polite">Boost on · {boostMinsLeft} min left</p>
                        ) : (
                          <button onClick={() => { if (boost.canBoost) { socket?.emit(EVENTS.boostActivate, { profile: profileRef.current }); startChat(); } else setModal("pro"); }}
                            className="mt-2.5 min-h-11 rounded-full bg-[#1B1235] px-5 text-sm font-extrabold text-white">
                            {boost.canBoost ? "Boost me + start" : "Boost with Pro"}
                          </button>
                        )}
                        {boost.reason && !boost.active && <p className="mt-1.5 text-xs font-medium text-[#6E6785]">{boost.reason}</p>}
                      </div>
                    </div>
                    {spotlight.length === 0 ? (<p className="mt-3 border-t border-[#F5EDD8] pt-3 text-sm font-semibold text-[#57506E]">Spotlight is empty. Be the first face people pick.</p>) : (
                      <div className="mt-3 border-t border-[#F5EDD8] pt-3">
                        <p className="text-xs font-extrabold uppercase tracking-wide text-[#4520C8]">Spotlight — boosted now</p>
                        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                          {spotlight.map((person) => (
                            <div key={person.actorId} className="w-36 shrink-0 rounded-2xl border border-[#EDE3D0] bg-[#FFFCF4] p-3">
                              <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] font-extrabold text-white">{person.alias.slice(0, 1).toUpperCase()}</span>
                              <p className="mt-1.5 truncate text-sm font-bold text-[#1B1235]">{person.alias}</p>
                              <p className="truncate text-xs text-[#6E6785]">{[person.city, person.country].filter(Boolean).join(", ") || "Somewhere"}</p>
                              <button onClick={() => socket?.emit(EVENTS.spotlightInvite, { targetActorId: person.actorId })}
                                className="mt-2 min-h-10 w-full rounded-full bg-[#5A32F4] text-sm font-bold text-white">Say hi</button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </section>

                  <section aria-label="People you met today" className="rounded-3xl border border-[#EDE3D0] bg-white p-4 shadow-[0_2px_10px_rgba(27,18,53,0.06)]">
                    <div className="flex items-start gap-3">
                      <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EDE8FF] text-lg font-extrabold text-[#4520C8]">↩</span>
                      <div className="min-w-0 flex-1">
                        <h2 className="font-extrabold text-[#1B1235]">That chat doesn't have to be over</h2>
                        {reconnect.count === 0 ? (
                          <p className="mt-0.5 text-sm leading-relaxed text-[#57506E]">People you met in the last 24 hours land here. One tap asks them back — before they forget you.</p>
                        ) : tier !== "PRO" ? (
                          <>
                            <p className="mt-0.5 text-sm leading-relaxed text-[#57506E]"><strong className="text-[#1B1235]">{reconnect.count} {reconnect.count === 1 ? "person" : "people"}</strong> from today. The window closes in 24 hours — Pro asks them back, they say yes or pass.</p>
                            <button onClick={() => setModal("pro")} className="mt-2.5 min-h-11 rounded-full bg-[#FDBA2D] px-5 text-sm font-extrabold text-[#1B1235]">Reconnect with Pro</button>
                          </>
                        ) : (
                          <div className="mt-2 space-y-2">
                            {reconnect.people.map((person) => (
                              <div key={person.actorId} className="flex items-center gap-2.5 rounded-2xl border border-[#EDE3D0] bg-[#FFFCF4] p-2.5">
                                <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-sm font-extrabold text-white">{person.alias.slice(0, 1).toUpperCase()}</span>
                                <span className="min-w-0 flex-1">
                                  <span className="flex items-center gap-1.5 truncate text-sm font-bold text-[#1B1235]">{person.alias}
                                    {person.isBot && <span className="shrink-0 rounded-full bg-[#EDE8FF] px-1.5 py-0.5 text-[9px] font-bold text-[#4520C8] ring-1 ring-[#D9CFFF]">✦ AI companion</span>}
                                  </span>
                                  <span className="block truncate text-xs text-[#6E6785]">{person.online ? "Online now" : "Offline"} · {[person.city, person.country].filter(Boolean).join(", ") || "Somewhere"}</span>
                                </span>
                                <button onClick={() => socket?.emit(EVENTS.reconnectRequest, { targetActorId: person.actorId })}
                                  className="min-h-10 shrink-0 rounded-full bg-[#5A32F4] px-3.5 text-sm font-bold text-white">Chat again</button>
                              </div>
                            ))}
                          </div>
                        )}
                        <button onClick={() => socket?.emit(EVENTS.reconnectList)} className="mt-2 min-h-9 text-xs font-bold text-[#4520C8]">Refresh list</button>
                      </div>
                    </div>
                  </section>
                </div>
              </section>

              <section aria-hidden className="vb-rise vb-rise-2 relative mx-auto w-full max-w-[440px] lg:max-w-none">
                <div className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(closest-side,rgba(139,108,255,0.20),transparent)]" />
                <div className="relative rotate-[-1deg] rounded-[28px] border border-[#EDE3D0] bg-white p-4 shadow-[0_24px_60px_rgba(27,18,53,0.14)] sm:p-5">
                  <div className="flex items-center gap-3 border-b border-[#F5EDD8] pb-3.5">
                    <span className="relative shrink-0">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(135deg,#5A32F4,#4520C8)] font-extrabold text-white ring-2 ring-[#FFE3E3]">A</span>
                      <span className="absolute -bottom-0.5 -end-0.5 h-3.5 w-3.5 rounded-full bg-[#067647] ring-2 ring-white" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-[#1B1235]">AmberFox24</span>
                      <span className="block text-xs font-medium text-[#067647]">London · online now</span>
                    </span>
                    <span className="rounded-full bg-[#EAF7DC] px-3 py-1.5 text-xs font-bold text-[#067647]">Friends ✓</span>
                  </div>
                  <div className="space-y-2.5 py-4">
                    <p className="max-w-[78%] rounded-2xl rounded-es-md border border-[#F5EDD8] bg-white px-3.5 py-2.5 text-[15px] leading-relaxed text-[#1B1235] shadow-sm">Hey! First time here — where are you chatting from?</p>
                    <p className="ms-auto w-fit max-w-[78%] rounded-2xl rounded-ee-md bg-[linear-gradient(135deg,#4520C8,#5A32F4)] px-3.5 py-2.5 text-[15px] leading-relaxed text-white shadow-sm">Toronto. You?</p>
                    <p className="max-w-[78%] rounded-2xl rounded-es-md border border-[#F5EDD8] bg-white px-3.5 py-2.5 text-[15px] leading-relaxed text-[#1B1235] shadow-sm">London 😊 Add me as a friend so we don&apos;t lose this chat?</p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="flex items-center gap-1 rounded-full border border-[#F5EDD8] bg-[#FFFCF4] px-3 py-2">
                        <span className="vb-dot h-1.5 w-1.5 rounded-full bg-[#6E6785]" />
                        <span className="vb-dot vb-dot-2 h-1.5 w-1.5 rounded-full bg-[#6E6785]" />
                        <span className="vb-dot vb-dot-3 h-1.5 w-1.5 rounded-full bg-[#6E6785]" />
                      </span>
                      <span className="text-xs font-medium text-[#6E6785]">typing…</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-11 flex-1 items-center rounded-full border border-[#E4DCCB] bg-[#FFFCF4] px-4 text-sm text-[#6E6785]">Type a message…</span>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-white shadow-[0_8px_20px_rgba(90,50,244,0.4)]">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M4 12 20 4l-4.5 16-3.2-6.8L4 12Z" fill="currentColor" /></svg>
                    </span>
                  </div>
                </div>
                <div className="absolute -bottom-5 start-2 flex items-center gap-2 rounded-2xl border border-[#EDE3D0] bg-white px-3.5 py-2.5 shadow-[0_16px_40px_rgba(27,18,53,0.14)] sm:-start-4">
                  <LogoMark size={28} />
                  <span className="text-[13px] font-bold leading-tight text-[#1B1235]">Stranger today,<br /><span className="font-semibold text-[#57506E]">friend tomorrow</span></span>
                </div>
              </section>
            </div>
          </main>
        )}
      </div>

      {status !== "idle" && (
        <nav aria-label="Match actions" className="flex shrink-0 items-center gap-2 border-t border-[#EDE3D0] bg-white px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} aria-label={t.matchControls}
            className="min-h-12 min-w-12 rounded-full border border-[#E4DCCB] bg-white text-base text-[#1B1235]">☰</button>
          {status === "matched" ? (
            <button onClick={skip} className="min-h-12 flex-1 rounded-full bg-[#C8F04B] font-bold text-[#1B1235] shadow-[0_6px_0_#4520C8] active:translate-y-1 active:shadow-[0_2px_0_#4520C8]">{t.skip}</button>
          ) : (
            <>
              <span className="flex-1 text-center text-sm font-semibold text-[#57506E]" aria-live="polite">{t.finding}</span>
              {!boost.active && (
                <div className="mx-auto mt-6 max-w-sm rounded-3xl border border-[#EDE3D0] bg-white p-4 text-start shadow-sm">
                  <p className="text-sm font-extrabold text-[#1B1235]">Still in line?</p>
                  <p className="mt-1 text-sm text-[#57506E]">Boost jumps you to the front for 15 minutes and puts your card in Spotlight. Waiting is free. Being first is Pro.</p>
                  <button onClick={() => { if (boost.canBoost) { socket?.emit(EVENTS.boostActivate, { profile: profileRef.current }); startChat(); } else setModal("pro"); }}
                    className="mt-2.5 min-h-11 rounded-full bg-[#1B1235] px-5 text-sm font-extrabold text-white">{boost.canBoost ? "Boost me" : "Get Pro and boost"}</button>
                </div>
              )}
              {boost.active && <p className="mx-auto mt-6 w-fit rounded-full bg-[#EAF7DC] px-3 py-1.5 text-sm font-bold text-[#067647]">Boost on · {boostMinsLeft} min left · matched first</p>}
              <button onClick={stopSearching} className="min-h-12 rounded-full border border-[#E4DCCB] bg-white px-5 text-sm font-bold text-[#1B1235]">{t.stop}</button>
            </>
          )}
          <button onClick={() => setModal("filters")} aria-label={t.filters}
            className="min-h-12 rounded-full border border-[#E4DCCB] bg-white px-4 text-sm font-semibold text-[#1B1235]">{t.filters}</button>
        </nav>
      )}

      {status === "idle" && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#EDE3D0] bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:hidden">
          <button onClick={startChat}
            className="min-h-[56px] w-full rounded-full bg-[linear-gradient(135deg,#4520C8,#5A32F4)] text-[17px] font-extrabold text-white shadow-[0_12px_30px_rgba(90,50,244,0.42)]">
            {!socket ? "Connecting…" : ageVerified ? (queueMode === "rooms" ? "Find a room" : "Start chatting") : "I'm 18+ — Start chatting"}
          </button>
        </div>
      )}
      {!partner && !group && <InstallPrompt />}
      <div aria-live="polite" className="fixed bottom-20 lg:bottom-6 start-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none px-3 w-full max-w-md">
        {toasts.map((toast) => (
          <p key={toast.id} role="status" className="vb-toast rounded-full bg-[#1B1235] px-4 py-2.5 text-center text-sm font-medium text-white shadow-2xl">
            {toast.text}
          </p>
        ))}
      </div>

      {ageVerified === false && (
        <AgeGateModal t={t}
          onVerified={(age) => {
            window.localStorage.setItem("vibebridge_age_verified", String(Date.now()));
            setAgeVerified(true);
            setProfile((prev) => ({ ...prev, age: Math.min(99, age) }));
            setPendingStart(true);
          }}
          onBlocked={() => setAgeBlocked(true)} />
      )}
      {modal === "filters" && (
        <FiltersModal filters={filters} tier={tier} onChange={setFilters} onClose={() => setModal(null)} />
      )}
      {modal === "friends" && (
        <FriendsDrawer friends={friends} requests={requests} myActorId={actorId}
          onOpen={openFriend} onRespond={respondFriend} onClose={() => setModal(null)} />
      )}
      {modal === "pro" && (
        <ProModal tier={tier} busy={busy} onUpgrade={upgradePro} onDowngrade={downgradePro} onClose={() => setModal(null)} />
      )}
      {modal === "account" && (
        <AccountModal signedIn={signedIn} email={email} busy={busy} error={accountError}
          onSubmit={submitAccount} onDemo={demoAccount} onClose={() => setModal(null)} />
      )}
          <nav aria-label="Ways to chat" className="relative z-10 mx-auto flex max-w-5xl flex-wrap justify-center gap-x-5 gap-y-2 px-4 pb-24 pt-2 text-sm lg:pb-8">
        <a href="/omegle-alternative" className="text-[#57506E] hover:underline">Omegle alternative – free random chat, no sign-up</a>
        <a href="/no-signup-chat" className="text-[#57506E] hover:underline">Chat with strangers, no sign-up</a>
        <a href="/text-chat" className="text-[#57506E] hover:underline">Text chat with strangers, camera off</a>
        <a href="/random-video-chat" className="text-[#57506E] hover:underline">Random video chat with strangers</a>
        <a href="/chat-rooms" className="text-[#57506E] hover:underline">Anonymous chat rooms, no registration</a>
        <a href="/meetme-alternative" className="text-[#57506E] hover:underline">MeetMe alternative – chat with new people</a>
        <a href="/chat-when-bored" className="text-[#57506E] hover:underline">Chat when bored – talk to someone new</a>
      </nav>
    </div>
  );
}
