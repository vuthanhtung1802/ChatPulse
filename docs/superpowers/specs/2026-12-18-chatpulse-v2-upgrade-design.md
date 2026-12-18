# ChatPulse v2 Upgrade — Master Design & Roadmap

**Branch:** `feat/v2-upgrade`
**Date:** 2026-12-18
**Goal:** Upgrade ChatPulse from v1 MVP into a production-ready, secure, persistent, full-featured realtime collaboration and social platform with a cohesive modern UI/UX.

## Global Constraints

- **Backend stack:** NestJS 11, Mongoose 9, MongoDB, Socket.IO 4, JWT, Cloudinary, Jest (`npm test -- --runInBand`, `npm run build`).
- **Frontend stack:** React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, React Router 7, Axios, Socket.IO Client 4 (`npm run lint`, `npm run build`).
- **API contract:** Backend uses global prefix `/api` and strict `ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true })`.
- **CORS:** Strict origin allowlist via `CORS_ORIGINS` with `credentials: true`.
- **Incremental delivery:** Each phase produces independently testable, buildable, committable software on `feat/v2-upgrade` with its own implementation plan under `docs/superpowers/plans/`.

---

## Phased Upgrade Architecture

### Phase 1 — Auth & Security Hardening
- **Google Sign-In completion:** Verify, test, and commit the in-progress Google OAuth ID-token login (`POST /api/auth/google`, `authProvider: "local" | "google" | "both"`, account linking by email, and guard against password-change crashes for Google-only accounts).
- **`httpOnly` Refresh Token Cookie:** Issue refresh tokens via `httpOnly`, `SameSite=Lax` (configurable `Secure` in production) cookie named `chatpulse_refresh_token` on `/api/auth/login`, `/api/auth/google`, and `/api/auth/refresh`; clear cookie on `/api/auth/logout`. Keep backward-compatible fallback only where needed or migrate frontend `apiClient` to `withCredentials: true` and remove `chatpulse_refreshToken` from `sessionStorage`.
- **Refresh Token Rotation:** Match incoming refresh token against stored hashed tokens and replace cleanly on rotation.
- **Rate Limiting & Security Headers:** Add `helmet` in `main.ts` and `@nestjs/throttler` in `AppModule` with stricter limits on auth endpoints (`/auth/login`, `/auth/register`, `/auth/google`, `/auth/refresh`).

### Phase 2 — Persistent Notifications & Unread Counts (MongoDB)
- **Notifications Module (`api-chatpulse/src/modules/notifications`):**
  - `Notification` schema: `recipient`, `actor`, `type` (`friend_request` | `friend_accepted` | `new_post` | `post_like` | `post_comment` | `message`), `entityId`, `content`, `isRead`, `createdAt`.
  - REST endpoints: `GET /api/notifications` (paginated), `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`, `DELETE /api/notifications/:id`, `DELETE /api/notifications`.
  - Emit realtime `notificationReceived` via Socket.IO `user:<userId>` room when creating notifications.
- **Persistent Unread Count:**
  - Add `readCursors: Map<userId, Date>` (or array `{ user, lastReadAt }`) on `Conversation` schema.
  - Compute per-user `unreadCount` when listing conversations (`GET /api/conversations`), and update `lastReadAt` on `seenMessage`.
- **Frontend Sync:** Hydrate `NotificationsContext` and `ChatContext` unread badges from backend APIs instead of ephemeral in-memory state.

### Phase 3 — Advanced Chat, Group Management & User Blocking
- **Group Chat Governance:**
  - Extend `Conversation` schema with `admins: ObjectId[]`, `owner: ObjectId`, `groupAvatar: string`.
  - Endpoints + Socket events: rename group, update group avatar (Cloudinary), add members, remove member (admin/owner only), promote/demote admin, leave group (auto-transfer owner if owner leaves).
- **Per-Member Group Read Receipts:**
  - Track `readBy: Array<{ user: ObjectId, readAt: Date }>` on `Message` (or derive from `Conversation.readCursors`) so group chats show who has seen up to which message.
- **Server-Side Message Search:**
  - Text index on `Message.content` + `GET /api/conversations/:id/messages/search?q=...` (excluding `deletedBy` and `isRecalled`).
- **Block User:**
  - `blockedUsers: ObjectId[]` on `User` schema + `POST/DELETE /api/users/:id/block`, `GET /api/users/blocked`.
  - Enforce block checks in 1-1 `sendMessage`, `sendFriendRequest`, and user/post visibility.

### Phase 4 — Real WebRTC Voice & Video Calls
- **Socket.IO Signaling (`chat.gateway.ts`):**
  - Events: `call:initiate`, `call:accept`, `call:reject`, `call:end`, `call:offer`, `call:answer`, `call:ice-candidate`, `call:busy`.
  - Validate conversation membership & block status before relaying signaling payloads.
- **Frontend WebRTC Hook & Overlay (`useWebRTC.ts` + `CallOverlay.tsx`):**
  - `RTCPeerConnection` with configurable STUN/TURN (`VITE_ICE_SERVERS`), local/remote `MediaStream` management, mic/camera toggle, incoming call modal, and clean teardown on hangup/disconnect.

### Phase 5 — Posts, Comments & Profile Enhancements
- **Posts:** Edit post (`PATCH /api/posts/:id` — owner only), search/filter feed (`GET /api/posts?q=...`), delete confirmation & optimistic UI.
- **Comments:** Edit comment (`PATCH /api/posts/:postId/comments/:commentId`), nested 1-level comment replies (`parentComment` ref on `Comment` schema).
- **Profile & Gallery:** Delete photo from gallery (`DELETE /api/users/:id/gallery`), manage blocked users list, account provider info (`local` / `google` / `both`), set password for Google-only accounts.

### Phase 6 — Full UI/UX Redesign (`ui-ux-pro-max`)
- Run `.agents/skills/ui-ux-pro-max/scripts/search.py` to lock in a cohesive Design System (`design-system/MASTER.md`) for ChatPulse (color tokens, typography, spacing, dark/light surfaces, elevation, motion).
- Systematically upgrade all views: Auth (`Login`, `Register`), Navigation (`SideNavBar`, `DashboardLayout`), Feed (`Home`, `SavedPosts`, `PostCard`, `CommentSection`), Messaging (`Messages`, `ConversationList`, `ChatHeader`, `MessageBubble`, `ChatInput`, `CallOverlay`), `Notifications`, and `Profile`.
- Verify responsive layouts (mobile/tablet/desktop), keyboard navigation, focus states, and WCAG AA contrast.
