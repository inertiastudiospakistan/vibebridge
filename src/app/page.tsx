"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import Header, { LogoMark } from "@/components/Header";
import Sidebar, { type ChatStatus } from "@/components/Sidebar";
import ChatStage from "@/components/ChatStage";
import { AccountModal, AgeGateModal, FiltersModal, FriendsDrawer, ProModal } from "@/components/Modals";
import { PK_CITIES, STRINGS, type Lang } from "@/components/i18n";
import { useWebRTC } from "@/components/useWebRTC";
import { EVENTS } from "@/lib/events";
import { validateUpload } from "@/lib/uploads";
import {
  COUNTRIES, DEFAULT_FILTERS, DEFAULT_PROFILE,
  type ChatMessage, type Filters, type FriendRequestSummary, type FriendSummary,
  type Gender, type Profile, type PublicPartner, type Tier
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
  const [matchKind, setMatchKind] = useState<"stranger" | "friend" | null>(null);
  const [partner, setPartner] = useState<PublicPartner | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState(false);
  const [queuePosition, setQueuePosition] = useState(0);
  const [widenStage, setWidenStage] = useState(0);
  const [friends, setFriends] = useState<FriendSummary[]>([]);
  const [requests, setRequests] = useState<FriendRequestSummary[]>([]);
  const [friendState, setFriendState] = useState<"none" | "requested" | "friends">("none");
  const [modal, setModal] = useState<Modal>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: number; text: string }>>([]);
  const [recording, setRecording] = useState(false);
  const [chatMuted, setChatMuted] = useState(false);
  const [lang, setLang] = useState<Lang>("en");
  const [dataSaver, setDataSaver] = useState(false);
  const [ageVerified, setAgeVerified] = useState<boolean | null>(null);
  const [ageBlocked, setAgeBlocked] = useState(false);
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
    setAgeVerified(window.localStorage.getItem("vibebridge_age_verified") === "1");
    const savedLang = window.localStorage.getItem("vibebridge_lang");
    if (savedLang === "en" || savedLang === "roman" || savedLang === "ur") setLang(savedLang);
    const nav = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } };
    setDataSaver(window.localStorage.getItem("vibebridge_data_saver") === "1" || Boolean(nav.connection?.saveData) || nav.connection?.effectiveType === "2g" || nav.connection?.effectiveType === "slow-2g");
    window.localStorage.removeItem("vibebridge_token");
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang === "ur" ? "ur" : "en";
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
    window.localStorage.setItem("vibebridge_lang", lang);
  }, [lang]);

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
      setProfile(session.profile);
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
      nextSocket.on(EVENTS.queueWaiting, (payload: { position: number; widenStage: number }) => {
        setStatus((current) => (current === "matched" ? current : "waiting"));
        setQueuePosition(payload.position);
        setWidenStage(payload.widenStage);
      });
      nextSocket.on(EVENTS.matchFound, (payload: {
        roomId: string; kind: "stranger" | "friend"; partner: PublicPartner;
        history: ChatMessage[]; iceServers?: typeof iceServers;
      }) => {
        setRoomId(payload.roomId);
        setMatchKind(payload.kind);
        setPartner(payload.partner);
        setMessages(payload.history ?? []);
        setStatus("matched");
        setTyping(false);
        setFriendState(payload.kind === "friend" ? "friends" : "none");
        if (payload.iceServers?.length) setIceServers(payload.iceServers);
        setModal(null);
        setSidebarOpen(false);
      });
      nextSocket.on(EVENTS.matchEnded, (payload: { roomId: string | null; reason: string }) => {
        if (payload.roomId && roomRef.current && payload.roomId !== roomRef.current) return;
        setPartner(null);
        setRoomId(null);
        setMatchKind(null);
        setMessages([]);
        setTyping(false);
        setRecording(false);
        setChatMuted(false);
        setFriendState("none");
        setStatus((current) => (payload.reason === "skip" ? "waiting" : current === "waiting" ? "waiting" : "idle"));
        if (payload.reason !== "skip") flashNotice("Chat ended");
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
      nextSocket.on(EVENTS.chatTypingRelay, (payload: { typing: boolean }) => setTyping(payload.typing));
      nextSocket.on(EVENTS.chatReadRelay, () => {
        setMessages((prev) => prev.map((m) => (m.senderActorId === session.actorId ? { ...m, status: "read" as const } : m)));
      });
      nextSocket.on(EVENTS.chatError, (payload: { message: string }) => flashNotice(payload.message));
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

  const startChat = useCallback(() => {
    if (!socket) return;
    if (!ageVerified) { flashNotice(t.ageGateBody); return; }
    setMessages([]);
    setStatus("waiting");
    socket.emit(EVENTS.queueJoin, { profile: profileRef.current, filters: filtersRef.current });
  }, [socket, ageVerified, flashNotice, t]);

  const skip = useCallback(() => {
    if (!socket) return;
    webrtc.cleanupCall();
    setStatus("waiting");
    setMessages([]);
    socket.emit(EVENTS.matchSkip, { profile: profileRef.current, filters: filtersRef.current });
  }, [socket, webrtc]);

  const stopSearching = useCallback(() => {
    socket?.emit(EVENTS.queueLeave);
    setStatus("idle");
  }, [socket]);

  const sendText = useCallback((text: string, replyToMessageId?: string) => {
    if (!socket || !roomRef.current) return;
    const clientMsgId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
    const replied = replyToMessageId ? messages.find((m) => m.id === replyToMessageId) : undefined;
    setMessages((prev) => [...prev, {
      id: clientMsgId, clientMsgId, roomId: roomRef.current!, conversationId: "",
      senderActorId: actorId, type: "text", text, imageUrl: null,
      replyTo: replied ? { messageId: replied.id, senderActorId: replied.senderActorId, snippet: replied.text ?? "…", deleted: Boolean(replied.deletedAt) } : null,
      createdAt: new Date().toISOString(), status: "sending"
    }]);
    socket.emit(EVENTS.chatSend, { roomId: roomRef.current, text, type: "text", clientMsgId, replyToMessageId });
  }, [socket, actorId, messages]);

  const sendTyping = useCallback((isTyping: boolean) => {
    if (!socket || !roomRef.current) return;
    socket.emit(EVENTS.chatTyping, { roomId: roomRef.current, typing: isTyping });
  }, [socket]);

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
    a.href = url; a.download = "vibebridge-chat.txt"; a.click();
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

  const upgradePro = useCallback(async () => {
    setBusy(true);
    try {
      const response = await fetch("/api/billing/checkout", { method: "POST", credentials: "same-origin" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout failed");
      if (data.mode === "stripe" && data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setTier("PRO");
      flashNotice("Pro enabled — priority matching and 15MB photos are active.");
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
      <div className="h-dvh flex items-center justify-center bg-[#F6F5FB] text-[#14122B] p-6 text-center">
        <div>
          <p className="text-2xl font-bold">VibeBridge</p>
          <p className="mt-3 text-[#5B5878]">{t.under18}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh flex flex-col bg-[#F6F5FB] text-[#14122B]">
      <Header
        signedIn={signedIn}
        tier={tier}
        friendBadge={incomingRequests}
        lang={lang}
        dataSaver={dataSaver}
        onLangChange={setLang}
        onDataSaverChange={(value) => { setDataSaver(value); window.localStorage.setItem("vibebridge_data_saver", value ? "1" : "0"); }}
        onFilters={() => setModal("filters")}
        onFriends={() => { socket?.emit(EVENTS.friendsList); setModal("friends"); }}
        onPro={() => setModal("pro")}
        onAccount={() => setModal("account")}
      />
      <div className="relative flex min-h-0 flex-1">
        {sidebarOpen && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-[rgba(20,18,43,0.45)]" onClick={() => setSidebarOpen(false)} aria-hidden />
            <div className="absolute inset-y-0 start-0 shadow-2xl">
              <Sidebar
                open status={status} profile={profile} filters={filters} partner={partner}
              matchKind={matchKind} queuePosition={queuePosition} widenStage={widenStage}
              lang={lang} dataSaver={dataSaver}
              onDataSaverChange={(value) => { setDataSaver(value); window.localStorage.setItem("vibebridge_data_saver", value ? "1" : "0"); }}
              onClose={() => setSidebarOpen(false)}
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
        />
          </>
        ) : status === "waiting" ? (
          <main className="flex flex-1 items-center justify-center overflow-y-auto px-4 py-10">
            <div className="vb-rise w-full max-w-md text-center">
              <div className="relative mx-auto flex h-40 w-40 items-center justify-center" aria-hidden>
                <span className="vb-ring absolute inset-0 rounded-full border-2 border-[#C9BFF2]" />
                <span className="vb-ring vb-ring-2 absolute inset-0 rounded-full border-2 border-[#C9BFF2]" />
                <span className="vb-ring vb-ring-3 absolute inset-0 rounded-full border-2 border-[#C9BFF2]" />
                <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] text-2xl font-extrabold text-white shadow-[0_14px_34px_rgba(109,74,255,0.4)]">
                  {(profile.alias || "V").slice(0, 1).toUpperCase()}
                </span>
                <span className="absolute end-2 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,#FF6B6B,#FFB84D)] text-xs font-extrabold text-white ring-4 ring-[#F6F5FB]">?</span>
                <span className="absolute bottom-3 start-2 flex h-9 w-9 items-center justify-center rounded-full bg-[linear-gradient(135deg,#0FBF8F,#2EE6C8)] text-xs font-extrabold text-white ring-4 ring-[#F6F5FB]">?</span>
              </div>
              <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-[#14122B]">{t.finding}</h1>
              <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-[#5B5878]" aria-live="polite">
                Queue position {queuePosition || 1}
                {filters.smartWiden && widenStage > 0
                  ? " — filters widened so you match faster."
                  : " — hang tight, this usually takes a few seconds."}
              </p>
              <button onClick={stopSearching}
                className="mt-7 min-h-[52px] rounded-full border border-[#E3DEF5] bg-white px-8 font-bold text-[#14122B] shadow-sm hover:border-[#C9BFF2]">
                {t.stop}
              </button>
              <p className="mt-5 text-xs font-medium text-[#8A87A6]">18+ moderated · Skip anytime · Report &amp; block in one tap</p>
            </div>
          </main>
        ) : (
          <main className="flex-1 overflow-y-auto">
            <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 pb-16 pt-8 sm:px-6 lg:min-h-full lg:grid-cols-[1.05fr_0.95fr] lg:gap-14 lg:py-12">
              <section className="max-w-xl">
                <p className="vb-rise inline-flex items-center gap-2 rounded-full border border-[#E3DEF5] bg-white px-3 py-1.5 text-xs font-bold text-[#5A38E0]">
                  <span aria-hidden className="h-2 w-2 rounded-full bg-[#0FBF8F]" />
                  Free random chat · No sign-up
                </p>
                <h1 className="vb-rise vb-rise-1 mt-5 text-[42px] font-extrabold leading-[1.04] tracking-tight text-[#14122B] sm:text-6xl">
                  Someone new is one tap away.
                </h1>
                <p className="vb-rise vb-rise-2 mt-4 text-[17px] leading-relaxed text-[#5B5878]">
                  Meet a stranger, talk like friends. Skip anytime — and when a conversation clicks, add them and keep it.
                </p>

                <div className="vb-rise vb-rise-3 mt-7 rounded-3xl border border-[#E9E4F8] bg-white p-4 shadow-[0_2px_10px_rgba(20,18,43,0.06),0_16px_44px_rgba(20,18,43,0.08)] sm:p-5">
                  <div className="flex items-center gap-3">
                    <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] text-lg font-extrabold text-white">
                      {(profile.alias || "V").slice(0, 1).toUpperCase()}
                    </span>
                    <div className="min-w-0 flex-1">
                      <label className="sr-only" htmlFor="hero-alias">Display name</label>
                      <input id="hero-alias" value={profile.alias} maxLength={32}
                        onChange={(e) => setProfile({ ...profile, alias: e.target.value })}
                        className="w-full min-w-0 bg-transparent text-[17px] font-bold text-[#14122B]" />
                      <p className="text-xs font-medium text-[#8A87A6]">This is how strangers see you</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <label className="sr-only" htmlFor="hero-age">Your age</label>
                      <input id="hero-age" type="number" min={18} max={99} value={profile.age}
                        onChange={(e) => setProfile({ ...profile, age: Math.max(18, Math.min(99, Number(e.target.value) || 21)) })}
                        className="min-h-11 w-[68px] rounded-xl border border-[#E3DEF5] bg-[#FBFAFF] px-2 text-center text-base font-semibold text-[#14122B] sm:text-sm" />
                      <span className="text-xs font-medium text-[#8A87A6]">yrs</span>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5 sm:gap-2" role="group" aria-label="Your gender">
                    {([["ANY", "Any"], ["MALE", "Male"], ["FEMALE", "Female"], ["NON_BINARY", "Non-binary"]] as Array<[Gender, string]>).map(([value, label]) => (
                      <button key={value} onClick={() => setProfile({ ...profile, gender: value })}
                        aria-pressed={profile.gender === value}
                        className={`min-h-11 whitespace-nowrap rounded-full px-3 text-[13px] font-semibold sm:px-3.5 sm:text-sm ${profile.gender === value ? "bg-[#14122B] text-white" : "border border-[#E3DEF5] bg-white text-[#5B5878] hover:border-[#C9BFF2]"}`}>
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div>
                      <label className="sr-only" htmlFor="hero-country">Country</label>
                      <select id="hero-country" value={profile.country}
                        onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                        className="min-h-11 w-full rounded-xl border border-[#E3DEF5] bg-[#FBFAFF] px-3 text-base text-[#14122B] sm:text-sm">
                        {COUNTRIES.map((country) => (
                          <option key={country || "any"} value={country}>{country || "Anywhere"}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="sr-only" htmlFor="hero-city">City (approximate region only)</label>
                      <input id="hero-city" value={profile.city} maxLength={64} placeholder="City (optional)" list="pk-cities-hero"
                        onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                        className="min-h-11 w-full rounded-xl border border-[#E3DEF5] bg-[#FBFAFF] px-3 text-base text-[#14122B] placeholder:text-[#8A87A6] sm:text-sm" />
                      <datalist id="pk-cities-hero">{PK_CITIES.map((city) => <option key={city} value={city} />)}</datalist>
                    </div>
                  </div>

                  <button onClick={startChat}
                    className="mt-4 min-h-[60px] w-full rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] text-[17px] font-extrabold text-white shadow-[0_12px_30px_rgba(109,74,255,0.42)] hover:brightness-110">
                    {t.startChat}
                  </button>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button onClick={() => setModal("filters")}
                      className="min-h-11 whitespace-nowrap rounded-full px-2 text-sm font-bold text-[#5A38E0] hover:bg-[#F1EFFA]">
                      Match preferences
                    </button>
                    <button onClick={() => setSidebarOpen(true)}
                      className="min-h-11 whitespace-nowrap rounded-full px-2 text-sm font-semibold text-[#5B5878] hover:bg-[#F1EFFA] lg:hidden">
                      Profile
                    </button>
                    <span className="hidden text-xs font-medium text-[#8A87A6] sm:block">
                      Ages {filters.minAge}–{filters.maxAge}{filters.country ? ` · ${filters.country}` : ""}
                    </span>
                  </div>
                </div>

                <ul className="vb-rise vb-rise-4 mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] font-semibold text-[#5B5878]">
                  <li className="flex items-center gap-1.5"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E4F7F0] text-[11px] text-[#067A5B]">✓</span>18+ moderated</li>
                  <li className="flex items-center gap-1.5"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E4F7F0] text-[11px] text-[#067A5B]">✓</span>No sign-up needed</li>
                  <li className="flex items-center gap-1.5"><span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full bg-[#E4F7F0] text-[11px] text-[#067A5B]">✓</span>Skip anytime</li>
                </ul>
                <p className="mt-3 text-xs leading-relaxed text-[#8A87A6]">{t.adultNotice}</p>
              </section>

              <section aria-hidden className="vb-rise vb-rise-2 relative mx-auto w-full max-w-[440px] lg:max-w-none">
                <div className="absolute -inset-6 rounded-[40px] bg-[radial-gradient(closest-side,rgba(139,108,255,0.20),transparent)]" />
                <div className="relative rotate-[-1deg] rounded-[28px] border border-[#E9E4F8] bg-white p-4 shadow-[0_24px_60px_rgba(20,18,43,0.14)] sm:p-5">
                  <div className="flex items-center gap-3 border-b border-[#F1EFFA] pb-3.5">
                    <span className="relative shrink-0">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[linear-gradient(135deg,#FF6B6B,#FFB84D)] font-extrabold text-white ring-2 ring-[#FFE3E3]">A</span>
                      <span className="absolute -bottom-0.5 -end-0.5 h-3.5 w-3.5 rounded-full bg-[#0FBF8F] ring-2 ring-white" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-[#14122B]">AmberFox24</span>
                      <span className="block text-xs font-medium text-[#067A5B]">Lahore · online now</span>
                    </span>
                    <span className="rounded-full bg-[#E4F7F0] px-3 py-1.5 text-xs font-bold text-[#067A5B]">Friends ✓</span>
                  </div>
                  <div className="space-y-2.5 py-4">
                    <p className="max-w-[78%] rounded-2xl rounded-es-md border border-[#EDEAF9] bg-white px-3.5 py-2.5 text-[15px] leading-relaxed text-[#14122B] shadow-sm">Hey! First time here — where are you chatting from?</p>
                    <p className="ms-auto w-fit max-w-[78%] rounded-2xl rounded-ee-md bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] px-3.5 py-2.5 text-[15px] leading-relaxed text-white shadow-sm">Bahawalpur. You?</p>
                    <p className="max-w-[78%] rounded-2xl rounded-es-md border border-[#EDEAF9] bg-white px-3.5 py-2.5 text-[15px] leading-relaxed text-[#14122B] shadow-sm">Lahore 😊 Add me as a friend so we don&apos;t lose this chat?</p>
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="flex items-center gap-1 rounded-full border border-[#EDEAF9] bg-[#FBFAFF] px-3 py-2">
                        <span className="vb-dot h-1.5 w-1.5 rounded-full bg-[#8A87A6]" />
                        <span className="vb-dot vb-dot-2 h-1.5 w-1.5 rounded-full bg-[#8A87A6]" />
                        <span className="vb-dot vb-dot-3 h-1.5 w-1.5 rounded-full bg-[#8A87A6]" />
                      </span>
                      <span className="text-xs font-medium text-[#8A87A6]">typing…</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="flex h-11 flex-1 items-center rounded-full border border-[#E3DEF5] bg-[#FBFAFF] px-4 text-sm text-[#8A87A6]">Type a message…</span>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#5A38E0,#8B6CFF)] text-white shadow-[0_8px_20px_rgba(109,74,255,0.4)]">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M4 12 20 4l-4.5 16-3.2-6.8L4 12Z" fill="currentColor" /></svg>
                    </span>
                  </div>
                </div>
                <div className="absolute -bottom-5 start-2 flex items-center gap-2 rounded-2xl border border-[#E9E4F8] bg-white px-3.5 py-2.5 shadow-[0_16px_40px_rgba(20,18,43,0.14)] sm:-start-4">
                  <LogoMark size={28} />
                  <span className="text-[13px] font-bold leading-tight text-[#14122B]">Stranger today,<br /><span className="font-semibold text-[#5B5878]">friend tomorrow</span></span>
                </div>
              </section>
            </div>
          </main>
        )}
      </div>

      {status !== "idle" && (
        <nav aria-label="Match actions" className="flex shrink-0 items-center gap-2 border-t border-[#E9E4F8] bg-white px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 lg:hidden">
          <button onClick={() => setSidebarOpen(true)} aria-label={t.matchControls}
            className="min-h-12 min-w-12 rounded-full border border-[#E3DEF5] bg-white text-base text-[#14122B]">☰</button>
          {status === "matched" ? (
            <button onClick={skip} className="min-h-12 flex-1 rounded-full bg-[#FF6B6B] font-bold text-white shadow-[0_10px_24px_rgba(255,107,107,0.35)]">{t.skip}</button>
          ) : (
            <>
              <span className="flex-1 text-center text-sm font-semibold text-[#5B5878]" aria-live="polite">{t.finding}</span>
              <button onClick={stopSearching} className="min-h-12 rounded-full border border-[#E3DEF5] bg-white px-5 text-sm font-bold text-[#14122B]">{t.stop}</button>
            </>
          )}
          <button onClick={() => setModal("filters")} aria-label={t.filters}
            className="min-h-12 rounded-full border border-[#E3DEF5] bg-white px-4 text-sm font-semibold text-[#14122B]">{t.filters}</button>
        </nav>
      )}

      <div aria-live="polite" className="fixed bottom-20 lg:bottom-6 start-1/2 -translate-x-1/2 z-50 flex flex-col items-center gap-2 pointer-events-none px-3 w-full max-w-md">
        {toasts.map((toast) => (
          <p key={toast.id} role="status" className="vb-toast rounded-full bg-[#14122B] px-4 py-2.5 text-center text-sm font-medium text-white shadow-2xl">
            {toast.text}
          </p>
        ))}
      </div>

      {ageVerified === false && (
        <AgeGateModal t={t}
          onVerified={(age) => {
            window.localStorage.setItem("vibebridge_age_verified", "1");
            setAgeVerified(true);
            setProfile((prev) => ({ ...prev, age: Math.min(99, age) }));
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
    </div>
  );
}
