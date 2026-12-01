# Context: src/features/library

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-01T16:43:05.250Z

## File Summaries
- **AddVideoForm.tsx** (UI component/module): AddVideoForm.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useCallback, useState.
- **ClipboardAddDialog.tsx** (UI component/module): ClipboardAddDialog.
  - Dependencies: @chakra-ui, lucide-react.
  - Hooks: useClipboardYouTubeDetection.
- **LibraryGrid.tsx** (UI component/module): LibraryGridItem, LibraryGrid.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
  - Notes: When searching, don't show skeletons
- **PlaylistCard.tsx** (UI component/module): PlaylistCard.
  - Dependencies: @chakra-ui, lucide-react, react-router-dom.
  - Hooks: useNavigate.
- **SkeletonCard.tsx** (UI component/module): SkeletonCard.
  - Dependencies: @chakra-ui.
  - No hook usage detected.
- **VideoCard.tsx** (UI component/module): VideoCard.
  - Dependencies: @chakra-ui, lucide-react, react-router-dom.
  - Hooks: useNavigate.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom.
- AddVideoForm.tsx imports local modules: ../../services/youtube.
- ClipboardAddDialog.tsx imports local modules: ../../components/ui/dialog, ../../hooks/useClipboardYouTubeDetection.
- LibraryGrid.tsx imports local modules: ../../db/db, ./PlaylistCard, ./SkeletonCard, ./VideoCard.
- PlaylistCard.tsx imports local modules: ../../db/db.
- VideoCard.tsx imports local modules: ../../db/db, ../../utils/duration.

## Risks / Follow-ups
- No obvious high-risk patterns detected from static scan; validate with runtime tests.
