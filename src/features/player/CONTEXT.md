# Context: src/features/player

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-01T16:43:05.253Z

## File Summaries
- **PlayerEmbed.tsx** (UI component/module): PlayerEmbed.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useLayoutEffect, useRef, useState.
  - Notes: Store callbacks in refs to avoid re-triggering effects
- **VideoNotesPanel.tsx** (UI component/module): VideoNotesPanel.
  - Dependencies: @chakra-ui, lucide-react, react, uuid.
  - Hooks: useCallback, useEffect, useState.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, uuid.
- VideoNotesPanel.tsx imports local modules: ../../db/db, ../../utils/duration.

## Risks / Follow-ups
- Files with side effects or environment coupling: PlayerEmbed.tsx.
