import { apiClient } from "../../../lib/api/client";
import { ApiUserReference } from "../../../types/Api";

export interface ApiNotification {
  _id: string;
  recipient: string;
  actor?: ApiUserReference | null;
  type: "friend" | "post" | "like" | "comment" | "message" | "system";
  title: string;
  description: string;
  requestId?: string;
  conversationId?: string;
  postId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationsResponse {
  notifications: ApiNotification[];
  total: number;
  unreadCount: number;
}

export const notificationService = {
  async getNotifications(page = 1, limit = 30): Promise<NotificationsResponse> {
    const response = await apiClient.get("/notifications", {
      params: { page, limit },
    });
    return response.data;
  },

  async markAsRead(id: string): Promise<void> {
    await apiClient.patch(`/notifications/${id}/read`);
  },

  async markAllAsRead(): Promise<void> {
    await apiClient.patch("/notifications/read-all");
  },

  async remove(id: string): Promise<void> {
    await apiClient.delete(`/notifications/${id}`);
  },

  async clearAll(): Promise<void> {
    await apiClient.delete("/notifications");
  },
};
