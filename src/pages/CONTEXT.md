# Context: src/pages

## Purpose
- Route-level React pages that compose features into full screens.
- Generated on: 2026-12-02T08:03:01.474Z

## File Summaries
- **AnalyticsPage.tsx** (UI component/module): AnalyticsPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useAuthSession, useCallback, useEffect, useMemo, useState.
- **LibraryPage.tsx** (UI component/module): LibraryPage.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useCallback, useClipboardYouTubeDetection, useEffect, useMemo, useState.
- **PlayerPage.tsx** (UI component/module): PlayerPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useParams, usePlayerKeyboard, useRef, useSessionTracker, useState.
  - Notes: Chapter backfill is optional
- **PlaylistPage.tsx** (UI component/module): PlaylistPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useParams, useState.
- **SearchPage.tsx** (UI component/module): SearchPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useMemo, useNavigate, useState.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom.
- AnalyticsPage.tsx imports local modules: ../components/ui/dialog, ../db/db, ../features/analytics/StatCard, ../features/analytics/StudyHeatmap, ../features/analytics/SubjectBreakdownCard, ../hooks/useAuthSession, ../services/videoLogSync, ../utils/duration, ../utils/exportCsv.
- LibraryPage.tsx imports local modules: ../components/ui/FilterPills, ../db/db, ../features/library/AddVideoForm, ../features/library/ClipboardAddDialog, ../features/library/LibraryGrid, ../hooks/useClipboardYouTubeDetection, ../services/youtube.
- PlayerPage.tsx imports local modules: ../db/db, ../features/player/PlayerControlBar, ../features/player/PlayerEmbed, ../features/player/PlayerOverlays, ../features/player/PlayerStudyTools, ../features/player/PlaylistQueueSidebar, ../features/player/VideoChaptersPanel, ../features/player/VideoNotesPanel, ../features/player/playerConstants, ../hooks/usePlayerKeyboard, ../hooks/useSessionTracker, ../services/videoLogSync, ../services/videoLogTypes, ../services/youtube, ../utils/date, ../utils/duration.
- PlaylistPage.tsx imports local modules: ../db/db, ../features/library/PlaylistHeader, ../features/library/SkeletonCard, ../features/library/VideoCard.
- SearchPage.tsx imports local modules: ../components/ui/FilterPills, ../db/db, ../features/search/SearchResultCard, ../services/youtube.

## Risks / Follow-ups
- Files with side effects or environment coupling: PlayerPage.tsx.
