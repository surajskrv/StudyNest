# Context: src/features/analytics

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-02T07:50:49.837Z

## File Summaries
- **StatCard.tsx** (UI component/module): StatCard.
  - Dependencies: @chakra-ui, react.
  - No hook usage detected.
- **StudyHeatmap.tsx** (UI component/module): StudyHeatmap.
  - Dependencies: @chakra-ui, react.
  - Hooks: useMemo.
- **SubjectBreakdownCard.tsx** (UI component/module): SubjectBreakdownItem, SubjectBreakdownCard.
  - Dependencies: @chakra-ui.
  - No hook usage detected.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, react.
- StudyHeatmap.tsx imports local modules: ../../utils/date, ../../utils/duration.
- SubjectBreakdownCard.tsx imports local modules: ../../utils/duration.

## Risks / Follow-ups
- No obvious high-risk patterns detected from static scan; validate with runtime tests.
