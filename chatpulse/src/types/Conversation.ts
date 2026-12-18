export interface Conversation {
  id: string;
  participantId?: string;
  participantName: string;
  participantAvatar: string;
  participantStatus: "online" | "offline" | "typing";
  lastMessageText: string;
  lastMessageTime: string;
  lastMessageUnread: boolean;
  unreadCount?: number;
  isGroup?: boolean;
  groupInitials?: string;
}
