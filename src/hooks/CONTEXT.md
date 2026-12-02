# Context: src/hooks

## Purpose
- Custom React hooks for stateful behavior and side effects.
- Generated on: 2026-12-02T11:14:27.692Z

## File Summaries
- **useAuthSession.ts** (React hook): useAuthSession.
  - Dependencies: @supabase, react.
  - Hooks: useAuthSession, useEffect, useState.
  - Notes: Subscribe first so we don't miss OAuth SIGNED_IN after redirect.
- **useClipboardYouTubeDetection.ts** (React hook): ClipboardYouTubeData, useClipboardYouTubeDetection.
  - Dependencies: react.
  - Hooks: useCallback, useClipboardYouTubeDetection, useEffect, useRef, useState.
  - Notes: Track URLs we've already processed or dismissed
- **useInstallPrompt.ts** (React hook): useInstallPrompt.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useInstallPrompt, useState.
- **usePlayerKeyboard.ts** (React hook): usePlayerKeyboard.
  - Dependencies: react.
  - Hooks: useEffect, usePlayerKeyboard.
- **useSessionTracker.ts** (React hook): useSessionTracker.
  - Dependencies: react, uuid.
  - Hooks: useCallback, useEffect, useRef, useSessionTracker.
  - Notes: YouTube Player States
- **useVideoLogSyncStatus.ts** (React hook): useVideoLogSyncStatus.
  - Dependencies: react.
  - Hooks: useEffect, useState, useVideoLogSyncStatus.

## Data Flow and Dependencies
- External dependencies referenced here: @supabase, react, uuid.
- useAuthSession.ts imports local modules: ../services/auth, ../services/supabaseClient.
- useClipboardYouTubeDetection.ts imports local modules: ../db/db, ../services/youtube.
- useInstallPrompt.ts imports local modules: ../utils/storage.
- usePlayerKeyboard.ts imports local modules: ../features/player/PlayerEmbed, ../features/player/playerConstants.
- useSessionTracker.ts imports local modules: ../db/db.
- useVideoLogSyncStatus.ts imports local modules: ../services/videoLogSync.

## Risks / Follow-ups
- Files with side effects or environment coupling: useAuthSession.ts, useClipboardYouTubeDetection.ts, useInstallPrompt.ts, usePlayerKeyboard.ts, useSessionTracker.ts.
