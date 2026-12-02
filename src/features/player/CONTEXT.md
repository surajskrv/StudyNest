# Context: src/features/player

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-02T07:50:49.841Z

## File Summaries
- **playerConstants.ts** (Logic module): TAG_OPTIONS, TAG_COLORS, PLAYER_STATE_ENDED, PLAYER_STATE_PLAYING, RESUME_SAVE_INTERVAL_MS.
  - Dependencies: lucide-react.
  - No hook usage detected.
- **PlayerControlBar.tsx** (UI component/module): PlayerControlBar.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **PlayerEmbed.tsx** (UI component/module): YouTubePlayer, PlayerEmbedProps, PlayerEmbed.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useLayoutEffect, useMemo, useRef, useState.
  - Notes: Store callbacks in refs to avoid re-triggering effects
- **PlayerOverlays.tsx** (UI component/module): PlayerHudToast, PlayerFullscreenHud, LectureCompleteOverlay.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **PlayerStudyTools.tsx** (UI component/module): PlayerStudyTools, FILTER_PILL_OPTIONS.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **PlaylistQueueSidebar.tsx** (UI component/module): PlaylistQueueSidebar.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **VideoNotesPanel.tsx** (UI component/module): VideoNotesPanel.
  - Dependencies: @chakra-ui, lucide-react, react, uuid.
  - Hooks: useCallback, useEffect, useState.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, uuid.
- playerConstants.ts imports local modules: ../../db/db.
- PlayerControlBar.tsx imports local modules: ./playerConstants.
- PlayerOverlays.tsx imports local modules: ../../utils/duration, ./playerConstants.
- PlayerStudyTools.tsx imports local modules: ../../components/ui/FilterPills, ../../utils/duration, ./playerConstants.
- PlaylistQueueSidebar.tsx imports local modules: ../../db/db.
- VideoNotesPanel.tsx imports local modules: ../../db/db, ../../utils/duration.

## Risks / Follow-ups
- Files with side effects or environment coupling: PlayerEmbed.tsx.
