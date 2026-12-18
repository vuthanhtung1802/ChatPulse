# Phase 5: Posts, Comments & Profile Enhancements Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add post editing, feed search, comment editing, 1-level comment replies, gallery photo deletion, and initial local password setup for Google-only accounts.

**Architecture:** `PostsService` and `CommentsService` gain update/search/parentComment support with owner-only authorization. `UsersService` gains gallery photo removal and `setInitialPassword` for `authProvider === "google"` accounts. Frontend extends `postService`, `commentService`, `userService`, `PostCard`, and `Home` feed search.

**Tech Stack:** NestJS 11, Mongoose 9, Jest, React 19, TypeScript 5.8.

**Spec:** [2026-12-18-chatpulse-v2-upgrade-design.md](../specs/2026-12-18-chatpulse-v2-upgrade-design.md)

## Tasks

1. **Task 1 — Backend Posts & Comments Upgrades (Edit, Search, 1-Level Replies) + Unit Tests**
2. **Task 2 — Backend Gallery Delete & Google Account Password Setup + Unit Tests**
3. **Task 3 — Frontend Post Edit, Feed Search & Service Wiring**
4. **Task 4 — Update `ARCH_FLOWS.md`, Full Verification & Push**
