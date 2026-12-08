# Context: src/pages

## Purpose
- Route-level React pages that compose features into full screens.
- Generated on: 2026-12-08T07:48:59.692Z

## File Summaries
- **AnalyticsPage.tsx** (UI component/module): AnalyticsPage, StudyHeatmap, SubjectBreakdownCard, BestStudyHoursCard, DailyGoalHistoryCard.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useAuthSession, useCallback, useEffect, useMemo, useState, useStudySummary, useVideoLogSyncStatus.
- **LibraryPage.tsx** (UI component/module): LibraryPage, AddVideoForm.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useBreakpointValue, useCallback, useClipboardYouTubeDetection, useDebouncedValue, useEffect, useLibraryData, useMemo, useOnlineStatus, useRef, useSearchParams, useState, useSubjectTags.
  - Notes: Keep URL ?q= in sync with debounced search
- **NotFoundPage.tsx** (UI component/module): NotFoundPage.
  - Dependencies: @chakra-ui, lucide-react, react-router-dom.
  - No hook usage detected.
- **PlayerPage.tsx** (UI component/module): PlayerPage, SessionSummaryDialog, ShortcutsHelpDialog.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useBreakpointValue, useCallback, useEffect, useFocusMode, useLayoutEffect, useNavigate, useOnlineStatus, useParams, usePlayerState, usePlayerVideo, useRef, useSessionTracker, useState, useStudySummary, useTheaterAndFocus.
  - Notes: Ignore if player isn't ready
- **PlaylistPage.tsx** (UI component/module): PlaylistPage.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useOnlineStatus, useParams, useState.
- **SearchPage.tsx** (UI component/module): SearchPage, SearchPreviewModal.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useCallback, useEffect, useMemo, useNavigate, useOnlineStatus, useRef, useSearchParams, useState.
  - Notes: Ignore sessionStorage quota or private-mode errors

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom.
- AnalyticsPage.tsx imports local modules: ../components/ErrorBoundary, ../components/ui/dialog, ../db/db, ../features/analytics/StatCard, ../features/analytics/analyticsSelectors, ../hooks/useAuthSession, ../hooks/useStudySummary, ../hooks/useVideoLogSyncStatus, ../services/pendingDeletes, ../services/syncErrors, ../services/videoLogSync, ../utils/duration, ../utils/studyStats.
- LibraryPage.tsx imports local modules: ../components/ui/MobileBottomSheet, ../components/ui/dialog, ../db/backup, ../db/backupReminder, ../features/library/ClipboardAddDialog, ../features/library/ContinueWatchingSection, ../features/library/LibraryGrid, ../features/library/OnboardingWelcome, ../features/library/continueWatching, ../features/library/libraryFilters, ../features/library/onboardingState, ../hooks/useClipboardYouTubeDetection, ../hooks/useDebouncedValue, ../hooks/useLibraryData, ../hooks/useOnlineStatus, ../services/youtube, ../utils/storage, ../utils/subjectTags, ../utils/toast.
- PlayerPage.tsx imports local modules: ../components/ErrorBoundary, ../components/ui/MobileBottomSheet, ../db/db, ../features/player/FocusModeBar, ../features/player/InThisVideoPanel, ../features/player/PlayerDetails, ../features/player/PlayerEmbed, ../features/player/PlayerHeader, ../features/player/PlayerMain, ../features/player/VideoNotesPanel, ../features/study/PlayerFocusTimerIsland, ../hooks/useFocusMode, ../hooks/useOnlineStatus, ../hooks/usePlayerState, ../hooks/usePlayerVideo, ../hooks/useSessionTracker, ../hooks/useStudySummary, ../hooks/useTheaterAndFocus, ../services/crossTab, ../services/youtube, ../utils/toast.
- PlaylistPage.tsx imports local modules: ../components/ErrorBoundary, ../components/ui/ConfirmDialog, ../components/ui/VirtualizedGrid, ../db/db, ../features/library/PlaylistDeleteDialog, ../features/library/PlaylistHeader, ../features/library/SkeletonCard, ../features/library/VideoCard, ../hooks/useOnlineStatus, ../services/crossTab, ../services/pendingDeletes, ../services/playlistAutoSync, ../services/youtube, ../utils/toast.
- SearchPage.tsx imports local modules: ../components/ErrorBoundary, ../components/ui/FilterPills, ../components/ui/VirtualizedGrid, ../db/db, ../features/library/SkeletonCard, ../features/search/SearchResultCard, ../features/search/searchHistory, ../hooks/useOnlineStatus, ../services/fetchJson, ../services/pendingDeletes, ../services/youtube, ../utils/toast.

## Risks / Follow-ups
- Files with side effects or environment coupling: LibraryPage.tsx, PlaylistPage.tsx, SearchPage.tsx.
