# Context: src/features/search

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-07T07:45:27.110Z

## File Summaries
- **searchHistory.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
  - Notes: Re-searching an older item in different case moves it to front
- **searchHistory.ts** (Logic module): RECENT_SEARCHES_KEY, MAX_RECENT_SEARCHES, addRecentSearch, removeRecentSearch, loadRecentSearches.
  - Dependencies: local modules only.
  - No hook usage detected.
- **SearchPreviewModal.tsx** (UI component/module): SearchPreviewModal.
  - Dependencies: @chakra-ui, lucide-react.
  - Hooks: useBreakpointValue.
- **SearchResultCard.tsx** (UI component/module): SearchResultCard.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useState.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, vitest.
- searchHistory.test.ts imports local modules: ./searchHistory.
- searchHistory.ts imports local modules: ../../utils/storage.
- SearchPreviewModal.tsx imports local modules: ../../components/ui/MobileBottomSheet, ../../components/ui/dialog, ../../services/youtube.
- SearchResultCard.tsx imports local modules: ../../services/youtube, ../../utils/thumbnail.

## Risks / Follow-ups
- No obvious high-risk patterns detected from static scan; validate with runtime tests.
