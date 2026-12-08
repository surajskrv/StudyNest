# Context: src/features/player

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-08T07:48:59.706Z

## File Summaries
- **FocusModeBar.tsx** (UI component/module): FocusModeBar.
  - Dependencies: @chakra-ui, lucide-react, react.
  - No hook usage detected.
- **InThisVideoPanel.tsx** (UI component/module): InThisVideoPanel.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useState.
- **playbackControlsLogic.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **playbackControlsLogic.ts** (Logic module): LoopRange, normalizeLoopRange, applySetLoopA, applySetLoopB, findCurrentChapterIndex.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: * Normalize and validate an A-B loop range. * Swaps A and B if B < A, and requires at least 1 second between them.
- **playerConstants.ts** (Logic module): TAG_OPTIONS, TAG_COLORS, PLAYER_STATE_ENDED, PLAYER_STATE_PLAYING, RESUME_SAVE_INTERVAL_MS.
  - Dependencies: lucide-react.
  - No hook usage detected.
- **PlayerDetails.tsx** (UI component/module): PlayerDetails.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useState, useSubjectTags.
- **PlayerEmbed.tsx** (UI component/module): YouTubePlayer, PlayerEmbed.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useLayoutEffect, useMemo, useRef, useState.
  - Notes: Store callbacks in refs to avoid re-triggering effects
- **PlayerHeader.tsx** (UI component/module): PlayerHeader.
  - Dependencies: @chakra-ui, lucide-react, react.
  - No hook usage detected.
- **PlayerMain.tsx** (UI component/module): PlayerMain.
  - Dependencies: @chakra-ui, react.
  - Hooks: useEffect, useRef, useState.
- **PlayerOverlays.tsx** (UI component/module): PlayerHudToast, LectureCompleteOverlay.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useRef, useState.
- **PlayerStudyTools.tsx** (UI component/module): PlayerStudyTools.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **PlayerTimeline.tsx** (UI component/module): PlayerTimeline.
  - Dependencies: @chakra-ui, react.
  - Hooks: useMemo, useRef, useState.
  - Notes: Ignore pointer capture errors on synthetic events
- **PlayerYouTubeBar.tsx** (UI component/module): PlayerYouTubeBar.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useMemo, useRef, useState.
- **SessionClockBadge.tsx** (UI component/module): SessionDetailsClockGroup, FocusBarTodayPill.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useIsolatedSessionSeconds, useState.
- **SessionSummaryDialog.tsx** (UI component/module): SessionSummaryDialog.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **ShortcutsHelpDialog.tsx** (UI component/module): ShortcutsHelpDialog.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **VideoNotesPanel.tsx** (UI component/module): VideoNotesPanel.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useCallback, useEffect, useMemo, useRef, useState.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom, vitest.
- FocusModeBar.tsx imports local modules: ./SessionClockBadge.
- InThisVideoPanel.tsx imports local modules: ../../db/db, ../../utils/duration, ../../utils/thumbnail, ./playbackControlsLogic.
- playbackControlsLogic.test.ts imports local modules: ../../db/db, ./playbackControlsLogic.
- playbackControlsLogic.ts imports local modules: ../../db/db, ./playerConstants.
- playerConstants.ts imports local modules: ../../db/db.
- PlayerDetails.tsx imports local modules: ../../db/db, ../../utils/subjectTags, ./PlayerStudyTools, ./SessionClockBadge, ./playerConstants.
- PlayerHeader.tsx imports local modules: ../../db/db.
- PlayerMain.tsx imports local modules: ../../components/ErrorBoundary, ../../db/db, ./PlayerEmbed, ./PlayerOverlays, ./PlayerYouTubeBar, ./playerConstants.
- PlayerOverlays.tsx imports local modules: ../../utils/duration, ../../utils/storage, ./playerConstants.
- PlayerStudyTools.tsx imports local modules: ../../db/db, ../../utils/duration, ./playbackControlsLogic.
- PlayerTimeline.tsx imports local modules: ../../db/db, ../../utils/duration.
- PlayerYouTubeBar.tsx imports local modules: ../../db/db, ../../utils/duration, ./PlayerTimeline, ./playbackControlsLogic, ./playerConstants.
- SessionClockBadge.tsx imports local modules: ../../utils/duration.
- SessionSummaryDialog.tsx imports local modules: ../../components/ui/dialog, ../../utils/duration.
- ShortcutsHelpDialog.tsx imports local modules: ../../components/ui/dialog.
- VideoNotesPanel.tsx imports local modules: ../../components/ui/MobileBottomSheet, ../../db/db, ../../services/appActivity, ../../services/pendingDeletes, ../../utils/duration, ../../utils/id, ../../utils/toast.

## Risks / Follow-ups
- Files with side effects or environment coupling: PlayerEmbed.tsx, PlayerMain.tsx, PlayerOverlays.tsx, PlayerYouTubeBar.tsx, SessionClockBadge.tsx.
