"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { EVENTS } from "@/lib/events";

export type CallState = "idle" | "calling" | "incoming" | "active";

interface IceServer { urls: string | string[]; username?: string; credential?: string }

export function useWebRTC(socket: Socket | null, roomId: string | null, iceServers: IceServer[]) {
  const [callState, setCallState] = useState<CallState>("idle");
  const [incomingFrom, setIncomingFrom] = useState<string>("");
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [callError, setCallError] = useState<string>("");
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const peerRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const facingRef = useRef<"user" | "environment">("user");
  const roomRef = useRef<string | null>(roomId);
  roomRef.current = roomId;
  const iceRef = useRef<IceServer[]>(iceServers);
  iceRef.current = iceServers;

  const cleanup = useCallback(() => {
    peerRef.current?.close();
    peerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    pendingIceRef.current = [];
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setCallState("idle");
    setMuted(false);
    setCameraOff(false);
    setIncomingFrom("");
  }, []);

  const ensureStream = useCallback(async (): Promise<MediaStream> => {
    if (streamRef.current) return streamRef.current;
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facingRef.current },
      audio: true
    });
    streamRef.current = stream;
    if (localVideoRef.current) localVideoRef.current.srcObject = stream;
    return stream;
  }, []);

  const ensurePeer = useCallback(async (): Promise<RTCPeerConnection> => {
    if (peerRef.current) return peerRef.current;
    const stream = await ensureStream();
    const peer = new RTCPeerConnection({ iceServers: iceRef.current });
    peerRef.current = peer;
    stream.getTracks().forEach((track) => peer.addTrack(track, stream));
    peer.ontrack = (event) => {
      if (remoteVideoRef.current && event.streams[0]) {
        remoteVideoRef.current.srcObject = event.streams[0];
      }
    };
    peer.onicecandidate = (event) => {
      if (event.candidate && socket && roomRef.current) {
        socket.emit(EVENTS.webrtcIce, { roomId: roomRef.current, candidate: event.candidate.toJSON() });
      }
    };
    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") setCallState("active");
      if (peer.connectionState === "failed" || peer.connectionState === "disconnected") {
        setCallError("Call connection was lost.");
        cleanup();
      }
    };
    return peer;
  }, [cleanup, ensureStream, socket]);

  const flushIce = useCallback(async () => {
    const peer = peerRef.current;
    if (!peer || !peer.remoteDescription) return;
    const queued = pendingIceRef.current.splice(0);
    for (const candidate of queued) {
      try { await peer.addIceCandidate(candidate); } catch { /* stale candidate */ }
    }
  }, []);

  const startCall = useCallback(async () => {
    if (!socket || !roomRef.current) return;
    setCallError("");
    try {
      await ensureStream();
      setCallState("calling");
      socket.emit(EVENTS.callInvite, { roomId: roomRef.current });
    } catch {
      setCallError("Camera/microphone permission is needed for video calls.");
      cleanup();
    }
  }, [cleanup, ensureStream, socket]);

  const acceptCall = useCallback(async () => {
    if (!socket || !roomRef.current) return;
    setCallError("");
    try {
      await ensureStream();
      setCallState("active");
      socket.emit(EVENTS.callAccept, { roomId: roomRef.current });
    } catch {
      setCallError("Camera/microphone permission is needed for video calls.");
      socket.emit(EVENTS.callDecline, { roomId: roomRef.current });
      cleanup();
    }
  }, [cleanup, ensureStream, socket]);

  const declineCall = useCallback(() => {
    if (socket && roomRef.current) socket.emit(EVENTS.callDecline, { roomId: roomRef.current });
    cleanup();
  }, [cleanup, socket]);

  const endCall = useCallback(() => {
    if (socket && roomRef.current && callState !== "idle") {
      socket.emit(EVENTS.callEnd, { roomId: roomRef.current });
    }
    cleanup();
  }, [callState, cleanup, socket]);

  const toggleMute = useCallback(() => {
    const next = !muted;
    streamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !next; });
    setMuted(next);
  }, [muted]);

  const toggleCamera = useCallback(() => {
    const next = !cameraOff;
    streamRef.current?.getVideoTracks().forEach((track) => { track.enabled = !next; });
    setCameraOff(next);
  }, [cameraOff]);

  const switchCamera = useCallback(async () => {
    facingRef.current = facingRef.current === "user" ? "environment" : "user";
    try {
      const next = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: facingRef.current },
        audio: true
      });
      const old = streamRef.current;
      const videoTrack = next.getVideoTracks()[0];
      const sender = peerRef.current?.getSenders().find((s) => s.track?.kind === "video");
      if (sender && videoTrack) await sender.replaceTrack(videoTrack);
      streamRef.current = next;
      if (localVideoRef.current) localVideoRef.current.srcObject = next;
      old?.getTracks().forEach((track) => track.stop());
    } catch {
      setCallError("Could not switch camera on this device.");
    }
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onIncoming = (payload: { roomId: string; fromAlias?: string }) => {
      if (payload.roomId !== roomRef.current) return;
      setIncomingFrom(payload.fromAlias ?? "Your match");
      setCallState("incoming");
    };
    const onAccepted = async () => {
      try {
        const peer = await ensurePeer();
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        socket.emit(EVENTS.webrtcOffer, { roomId: roomRef.current, sdp: offer });
        setCallState("active");
      } catch {
        setCallError("Could not start the video call.");
        cleanup();
      }
    };
    const onOffer = async (payload: { sdp: RTCSessionDescriptionInit }) => {
      try {
        const peer = await ensurePeer();
        await peer.setRemoteDescription(payload.sdp);
        await flushIce();
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        socket.emit(EVENTS.webrtcAnswer, { roomId: roomRef.current, sdp: answer });
        setCallState("active");
      } catch {
        setCallError("Could not answer the video call.");
        cleanup();
      }
    };
    const onAnswer = async (payload: { sdp: RTCSessionDescriptionInit }) => {
      try {
        await peerRef.current?.setRemoteDescription(payload.sdp);
        await flushIce();
      } catch { /* duplicate answer */ }
    };
    const onIce = async (payload: { candidate: RTCIceCandidateInit }) => {
      if (!peerRef.current || !peerRef.current.remoteDescription) {
        pendingIceRef.current.push(payload.candidate);
        return;
      }
      try { await peerRef.current.addIceCandidate(payload.candidate); } catch { /* stale */ }
    };
    const onDeclined = () => { setCallError("Call declined."); cleanup(); };
    const onEnded = () => cleanup();
    const onMatchEnded = () => cleanup();

    socket.on(EVENTS.callIncoming, onIncoming);
    socket.on(EVENTS.callAccepted, onAccepted);
    socket.on(EVENTS.webrtcOffer, onOffer);
    socket.on(EVENTS.webrtcAnswer, onAnswer);
    socket.on(EVENTS.webrtcIce, onIce);
    socket.on(EVENTS.callDeclined, onDeclined);
    socket.on(EVENTS.callEnded, onEnded);
    socket.on(EVENTS.matchEnded, onMatchEnded);
    return () => {
      socket.off(EVENTS.callIncoming, onIncoming);
      socket.off(EVENTS.callAccepted, onAccepted);
      socket.off(EVENTS.webrtcOffer, onOffer);
      socket.off(EVENTS.webrtcAnswer, onAnswer);
      socket.off(EVENTS.webrtcIce, onIce);
      socket.off(EVENTS.callDeclined, onDeclined);
      socket.off(EVENTS.callEnded, onEnded);
      socket.off(EVENTS.matchEnded, onMatchEnded);
    };
  }, [cleanup, ensurePeer, flushIce, socket]);

  // Re-attach local stream when the video stage mounts after state change.
  useEffect(() => {
    if (callState !== "idle" && localVideoRef.current && streamRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
    }
  }, [callState]);

  return {
    callState, incomingFrom, muted, cameraOff, callError,
    localVideoRef, remoteVideoRef,
    startCall, acceptCall, declineCall, endCall,
    toggleMute, toggleCamera, switchCamera, cleanupCall: cleanup
  };
}
