# Context: src/pages

## Purpose
- Route-level React pages that compose features into full screens.
- Generated on: 2026-12-05T20:39:58.370Z

## File Summaries
- **AnalyticsPage.tsx** (UI component/module): AnalyticsPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useAuthSession, useCallback, useEffect, useMemo, useState, useStudySummary, useVideoLogSyncStatus.
- **LibraryPage.tsx** (UI component/module): LibraryPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useBreakpointValue, useCallback, useClipboardYouTubeDetection, useDebouncedValue, useEffect, useLibraryData, useMemo, useOnlineStatus, useRef, useSearchParams, useState.
  - Notes: Keep URL ?q= in sync with debounced search
- **PlayerPage.tsx** (UI component/module): PlayerPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useBreakpointValue, useCallback, useEffect, useFocusMode, useFocusTimer, useLayoutEffect, useNavigate, useParams, usePlayerState, usePlayerVideo, useRef, useSessionTracker, useState, useStudySummary, useTheaterAndFocus.
  - Notes: Ignore if player isn't ready
- **PlaylistPage.tsx** (UI component/module): PlaylistPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useOnlineStatus, useParams, useState.
- **SearchPage.tsx** (UI component/module): SearchPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useOnlineStatus, useRef, useSearchParams, useState.
  - Notes: Ignore sessionStorage quota or private-mode errors

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom.
- AnalyticsPage.tsx imports local modules: ../components/ui/dialog, ../db/db, ../features/analytics/BestStudyHoursCard, ../features/analytics/DailyGoalHistoryCard, ../features/analytics/PlaylistCompletionCard, ../features/analytics/StatCard, ../features/analytics/StudyHeatmap, ../features/analytics/SubjectBreakdownCard, ../features/analytics/analyticsSelectors, ../hooks/useAuthSession, ../hooks/useStudySummary, ../hooks/useVideoLogSyncStatus, ../services/pendingDeletes, ../services/syncErrors, ../services/videoLogSync, ../utils/duration, ../utils/exportCsv, ../utils/studyStats.
- LibraryPage.tsx imports local modules: ../components/ui/MobileBottomSheet, ../components/ui/dialog, ../features/library/AddVideoForm, ../features/library/ClipboardAddDialog, ../features/library/ContinueWatchingSection, ../features/library/LibraryGrid, ../features/library/OnboardingWelcome, ../features/library/continueWatching, ../features/library/libraryFilters, ../features/library/onboardingState, ../features/player/playerConstants, ../hooks/useClipboardYouTubeDetection, ../hooks/useDebouncedValue, ../hooks/useLibraryData, ../hooks/useOnlineStatus, ../services/youtube, ../utils/toast.
- PlayerPage.tsx imports local modules: ../components/ui/MobileBottomSheet, ../db/db, ../features/player/FocusModeBar, ../features/player/InThisVideoPanel, ../features/player/PlayerDetails, ../features/player/PlayerEmbed, ../features/player/PlayerHeader, ../features/player/PlayerMain, ../features/player/SessionSummaryDialog, ../features/player/ShortcutsHelpDialog, ../features/player/VideoNotesPanel, ../features/study/FocusTimerWidget, ../features/study/useFocusTimer, ../hooks/useFocusMode, ../hooks/usePlayerState, ../hooks/usePlayerVideo, ../hooks/useSessionTracker, ../hooks/useStudySummary, ../hooks/useTheaterAndFocus.
- PlaylistPage.tsx imports local modules: ../components/ui/ConfirmDialog, ../components/ui/VirtualizedGrid, ../db/db, ../features/library/PlaylistDeleteDialog, ../features/library/PlaylistHeader, ../features/library/SkeletonCard, ../features/library/VideoCard, ../hooks/useOnlineStatus, ../services/pendingDeletes, ../services/playlistAutoSync, ../utils/toast.
- SearchPage.tsx imports local modules: ../components/ui/FilterPills, ../db/db, ../features/library/SkeletonCard, ../features/search/SearchPreviewModal, ../features/search/SearchResultCard, ../features/search/searchHistory, ../hooks/useOnlineStatus, ../services/pendingDeletes, ../services/youtube, ../utils/toast.

## Risks / Follow-ups
- Files with side effects or environment coupling: LibraryPage.tsx, PlayerPage.tsx, PlaylistPage.tsx, SearchPage.tsx.
