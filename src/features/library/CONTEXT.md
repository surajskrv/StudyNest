# Context: src/features/library

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-02T08:03:01.480Z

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
- **PlaylistCard.tsx** (UI component/module): PlaylistCard.
  - Dependencies: @chakra-ui, lucide-react, react-router-dom.
  - Hooks: useNavigate.
- **PlaylistHeader.tsx** (UI component/module): PlaylistHeader.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **SkeletonCard.tsx** (UI component/module): SkeletonCard.
  - Dependencies: @chakra-ui.
  - No hook usage detected.
- **VideoCard.tsx** (UI component/module): VideoCard.
  - Dependencies: @chakra-ui, lucide-react, react-router-dom.
  - Hooks: useNavigate.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom.
- AddVideoForm.tsx imports local modules: ../../services/youtube.
- ClipboardAddDialog.tsx imports local modules: ../../components/ui/dialog, ../../hooks/useClipboardYouTubeDetection, ../../utils/duration.
- LibraryGrid.tsx imports local modules: ../../db/db, ./PlaylistCard, ./VideoCard.
- PlaylistCard.tsx imports local modules: ../../db/db.
- PlaylistHeader.tsx imports local modules: ../../db/db.
- VideoCard.tsx imports local modules: ../../db/db, ../../utils/duration.

## Risks / Follow-ups
- No obvious high-risk patterns detected from static scan; validate with runtime tests.
