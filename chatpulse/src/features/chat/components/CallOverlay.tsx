import React, { useEffect, useRef } from "react";
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { ActiveCallInfo, CallStatus } from "../useWebRTC";
import { getInitialsAvatar } from "../../../utils/avatarUtils";

interface CallOverlayProps {
  call: ActiveCallInfo;
  status: CallStatus;
  duration: number;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isCameraOff: boolean;
  onAccept: () => void;
  onReject: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleCamera: () => void;
}

const formatDuration = (sec: number) => {
  const mins = Math.floor(sec / 60);
  const secs = sec % 60;
  return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
};

export const CallOverlay: React.FC<CallOverlayProps> = ({
  call,
  status,
  duration,
  localStream,
  remoteStream,
  isMuted,
  isCameraOff,
  onAccept,
  onReject,
  onEnd,
  onToggleMute,
  onToggleCamera,
}) => {
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream]);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream]);

  const avatar = call.peerAvatar || getInitialsAvatar(call.peerName);
  const statusLabel =
    status === "incoming"
      ? call.callType === "video"
        ? "Cuộc gọi video đến..."
        : "Cuộc gọi thoại đến..."
      : status === "calling"
        ? "Đang đổ chuông..."
        : formatDuration(duration);

  return (
    <div className="fixed inset-0 bg-neutral-950/95 backdrop-blur-md flex flex-col items-center justify-center z-50 p-6">
      {call.callType === "voice" && (
        <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
      )}

      <div className="text-center space-y-6 max-w-lg w-full">
        {call.callType === "video" && status === "connected" ? (
          <div className="relative w-full aspect-video rounded-2xl bg-neutral-900 border border-neutral-800 overflow-hidden shadow-2xl">
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="absolute bottom-3 right-3 w-32 aspect-video rounded-xl bg-neutral-800 border border-neutral-700 object-cover shadow-lg"
            />
          </div>
        ) : (
          <div className="relative mx-auto w-24 h-24">
            <img
              src={avatar}
              alt={call.peerName}
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-2xl object-cover ring-4 ring-primary animate-pulse"
            />
            <div className="absolute -bottom-1 -right-1 w-7 h-7 bg-primary rounded-full flex items-center justify-center border-4 border-neutral-950">
              {call.callType === "video" ? (
                <Video size={12} className="text-white" />
              ) : (
                <Phone size={12} className="text-white" />
              )}
            </div>
          </div>
        )}

        <div>
          <h3 className="text-white font-display font-bold text-xl">
            {call.peerName}
          </h3>
          <p className="text-primary-container text-xs font-semibold uppercase tracking-widest mt-1.5">
            {statusLabel}
          </p>
        </div>

        <div className="flex items-center justify-center gap-4 pt-2">
          {status === "incoming" ? (
            <>
              <button
                type="button"
                onClick={onAccept}
                className="p-4 bg-emerald-500 text-white rounded-full hover:scale-105 transition-transform cursor-pointer shadow-lg"
                title="Chấp nhận cuộc gọi"
              >
                <Phone size={22} />
              </button>
              <button
                type="button"
                onClick={onReject}
                className="p-4 bg-error text-on-error rounded-full hover:scale-105 transition-transform cursor-pointer shadow-lg"
                title="Từ chối cuộc gọi"
              >
                <PhoneOff size={22} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onToggleMute}
                className={`p-3.5 rounded-full transition-colors cursor-pointer ${
                  isMuted
                    ? "bg-white text-neutral-900"
                    : "bg-neutral-800 text-white hover:bg-neutral-700"
                }`}
                title={isMuted ? "Bật micro" : "Tắt micro"}
              >
                {isMuted ? <MicOff size={20} /> : <Mic size={20} />}
              </button>

              {call.callType === "video" && (
                <button
                  type="button"
                  onClick={onToggleCamera}
                  className={`p-3.5 rounded-full transition-colors cursor-pointer ${
                    isCameraOff
                      ? "bg-white text-neutral-900"
                      : "bg-neutral-800 text-white hover:bg-neutral-700"
                  }`}
                  title={isCameraOff ? "Bật camera" : "Tắt camera"}
                >
                  {isCameraOff ? <VideoOff size={20} /> : <Video size={20} />}
                </button>
              )}

              <button
                type="button"
                onClick={onEnd}
                className="p-4 bg-error text-on-error rounded-full hover:scale-105 transition-transform cursor-pointer shadow-lg shadow-error/20"
                title="Kết thúc cuộc gọi"
              >
                <PhoneOff size={22} />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
