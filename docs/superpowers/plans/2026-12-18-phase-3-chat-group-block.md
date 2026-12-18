# Phase 3: Advanced Chat, Group Management & User Blocking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add user blocking enforcement across Friends and 1-1 Chat, full group chat governance (owner/admins, rename, avatar, member add/remove, owner transfer), server-side message search, per-member read receipts, and corresponding frontend controls.

**Architecture:** `User` schema gains `blockedUsers`, enforced in `FriendsService` and `ChatService`. `Conversation` schema gains `owner`, `admins`, `groupAvatar`; `Message` gains `readBy`. New REST endpoints on `UsersController` and `ChatController` plus `conversationUpdated` socket event keep all clients in sync. Frontend extends `ChatHeader` and `Messages` with in-chat message search, group management modal, and 1-1 block toggle.

**Tech Stack:** NestJS 11, Mongoose 9, Socket.IO 4, Jest, React 19, TypeScript 5.8, Tailwind CSS v4.

**Spec:** [2026-12-18-chatpulse-v2-upgrade-design.md](../specs/2026-12-18-chatpulse-v2-upgrade-design.md)

## Global Constraints

- Backend verification: `cd api-chatpulse && npm test -- --runInBand && npm run build`.
- Frontend verification: `cd chatpulse && npm run lint && npm run build`.
- Strict role enforcement: only group `owner`/`admins` can rename, add, or remove members; only `owner` can promote/demote admins; nobody can remove `owner`.

## Tasks

1. **Task 1 — Block User (Backend + Unit Tests)**
2. **Task 2 — Group Chat Management & Governance (Backend + Socket + Unit Tests)**
3. **Task 3 — Server-Side Message Search & Per-Member Read Receipts (Backend + Unit Tests)**
4. **Task 4 — Frontend Group Management, Message Search & Block UI**
5. **Task 5 — Update `ARCH_FLOWS.md` & Full Phase 3 Verification**
