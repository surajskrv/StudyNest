# Context: src/features/player

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-02T08:17:23.715Z

## File Summaries
- **InThisVideoPanel.tsx** (UI component/module): InThisVideoPanel.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useState.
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
- **PlayerStudyTools.tsx** (UI component/module): PlayerStudyTools.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **PlayerTimeline.tsx** (UI component/module): PlayerTimeline.
  - Dependencies: @chakra-ui, react.
  - Hooks: useMemo, useRef, useState.
- **PlayerYouTubeBar.tsx** (UI component/module): PlayerYouTubeBar.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useMemo, useState.
- **VideoNotesPanel.tsx** (UI component/module): VideoNotesPanel.
  - Dependencies: @chakra-ui, lucide-react, react, uuid.
  - Hooks: useCallback, useEffect, useState.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, uuid.
- InThisVideoPanel.tsx imports local modules: ../../db/db, ../../utils/duration.
- playerConstants.ts imports local modules: ../../db/db.
- PlayerControlBar.tsx imports local modules: ../../db/db, ./PlayerTimeline, ./playerConstants.
- PlayerOverlays.tsx imports local modules: ../../db/db, ../../utils/duration, ./PlayerTimeline, ./playerConstants.
- PlayerStudyTools.tsx imports local modules: ../../utils/duration.
- PlayerTimeline.tsx imports local modules: ../../db/db, ../../utils/duration.
- PlayerYouTubeBar.tsx imports local modules: ../../db/db, ../../utils/duration, ./PlayerTimeline, ./playerConstants.
- VideoNotesPanel.tsx imports local modules: ../../db/db, ../../utils/duration.

## Risks / Follow-ups
- Files with side effects or environment coupling: PlayerEmbed.tsx.
