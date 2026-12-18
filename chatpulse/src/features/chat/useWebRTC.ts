import { useCallback, useEffect, useRef, useState } from "react";
import { socketService } from "./services/socket.service";
import { User } from "../../types/types";

export type CallStatus = "idle" | "calling" | "incoming" | "connected";

export interface ActiveCallInfo {
  peerId: string;
  peerName: string;
  peerAvatar: string;
  conversationId: string;
  callType: "voice" | "video";
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

function getIceServers(): RTCIceServer[] {
  const raw = import.meta.env.VITE_ICE_SERVERS as string | undefined;
  if (!raw?.trim()) return DEFAULT_ICE_SERVERS;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : DEFAULT_ICE_SERVERS;
  } catch {
    return DEFAULT_ICE_SERVERS;
  }
}

export function useWebRTC(currentUser: User | null) {
  const [callStatus, setCallStatus] = useState<CallStatus>("idle");
  const [activeCall, setActiveCall] = useState<ActiveCallInfo | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [duration, setDuration] = useState(0);
  const [callError, setCallError] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const activeCallRef = useRef<ActiveCallInfo | null>(null);
  const callStatusRef = useRef<CallStatus>("idle");
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  activeCallRef.current = activeCall;
  callStatusRef.current = callStatus;

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    pendingCandidatesRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setActiveCall(null);
    setCallStatus("idle");
    setIsMuted(false);
    setIsCameraOff(false);
    setDuration(0);
  }, []);

  const createPeerConnection = useCallback(
    (peerId: string, conversationId: string, stream: MediaStream) => {
      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const remote = new MediaStream();
      setRemoteStream(remote);

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remote.addTrack(track);
        });
        setRemoteStream(new MediaStream(remote.getTracks()));
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socketService.sendIceCandidate(
            peerId,
            conversationId,
            event.candidate.toJSON(),
          );
        }
      };

      pc.onconnectionstatechange = () => {
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "disconnected" ||
          pc.connectionState === "closed"
        ) {
          cleanup();
        }
      };

      pcRef.current = pc;
      return pc;
    },
    [cleanup],
  );

  const flushPendingCandidates = useCallback(async (pc: RTCPeerConnection) => {
    const queued = [...pendingCandidatesRef.current];
    pendingCandidatesRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // Ignore stale ICE candidates
      }
    }
  }, []);

  const acquireMedia = useCallback(async (callType: "voice" | "video") => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Trình duyệt không hỗ trợ gọi thoại/video (WebRTC)");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: callType === "video",
    });
    localStreamRef.current = stream;
    setLocalStream(stream);
    return stream;
  }, []);

  const startCall = useCallback(
    async (info: ActiveCallInfo) => {
      if (!currentUser || callStatusRef.current !== "idle") return;
      setCallError(null);
      try {
        await acquireMedia(info.callType);
        setActiveCall(info);
        setCallStatus("calling");
        socketService.initiateCall({
          targetUserId: info.peerId,
          conversationId: info.conversationId,
          callType: info.callType,
          callerName: currentUser.name,
          callerAvatar: currentUser.avatar,
        });
      } catch (err) {
        cleanup();
        setCallError(
          (err as Error).message || "Không thể truy cập micro/camera",
        );
      }
    },
    [acquireMedia, cleanup, currentUser],
  );

  const acceptIncomingCall = useCallback(async () => {
    const call = activeCallRef.current;
    if (!call || callStatusRef.current !== "incoming") return;
    setCallError(null);
    try {
      const stream = await acquireMedia(call.callType);
      createPeerConnection(call.peerId, call.conversationId, stream);
      setCallStatus("connected");
      socketService.acceptCall(call.peerId, call.conversationId);
    } catch (err) {
      socketService.rejectCall(call.peerId, call.conversationId, "media-error");
      cleanup();
      setCallError(
        (err as Error).message || "Không thể truy cập micro/camera",
      );
    }
  }, [acquireMedia, cleanup, createPeerConnection]);

  const rejectIncomingCall = useCallback(() => {
    const call = activeCallRef.current;
    if (call) {
      socketService.rejectCall(call.peerId, call.conversationId, "declined");
    }
    cleanup();
  }, [cleanup]);

  const endCall = useCallback(() => {
    const call = activeCallRef.current;
    if (call) {
      socketService.endCall(call.peerId, call.conversationId);
    }
    cleanup();
  }, [cleanup]);

  const toggleMute = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextMuted = !isMuted;
    stream.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const nextOff = !isCameraOff;
    stream.getVideoTracks().forEach((track) => {
      track.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  }, [isCameraOff]);

  useEffect(() => {
    if (callStatus === "connected") {
      setDuration(0);
      timerRef.current = setInterval(() => {
        setDuration((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [callStatus]);

  useEffect(() => {
    if (!currentUser) return;

    const handleIncoming = (payload: {
      fromUserId: string;
      conversationId: string;
      callType: "voice" | "video";
      callerName?: string;
      callerAvatar?: string;
    }) => {
      if (callStatusRef.current !== "idle") {
        socketService.rejectCall(
          payload.fromUserId,
          payload.conversationId,
          "busy",
        );
        return;
      }
      setCallError(null);
      setActiveCall({
        peerId: payload.fromUserId,
        peerName: payload.callerName || "Người dùng",
        peerAvatar: payload.callerAvatar || "",
        conversationId: payload.conversationId,
        callType: payload.callType,
      });
      setCallStatus("incoming");
    };

    const handleAccepted = async (payload: {
      fromUserId: string;
      conversationId: string;
    }) => {
      const call = activeCallRef.current;
      const stream = localStreamRef.current;
      if (
        !call ||
        !stream ||
        call.peerId !== payload.fromUserId ||
        callStatusRef.current !== "calling"
      ) {
        return;
      }
      try {
        const pc = createPeerConnection(call.peerId, call.conversationId, stream);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socketService.sendCallOffer(call.peerId, call.conversationId, offer);
        setCallStatus("connected");
      } catch {
        cleanup();
      }
    };

    const handleOffer = async (payload: {
      fromUserId: string;
      conversationId: string;
      sdp: RTCSessionDescriptionInit;
    }) => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingCandidates(pc);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socketService.sendCallAnswer(
          payload.fromUserId,
          payload.conversationId,
          answer,
        );
      } catch {
        cleanup();
      }
    };

    const handleAnswer = async (payload: {
      sdp: RTCSessionDescriptionInit;
    }) => {
      const pc = pcRef.current;
      if (!pc) return;
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(payload.sdp));
        await flushPendingCandidates(pc);
      } catch {
        cleanup();
      }
    };

    const handleIceCandidate = async (payload: {
      candidate: RTCIceCandidateInit;
    }) => {
      const pc = pcRef.current;
      if (!pc || !pc.remoteDescription) {
        pendingCandidatesRef.current.push(payload.candidate);
        return;
      }
      try {
        await pc.addIceCandidate(new RTCIceCandidate(payload.candidate));
      } catch {
        // Ignore stale candidates
      }
    };

    const handleRejected = () => {
      cleanup();
    };

    const handleEnded = () => {
      cleanup();
    };

    socketService.on("call:incoming", handleIncoming);
    socketService.on("call:accepted", handleAccepted);
    socketService.on("call:offer", handleOffer);
    socketService.on("call:answer", handleAnswer);
    socketService.on("call:ice-candidate", handleIceCandidate);
    socketService.on("call:rejected", handleRejected);
    socketService.on("call:ended", handleEnded);

    return () => {
      socketService.off("call:incoming", handleIncoming);
      socketService.off("call:accepted", handleAccepted);
      socketService.off("call:offer", handleOffer);
      socketService.off("call:answer", handleAnswer);
      socketService.off("call:ice-candidate", handleIceCandidate);
      socketService.off("call:rejected", handleRejected);
      socketService.off("call:ended", handleEnded);
    };
  }, [cleanup, createPeerConnection, currentUser, flushPendingCandidates]);

  useEffect(() => () => cleanup(), [cleanup]);

  return {
    callStatus,
    activeCall,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    duration,
    callError,
    clearCallError: () => setCallError(null),
    startCall,
    acceptIncomingCall,
    rejectIncomingCall,
    endCall,
    toggleMute,
    toggleCamera,
  };
}
