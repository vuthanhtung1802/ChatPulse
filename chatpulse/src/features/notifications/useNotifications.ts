import { useState, useEffect, useRef } from "react";
import { NotificationItem } from "../../types/Notification";
import { useFriends } from "../friends/FriendsContext";
import { useAuth } from "../auth/AuthContext";
import { socketService } from "../chat/services/socket.service";
import { ApiMessage, ApiUser } from "../../types/Api";
import {
  ApiNotification,
  notificationService,
} from "./services/notification.service";

const OBJECT_ID_REGEX = /^[a-f0-9]{24}$/i;

function formatTime(iso?: string): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function mapApiNotification(item: ApiNotification): NotificationItem {
  const actor =
    item.actor && typeof item.actor === "object"
      ? (item.actor as ApiUser)
      : null;
  const senderId =
    actor?._id ??
    actor?.id ??
    (typeof item.actor === "string" ? item.actor : undefined);

  return {
    id: item._id,
    title: item.title,
    description: item.description,
    time: formatTime(item.createdAt),
    type: item.type,
    unread: !item.isRead,
    requestId: item.requestId || undefined,
    senderId,
    conversationId: item.conversationId || undefined,
    postId: item.postId || undefined,
  };
}

export function useNotificationsState() {
  const { incomingRequests } = useFriends();
  const { currentUser } = useAuth();
  const [persistedNotifications, setPersistedNotifications] = useState<
    NotificationItem[]
  >([]);
  const [transientNotifications, setTransientNotifications] = useState<
    NotificationItem[]
  >([]);
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [notificationToast, setNotificationToast] =
    useState<NotificationItem | null>(null);
  const seenIdsRef = useRef(new Set<string>());
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (notification: NotificationItem) => {
    setNotificationToast(notification);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(
      () => setNotificationToast(null),
      5000,
    );
  };

  useEffect(() => {
    if (!currentUser) return;
    let cancelled = false;

    async function loadNotifications() {
      try {
        const res = await notificationService.getNotifications(1, 50);
        if (cancelled) return;
        const mapped = res.notifications.map(mapApiNotification);
        mapped.forEach((n) => seenIdsRef.current.add(n.id));
        setPersistedNotifications(mapped);
      } catch (error) {
        console.error("Failed to load notifications", error);
      }
    }

    void loadNotifications();
    return () => {
      cancelled = true;
    };
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser) return;

    const handleNotificationReceived = ({
      notification,
    }: {
      notification: ApiNotification;
    }) => {
      if (!notification?._id || seenIdsRef.current.has(notification._id)) {
        return;
      }
      seenIdsRef.current.add(notification._id);
      const item = mapApiNotification(notification);
      setPersistedNotifications((prev) =>
        prev.some((existing) => existing.id === item.id)
          ? prev
          : [item, ...prev],
      );
      showToast(item);
    };

    const handleMessageReceived = (message: ApiMessage) => {
      const sender =
        typeof message.sender === "object" ? (message.sender as ApiUser) : null;
      const senderId = sender?._id ?? sender?.id ?? String(message.sender);
      const conversationId = message.conversationId?.toString();
      const dedupeId = `message-${message._id}`;

      if (
        senderId === currentUser.id ||
        !conversationId ||
        seenIdsRef.current.has(dedupeId)
      ) {
        return;
      }

      seenIdsRef.current.add(dedupeId);
      const senderName = sender?.name || "Someone";
      const messageText = message.content?.trim();
      const attachmentLabel =
        message.attachmentType === "image"
          ? "sent you a photo"
          : message.attachmentType === "video"
            ? "sent you a video"
            : "sent you a message";
      const notification: NotificationItem = {
        id: dedupeId,
        title: `New message from ${senderName}`,
        description: messageText
          ? messageText.length > 90
            ? `${messageText.slice(0, 90)}…`
            : messageText
          : `${senderName} ${attachmentLabel}.`,
        time: formatTime(message.createdAt),
        type: "message",
        unread: true,
        senderId,
        conversationId,
      };

      setTransientNotifications((previous) => [notification, ...previous]);
      showToast(notification);
    };

    socketService.on("notificationReceived", handleNotificationReceived);
    socketService.on("messageReceived", handleMessageReceived);
    return () => {
      socketService.off("notificationReceived", handleNotificationReceived);
      socketService.off("messageReceived", handleMessageReceived);
    };
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) return;
    setPersistedNotifications([]);
    setTransientNotifications([]);
    setNotificationToast(null);
    seenIdsRef.current.clear();
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, [currentUser]);

  useEffect(
    () => () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    },
    [],
  );

  // Pending friend requests not already represented by a persisted notification
  const persistedRequestIds = new Set(
    persistedNotifications.map((n) => n.requestId).filter(Boolean),
  );
  const friendNotifications: NotificationItem[] = incomingRequests
    .filter(
      (req) => !dismissedIds[req._id] && !persistedRequestIds.has(req._id),
    )
    .map((req) => {
      const sender = typeof req.requester === "object" ? req.requester : null;
      return {
        id: req._id,
        title: "Lời mời kết bạn",
        description: `${sender?.name ?? "Ai đó"} đã gửi lời mời kết bạn cho bạn.`,
        time: formatTime(req.createdAt),
        type: "friend" as const,
        unread: true,
        requestId: req._id,
        senderId: sender?._id,
      };
    });

  const notifications = [
    ...friendNotifications,
    ...transientNotifications,
    ...persistedNotifications,
  ];

  const markNotificationsAsRead = () => {
    setTransientNotifications((prev) =>
      prev.map((n) => ({ ...n, unread: false })),
    );
    setPersistedNotifications((prev) =>
      prev.map((n) => ({ ...n, unread: false })),
    );
    void notificationService.markAllAsRead().catch((err) => {
      console.error("Failed to mark all notifications as read", err);
    });
  };

  const removeNotification = (id: string) => {
    setDismissedIds((prev) => ({ ...prev, [id]: true }));
    setTransientNotifications((prev) => prev.filter((item) => item.id !== id));
    const isPersisted = persistedNotifications.some((item) => item.id === id);
    if (isPersisted) {
      setPersistedNotifications((prev) =>
        prev.filter((item) => item.id !== id),
      );
      if (OBJECT_ID_REGEX.test(id)) {
        void notificationService.remove(id).catch((err) => {
          console.error("Failed to delete notification", err);
        });
      }
    }
  };

  const markNotificationAsRead = (id: string) => {
    setTransientNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, unread: false } : item)),
    );
    const isPersisted = persistedNotifications.some((item) => item.id === id);
    if (isPersisted) {
      setPersistedNotifications((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, unread: false } : item,
        ),
      );
      if (OBJECT_ID_REGEX.test(id)) {
        void notificationService.markAsRead(id).catch((err) => {
          console.error("Failed to mark notification as read", err);
        });
      }
    }
  };

  return {
    notifications,
    setNotifications: setPersistedNotifications,
    markNotificationsAsRead,
    removeNotification,
    markNotificationAsRead,
    notificationToast,
    dismissNotificationToast: () => setNotificationToast(null),
  };
}
