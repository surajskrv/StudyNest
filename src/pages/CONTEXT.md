# Context: src/pages

## Purpose
- Route-level React pages that compose features into full screens.
- Generated on: 2026-12-01T16:43:05.234Z

## File Summaries
- **AnalyticsPage.tsx** (UI component/module): AnalyticsPage.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useAuthSession, useCallback, useEffect, useMemo, useState.
  - Notes: Calculate current streak (consecutive days ending today or yesterday)
- **LibraryPage.tsx** (UI component/module): LibraryPage.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useCallback, useClipboardYouTubeDetection, useEffect, useMemo, useState.
  - Notes: Clipboard detection hook
- **PlayerPage.tsx** (UI component/module): PlayerPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useParams, useRef, useSessionTracker, useState.
  - Notes: Load sibling videos for navigation
- **PlaylistPage.tsx** (UI component/module): PlaylistPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useParams, useState.
  - Notes: Watched videos sink to bottom
- **SearchPage.tsx** (UI component/module): SearchPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useNavigate, useState.
  - Notes: Mark already-in-library videos

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom.
- AnalyticsPage.tsx imports local modules: ../components/ui/dialog, ../db/db, ../features/analytics/StudyHeatmap, ../hooks/useAuthSession, ../services/videoLogSync, ../utils/duration, ../utils/exportCsv.
- LibraryPage.tsx imports local modules: ../db/db, ../features/library/AddVideoForm, ../features/library/ClipboardAddDialog, ../features/library/LibraryGrid, ../hooks/useClipboardYouTubeDetection, ../services/youtube.
- PlayerPage.tsx imports local modules: ../db/db, ../features/player/PlayerEmbed, ../features/player/VideoNotesPanel, ../hooks/useSessionTracker, ../services/videoLogSync, ../services/videoLogTypes, ../utils/date, ../utils/duration.
- PlaylistPage.tsx imports local modules: ../db/db, ../features/library/SkeletonCard, ../features/library/VideoCard.
- SearchPage.tsx imports local modules: ../db/db, ../services/youtube.

## Risks / Follow-ups
- Files with side effects or environment coupling: PlayerPage.tsx.
