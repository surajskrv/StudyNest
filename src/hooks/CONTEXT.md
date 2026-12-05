# Context: src/hooks

## Purpose
- Custom React hooks for stateful behavior and side effects.
- Generated on: 2026-12-05T20:39:58.365Z

## File Summaries
- **useAuthSession.ts** (React hook): useAuthSession.
  - Dependencies: @supabase, react.
  - Hooks: useAuthSession, useEffect, useState.
  - Notes: Subscribe first so we don't miss OAuth SIGNED_IN after redirect.
- **useClipboardYouTubeDetection.ts** (React hook): ClipboardYouTubeData, useClipboardYouTubeDetection.
  - Dependencies: react.
  - Hooks: useCallback, useClipboardYouTubeDetection, useEffect, useRef, useState.
  - Notes: Track URLs we've already processed or dismissed
- **useDebouncedValue.ts** (React hook): useDebouncedValue.
  - Dependencies: react.
  - Hooks: useDebouncedValue, useEffect, useState.
- **useFocusMode.ts** (React hook): useFocusMode.
  - Dependencies: react.
  - Hooks: useCallback, useFocusMode, useState.
- **useInstallPrompt.ts** (React hook): useInstallPrompt.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useInstallPrompt, useState.
- **useLibraryData.ts** (React hook): LibraryActions, useLibraryData.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useLibraryData, useState.
- **useOnlineStatus.ts** (React hook): useOnlineStatus.
  - Dependencies: react.
  - Hooks: useOnlineStatus, useSyncExternalStore.
- **usePlayerKeyboard.ts** (React hook): usePlayerKeyboard.
  - Dependencies: react.
  - Hooks: useEffect, usePlayerKeyboard.
  - Notes: Ignore player shortcuts while any modal dialog is open
- **usePlayerState.ts** (React hook): usePlayerState.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, usePlayerKeyboard, usePlayerState, usePlayerVideo, useRef, useState.
  - Notes: Ignore if captions module is unavailable
- **usePlayerVideo.ts** (React hook): getSafeResumePosition, usePlayerVideo.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useMemo, usePlayerVideo, useRef, useState.
  - Notes: Chapter backfill is optional
- **useSessionTracker.ts** (React hook): useSessionTracker.
  - Dependencies: react, uuid.
  - Hooks: useCallback, useEffect, useRef, useSessionTracker.
  - Notes: YouTube Player States
- **useStudySummary.ts** (React hook): useStudySummary.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useState, useStudySummary.
  - Notes: Non-blocking summary read
- **useTheaterAndFocus.ts** (React hook): useTheaterAndFocus.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useState, useTheaterAndFocus.
- **useVideoLogSyncStatus.ts** (React hook): useVideoLogSyncStatus.
  - Dependencies: react.
  - Hooks: useEffect, useState, useVideoLogSyncStatus.
- **useWindowVirtualGrid.ts** (React hook): getResponsiveColumns, useWindowVirtualGrid.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useRef, useState, useWindowVirtualGrid.

## Data Flow and Dependencies
- External dependencies referenced here: @supabase, react, uuid.
- useAuthSession.ts imports local modules: ../services/auth, ../services/supabaseClient.
- useClipboardYouTubeDetection.ts imports local modules: ../db/db, ../services/youtube.
- useFocusMode.ts imports local modules: ../features/player/playerConstants, ../utils/storage.
- useInstallPrompt.ts imports local modules: ../utils/storage.
- useLibraryData.ts imports local modules: ../db/db, ../services/pendingDeletes, ../services/playlistAutoSync, ../utils/toast.
- usePlayerKeyboard.ts imports local modules: ../features/player/PlayerEmbed, ../features/player/playbackControlsLogic, ../features/player/playerConstants.
- usePlayerState.ts imports local modules: ../db/db, ../features/player/PlayerEmbed, ../features/player/playbackControlsLogic, ../features/player/playerConstants, ../utils/duration, ../utils/storage, ./usePlayerKeyboard, ./usePlayerVideo.
- usePlayerVideo.ts imports local modules: ../db/db, ../features/player/PlayerEmbed, ../features/player/playerConstants, ../services/videoLogSync, ../services/videoLogTypes, ../services/youtube, ../utils/date, ../utils/studyStats, ../utils/toast.
- useSessionTracker.ts imports local modules: ../db/db.
- useStudySummary.ts imports local modules: ../db/db, ../utils/studyStats.
- useTheaterAndFocus.ts imports local modules: ../features/player/PlayerEmbed, ../features/player/playerConstants, ../utils/storage.
- useVideoLogSyncStatus.ts imports local modules: ../services/videoLogSync.

## Risks / Follow-ups
- Files with side effects or environment coupling: useAuthSession.ts, useClipboardYouTubeDetection.ts, useDebouncedValue.ts, useInstallPrompt.ts, useLibraryData.ts, useOnlineStatus.ts, usePlayerKeyboard.ts, usePlayerState.ts, usePlayerVideo.ts, useSessionTracker.ts, useStudySummary.ts, useWindowVirtualGrid.ts.
