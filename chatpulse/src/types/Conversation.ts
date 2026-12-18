export interface ConversationMember {
  id: string;
  name: string;
  email?: string;
  avatar: string;
  status?: "online" | "offline";
}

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
  groupAvatar?: string;
  ownerId?: string;
  adminIds?: string[];
  participants?: ConversationMember[];
}
