# Context: src/features/library

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-08T07:48:59.702Z

## File Summaries
- **AddVideoForm.tsx** (UI component/module): AddVideoForm.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useCallback, useEffect, useOnlineStatus, useRef, useState.
- **ClipboardAddDialog.tsx** (UI component/module): ClipboardAddDialog.
  - Dependencies: @chakra-ui, lucide-react.
  - Hooks: useClipboardYouTubeDetection.
- **continueWatching.ts** (Logic module): ContinueWatchingItem, computeContinueWatchingItems.
  - Dependencies: local modules only.
  - No hook usage detected.
- **ContinueWatchingSection.tsx** (UI component/module): ContinueWatchingSection.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useNavigate, useState.
- **libraryFilters.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **libraryFilters.ts** (Logic module): LibraryStatusFilter, LibrarySort, TagFilter, LibraryFilterState, DEFAULT_LIBRARY_FILTERS.
  - Dependencies: local modules only.
  - No hook usage detected.
- **LibraryGrid.tsx** (UI component/module): LibraryFilter, LibraryGridItem, LibraryGrid.
  - Dependencies: @chakra-ui, lucide-react.
  - Hooks: useLibraryData.
- **onboardingState.ts** (Logic module): ONBOARDING_DONE_KEY, SAMPLE_PLAYLIST_URL, isOnboardingDone, markOnboardingDone, setOnboardingVisibleOnScreen.
  - Dependencies: react.
  - Hooks: useIsOnboardingVisible, useSyncExternalStore.
  - Notes: OWNER: replace with a public educational YouTube playlist URL to enable the sample action
- **OnboardingWelcome.tsx** (UI component/module): OnboardingWelcome.
  - Dependencies: @chakra-ui, lucide-react, react-router-dom.
  - No hook usage detected.
- **PlaylistCard.tsx** (UI component/module): PlaylistCard.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useNavigate, useState.
- **PlaylistDeleteDialog.tsx** (UI component/module): PlaylistDeleteDialog.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useState.
- **PlaylistHeader.tsx** (UI component/module): PlaylistHeader.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **SkeletonCard.tsx** (UI component/module): SkeletonCard.
  - Dependencies: @chakra-ui.
  - No hook usage detected.
- **VideoCard.tsx** (UI component/module): VideoCard.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useNavigate, useState, useSubjectTags.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom, vitest.
- AddVideoForm.tsx imports local modules: ../../hooks/useOnlineStatus, ../../services/offlineAddQueue, ../../services/youtube, ../../utils/toast.
- ClipboardAddDialog.tsx imports local modules: ../../components/ui/dialog, ../../hooks/useClipboardYouTubeDetection, ../../utils/duration.
- continueWatching.ts imports local modules: ../../db/db.
- ContinueWatchingSection.tsx imports local modules: ../../utils/duration, ../../utils/thumbnail, ./continueWatching.
- libraryFilters.test.ts imports local modules: ../../db/db, ./libraryFilters.
- libraryFilters.ts imports local modules: ../../db/db, ../../utils/subjectTags, ./LibraryGrid.
- LibraryGrid.tsx imports local modules: ../../components/ErrorBoundary, ../../components/ui/VirtualizedGrid, ../../db/db, ../../hooks/useLibraryData, ./PlaylistCard, ./SkeletonCard, ./VideoCard.
- onboardingState.ts imports local modules: ../../utils/storage.
- OnboardingWelcome.tsx imports local modules: ./onboardingState.
- PlaylistCard.tsx imports local modules: ../../db/db, ../../services/playlistAutoSyncLogic, ../../utils/duration, ../../utils/thumbnail, ../../utils/toast, ./PlaylistDeleteDialog.
- PlaylistDeleteDialog.tsx imports local modules: ../../components/ui/dialog, ../../db/db, ../../utils/duration.
- PlaylistHeader.tsx imports local modules: ../../db/db, ../../services/playlistAutoSyncLogic, ../../utils/duration.
- VideoCard.tsx imports local modules: ../../db/db, ../../services/pendingDeletes, ../../services/playlistAutoSyncLogic, ../../utils/duration, ../../utils/subjectTags, ../../utils/thumbnail, ../../utils/toast.

## Risks / Follow-ups
- Files with side effects or environment coupling: AddVideoForm.tsx.
