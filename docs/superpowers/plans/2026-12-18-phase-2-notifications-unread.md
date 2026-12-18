# Phase 2: Persistent Notifications & Unread Count Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Persist user notifications and per-conversation unread counts in MongoDB, synchronize them over REST and Socket.IO, and hydrate frontend state from the backend so read/delete/unread states survive reloads.

**Architecture:** Backend adds a dedicated `NotificationsModule` (`Notification` schema, `NotificationsService`, `NotificationsController`) and extends `Conversation` with `readCursors` to compute `unreadCount` per user. `ChatGateway`, `PostsController`, `CommentsController`, and `FriendsRealtimeService` create and push persistent notifications via `notificationReceived`. Frontend adds `notificationService`, hydrates `useNotificationsState` from `GET /api/notifications`, and renders real `unreadCount` badges in `ConversationList`.

**Tech Stack:** NestJS 11, Mongoose 9, Socket.IO 4, Jest, React 19, TypeScript 5.8, Axios.

**Spec:** [2026-12-18-chatpulse-v2-upgrade-design.md](../specs/2026-12-18-chatpulse-v2-upgrade-design.md)

## Global Constraints

- Backend verification: `cd api-chatpulse && npm test -- --runInBand && npm run build`.
- Frontend verification: `cd chatpulse && npm run lint && npm run build`.
- Strict ownership checks: users can only read, mark read, or delete their own notifications (`recipient === currentUser._id`).
- Never create self-notifications (`actor === recipient`).

## Review Focus

- **Self-action noise:** Liking or commenting on your own post must not create a notification.
- **Cross-user access:** Calling `PATCH /api/notifications/:id/read` or `DELETE /api/notifications/:id` for another user's notification must return `404 NotFoundException`.
- **Unread count after reload:** Messages sent by others after a user's `lastReadAt` (or all messages from others if no cursor exists) must show accurate `unreadCount` after reload and reset to `0` when `seenMessage` runs.
- **Sender's own messages:** Sending a message must advance the sender's `readCursors` timestamp so their own message never counts as unread.
- **Duplicate realtime events:** Receiving `notificationReceived` while already loaded from REST must deduplicate by `_id`.

---

### Task 1: Backend `NotificationsModule` (Schema, Service, Controller + Unit Tests)
- Create `api-chatpulse/src/modules/notifications/schemas/notification.schema.ts`
- Create `api-chatpulse/src/modules/notifications/notifications.service.ts`
- Create `api-chatpulse/src/modules/notifications/notifications.controller.ts`
- Create `api-chatpulse/src/modules/notifications/notifications.module.ts`
- Test: `api-chatpulse/src/modules/notifications/notifications.service.spec.ts`
- Register `NotificationsModule` in `api-chatpulse/src/app.module.ts`

### Task 2: Wire Persistent Notifications into Posts, Comments, Friends & ChatGateway
- Add `notifyNotification(recipientId, notification)` in `ChatGateway`
- Persist & emit notifications in `PostsController` (new post to friends, like to post author), `CommentsController` (comment to post author), and `ChatGateway` (friend request received & accepted)

### Task 3: Persistent Conversation `readCursors` & `unreadCount` on Backend
- Add `readCursors` field to `Conversation` schema
- Update `ChatService` (`createMessage`, `markMessagesRead`, `getConversationsWithUnreadForUser`, `getUnreadCountForConversation`)
- Update `ChatController` to return `unreadCount` on conversation responses
- Test: `api-chatpulse/src/modules/chat/chat.service.spec.ts`

### Task 4: Frontend Persistent Notifications & Unread Count Sync
- Create `chatpulse/src/features/notifications/services/notification.service.ts`
- Update `chatpulse/src/features/notifications/useNotifications.ts`
- Update `chatpulse/src/types/Api.ts`, `chatpulse/src/types/Conversation.ts`, `chatpulse/src/utils/transformers.ts`, `chatpulse/src/features/chat/useChat.ts`, `chatpulse/src/features/chat/useChatSession.ts`, `chatpulse/src/features/chat/components/ConversationList.tsx`

### Task 5: Update `ARCH_FLOWS.md` & Full Phase 2 Verification
- Update `ARCH_FLOWS.md`
- Run full backend + frontend tests, lint, and builds
