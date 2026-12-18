import React, { useState, useRef, useEffect } from "react";
import { Search, X } from "lucide-react";
import { useChat } from "../ChatContext";
import { useAuth } from "../../auth/AuthContext";
import { ConversationList } from "../components/ConversationList";
import { ChatHeader } from "../components/ChatHeader";
import { ChatInput } from "../components/ChatInput";
import { MessageBubble } from "../components/MessageBubble";
import { CallOverlay } from "../components/CallOverlay";
import { GroupManageModal } from "../components/GroupManageModal";
import { useWebRTC } from "../useWebRTC";
import { chatService } from "../services/chat.service";
import { userService } from "../../users/services/user.service";
import { transformMessage } from "../../../utils/transformers";
import { Message } from "../../../types/types";

export const Messages: React.FC = () => {
  const {
    conversations,
    setConversations,
    messages,
    activeConversationId,
    setActiveConversationId,
    sendMessage,
    retryMessage,
    recallMessage,
    isTyping,
    sendTypingStatus,
    hasMoreMessages,
    loadingOlderMessages,
    loadOlderMessages,
    toggleReaction,
  } = useChat();
  const { currentUser } = useAuth();
  const {
    callStatus,
    activeCall,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    duration,
    callError,
    clearCallError,
    startCall,
    acceptIncomingCall,
    rejectIncomingCall,
    endCall,
    toggleMute,
    toggleCamera,
  } = useWebRTC(currentUser);

  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Message[]>([]);
  const [searching, setSearching] = useState(false);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConv =
    conversations.find((c) => c.id === activeConversationId) ||
    conversations[0];
  const activeMessages = messages[activeConversationId] || [];

  useEffect(() => {
    if (!currentUser) return;
    userService
      .getBlockedUsers()
      .then((users) => {
        setBlockedIds(
          new Set(users.map((u) => u._id || u.id || "").filter(Boolean)),
        );
      })
      .catch(() => {});
  }, [currentUser]);

  useEffect(() => {
    setSearchOpen(false);
    setSearchQuery("");
    setSearchResults([]);
  }, [activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [activeMessages]);

  const handleStartCall = (callType: "voice" | "video") => {
    if (!activeConv || activeConv.isGroup || !activeConv.participantId) return;
    void startCall({
      peerId: activeConv.participantId,
      peerName: activeConv.participantName,
      peerAvatar: activeConv.participantAvatar,
      conversationId: activeConv.id,
      callType,
    });
  };

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    setSearching(true);
    try {
      const found = await chatService.searchMessages(
        activeConv.id,
        searchQuery.trim(),
      );
      setSearchResults(found.map(transformMessage));
    } catch (err) {
      console.error("Failed to search messages", err);
    } finally {
      setSearching(false);
    }
  };

  const isParticipantBlocked = Boolean(
    activeConv?.participantId && blockedIds.has(activeConv.participantId),
  );

  const handleToggleBlock = async () => {
    const targetId = activeConv?.participantId;
    if (!targetId) return;
    try {
      if (blockedIds.has(targetId)) {
        await userService.unblockUser(targetId);
        setBlockedIds((prev) => {
          const next = new Set(prev);
          next.delete(targetId);
          return next;
        });
      } else {
        await userService.blockUser(targetId);
        setBlockedIds((prev) => new Set(prev).add(targetId));
      }
    } catch (err) {
      console.error("Failed to update block status", err);
    }
  };

  const handleLeftGroup = (conversationId: string) => {
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== conversationId);
      setActiveConversationId(remaining[0]?.id || "");
      return remaining;
    });
  };

  return (
    <div className="flex-1 flex h-full bg-background overflow-hidden relative">
      <ConversationList
        conversations={conversations}
        activeConversationId={activeConversationId}
        isTyping={isTyping}
        onSelect={(id) => {
          setActiveConversationId(id);
          setMobileShowChat(true);
        }}
        className={mobileShowChat ? "hidden lg:flex" : "flex"}
      />

      {/* RIGHT PANEL: Chat Workspace */}
      <section
        className={`flex-1 flex-col h-full bg-surface-container-lowest overflow-hidden ${
          mobileShowChat ? "flex" : "hidden lg:flex"
        }`}
      >
        {activeConv ? (
          <ChatHeader
            conversation={activeConv}
            isGroup={Boolean(activeConv.isGroup)}
            isBlocked={isParticipantBlocked}
            onBack={() => setMobileShowChat(false)}
            onStartCall={handleStartCall}
            onToggleSearch={() => setSearchOpen((prev) => !prev)}
            onOpenGroupManage={
              activeConv.isGroup ? () => setGroupModalOpen(true) : undefined
            }
            onToggleBlock={
              !activeConv.isGroup ? handleToggleBlock : undefined
            }
          />
        ) : null}

        {searchOpen && activeConv && (
          <div className="border-b border-outline-variant/60 bg-surface-container-low px-5 py-2.5 space-y-2">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search
                  size={14}
                  className="absolute left-3 top-2.5 text-on-surface-variant/60"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm kiếm tin nhắn trong hội thoại..."
                  className="w-full pl-8 pr-3 py-1.5 rounded-full bg-surface-container-lowest border border-outline-variant text-xs text-on-surface focus:outline-hidden focus:border-primary"
                />
              </div>
              <button
                type="submit"
                disabled={searching}
                className="px-3 py-1.5 rounded-full bg-primary text-on-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {searching ? "Đang tìm..." : "Tìm"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchQuery("");
                  setSearchResults([]);
                }}
                className="p-1.5 rounded-full text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
              >
                <X size={14} />
              </button>
            </form>

            {searchResults.length > 0 && (
              <div className="max-h-40 overflow-y-auto space-y-1 pt-1">
                {searchResults.map((item) => (
                  <div
                    key={item.id}
                    className="px-3 py-1.5 rounded-lg bg-surface-container-lowest border border-outline-variant/40 text-xs"
                  >
                    <div className="flex items-center justify-between text-[10px] text-on-surface-variant">
                      <span className="font-semibold">{item.senderName}</span>
                      <span>{item.timestamp}</span>
                    </div>
                    <p className="text-on-surface truncate mt-0.5">{item.text}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {callError && (
          <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl bg-error/10 border border-error/20 text-error text-xs flex items-center justify-between">
            <span>{callError}</span>
            <button
              type="button"
              onClick={clearCallError}
              className="p-1 hover:bg-error/10 rounded-lg cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Messages Screen Window */}
        <div className="flex-1 overflow-y-auto px-5 py-6 space-y-4 bg-[radial-gradient(var(--color-surface-container),transparent_95%)]">
          {hasMoreMessages[activeConversationId] && (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={loadOlderMessages}
                disabled={loadingOlderMessages}
                className="rounded-full border border-outline-variant px-4 py-1.5 text-xs font-semibold text-on-surface-variant hover:bg-surface-container-high disabled:opacity-50"
              >
                {loadingOlderMessages ? "Đang tải..." : "Tải tin nhắn cũ hơn"}
              </button>
            </div>
          )}
          {activeMessages.map((msg) => {
            const isSelf = msg.senderId === currentUser?.id;
            return (
              <MessageBubble
                key={msg.id}
                msg={msg}
                isSelf={isSelf}
                isGroup={activeConv?.isGroup || false}
                onRecall={recallMessage}
                onRetry={retryMessage}
                onReply={setReplyingTo}
                onReact={toggleReaction}
              />
            );
          })}

          <div ref={messagesEndRef} />
        </div>

        {activeConv && (
          <ChatInput
            placeholder={
              isParticipantBlocked
                ? "Bạn đã chặn người dùng này..."
                : `Write your message to ${activeConv.participantName}...`
            }
            onSendMessage={(text, url, type) => {
              if (isParticipantBlocked) return;
              sendMessage(text, url, type, replyingTo || undefined);
              setReplyingTo(null);
            }}
            onTyping={sendTypingStatus}
            replyingTo={replyingTo}
            onCancelReply={() => setReplyingTo(null)}
          />
        )}
      </section>

      {groupModalOpen && activeConv?.isGroup && currentUser && (
        <GroupManageModal
          conversation={activeConv}
          currentUserId={currentUser.id}
          onClose={() => setGroupModalOpen(false)}
          onLeftGroup={handleLeftGroup}
        />
      )}

      {/* WEBRTC CALL OVERLAY MODAL */}
      {callStatus !== "idle" && activeCall && (
        <CallOverlay
          call={activeCall}
          status={callStatus}
          duration={duration}
          localStream={localStream}
          remoteStream={remoteStream}
          isMuted={isMuted}
          isCameraOff={isCameraOff}
          onAccept={acceptIncomingCall}
          onReject={rejectIncomingCall}
          onEnd={endCall}
          onToggleMute={toggleMute}
          onToggleCamera={toggleCamera}
        />
      )}
    </div>
  );
};
