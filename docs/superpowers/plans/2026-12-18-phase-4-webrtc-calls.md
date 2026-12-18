# Phase 4: Real WebRTC Voice & Video Calls Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the mock call overlay with real peer-to-peer WebRTC voice and video calls using Socket.IO signaling through `ChatGateway`.

**Architecture:** `ChatGateway` validates conversation membership and block status before relaying WebRTC signaling events (`call:initiate`, `call:accept`, `call:reject`, `call:end`, `call:offer`, `call:answer`, `call:ice-candidate`) between `user:<userId>` rooms. Frontend `useWebRTC` manages `RTCPeerConnection`, `MediaStream` tracks, ICE candidate queuing, mute/camera toggles, and clean teardown, rendered inside the upgraded `CallOverlay`.

**Tech Stack:** NestJS 11, Socket.IO 4, Jest, React 19, WebRTC (`RTCPeerConnection`, `getUserMedia`), TypeScript 5.8.

**Spec:** [2026-12-18-chatpulse-v2-upgrade-design.md](../specs/2026-12-18-chatpulse-v2-upgrade-design.md)

## Tasks

1. **Task 1 — Backend WebRTC Signaling in `ChatGateway` + Unit Tests**
2. **Task 2 — Frontend `socketService` Signaling & `useWebRTC` Hook**
3. **Task 3 — Upgrade `CallOverlay.tsx` & Wire into `Messages.tsx`**
4. **Task 4 — Update `ARCH_FLOWS.md` & Full Phase 4 Verification**
