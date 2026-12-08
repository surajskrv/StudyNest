# Context: src/features/study

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-08T07:48:59.707Z

## File Summaries
- **FocusTimerWidget.tsx** (UI component/module): FocusTimerWidget.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useEffect, useFocusTimer, useRef, useState.
- **PlayerFocusTimerIsland.tsx** (UI component/module): PlayerFocusTimerIsland.
  - Dependencies: react.
  - Hooks: useFocusTimer.
  - Notes: * Isolates per-second focus timer ticks inside this leaf component so countdown updates * never re-render the parent PlayerPage or video embed tree.
- **useFocusTimer.ts** (React hook): FOCUS_TIMER_PRESETS, useFocusTimer.
  - Dependencies: react.
  - Hooks: useCallback, useEffect, useFocusTimer, useRef, useState.
  - Notes: Ignore if audio context is blocked

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react.
- FocusTimerWidget.tsx imports local modules: ../../utils/duration, ./useFocusTimer.
- PlayerFocusTimerIsland.tsx imports local modules: ./FocusTimerWidget, ./useFocusTimer.
- useFocusTimer.ts imports local modules: ../../utils/storage, ../../utils/toast.

## Risks / Follow-ups
- Files with side effects or environment coupling: FocusTimerWidget.tsx, useFocusTimer.ts.
