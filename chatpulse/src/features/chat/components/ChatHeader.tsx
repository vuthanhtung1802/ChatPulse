import React, { useState } from "react";
import {
  ArrowLeft,
  Ban,
  MoreVertical,
  Phone,
  Search,
  Settings,
  Video,
} from "lucide-react";
import { Conversation } from "../../../types/types";

interface ChatHeaderProps {
  conversation: Conversation;
  isGroup: boolean;
  isBlocked?: boolean;
  onBack?: () => void;
  onStartCall: (type: "voice" | "video") => void;
  onToggleSearch?: () => void;
  onOpenGroupManage?: () => void;
  onToggleBlock?: () => void;
}

export const ChatHeader: React.FC<ChatHeaderProps> = ({
  conversation,
  isBlocked = false,
  onBack,
  onStartCall,
  onToggleSearch,
  onOpenGroupManage,
  onToggleBlock,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="h-16 border-b border-outline-variant/60 bg-surface-container-lowest flex items-center justify-between px-5 shrink-0 z-10 relative">
      <div className="flex items-center gap-3 min-w-0">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to conversations"
            className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <ArrowLeft size={18} />
          </button>
        )}
        <div className="relative shrink-0">
          {conversation.isGroup ? (
            conversation.groupAvatar ? (
              <img
                src={conversation.groupAvatar}
                alt={conversation.participantName}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover ring-2 ring-primary/5"
              />
            ) : (
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-primary/80 to-tertiary flex items-center justify-center text-white font-bold text-sm">
                {conversation.groupInitials}
              </div>
            )
          ) : (
            <img
              src={conversation.participantAvatar}
              alt={conversation.participantName}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-xl object-cover ring-2 ring-primary/5"
            />
          )}

          {!conversation.isGroup && (
            <div
              className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 border-2 border-surface-container-lowest rounded-full ${
                conversation.participantStatus === "online"
                  ? "bg-secondary"
                  : "bg-outline"
              }`}
            />
          )}
        </div>

        <div>
          <h3 className="font-display font-bold text-sm text-on-surface flex items-center gap-1.5">
            {conversation.participantName}
          </h3>
          <p className="text-[10px] text-on-surface-variant font-medium flex items-center gap-1 uppercase tracking-wide opacity-80">
            {conversation.isGroup
              ? `${conversation.participants?.length ?? 0} thành viên`
              : conversation.participantStatus === "online"
                ? "Active Now"
                : "Offline"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        {onToggleSearch && (
          <button
            type="button"
            onClick={onToggleSearch}
            className="p-2 text-on-surface-variant hover:text-primary hover:bg-surface-container-high rounded-xl transition-colors cursor-pointer"
            title="Tìm kiếm tin nhắn"
          >
            <Search size={17} />
          </button>
        )}
        {!conversation.isGroup && (
          <>
            <button
              type="button"
              onClick={() => onStartCall("voice")}
              className="p-2 text-on-surface-variant hover:text-primary hover:bg-surface-container-high rounded-xl transition-colors cursor-pointer"
              title="Start Voice Call"
            >
              <Phone size={17} />
            </button>
            <button
              type="button"
              onClick={() => onStartCall("video")}
              className="p-2 text-on-surface-variant hover:text-primary hover:bg-surface-container-high rounded-xl transition-colors cursor-pointer"
              title="Start Video Call"
            >
              <Video size={17} />
            </button>
          </>
        )}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="p-2 text-on-surface-variant hover:bg-surface-container-high rounded-xl transition-colors cursor-pointer"
            title="Tùy chọn hội thoại"
          >
            <MoreVertical size={17} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-1.5 w-48 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-lg py-1.5 z-30">
              {conversation.isGroup && onOpenGroupManage && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenGroupManage();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-on-surface hover:bg-surface-container-high flex items-center gap-2 cursor-pointer"
                >
                  <Settings size={14} /> Quản lý nhóm
                </button>
              )}
              {!conversation.isGroup && onToggleBlock && (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleBlock();
                  }}
                  className="w-full px-3.5 py-2 text-left text-xs font-medium text-error hover:bg-error/10 flex items-center gap-2 cursor-pointer"
                >
                  <Ban size={14} />
                  {isBlocked ? "Bỏ chặn người dùng" : "Chặn người dùng"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
