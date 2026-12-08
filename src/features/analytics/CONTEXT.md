# Context: src/features/analytics

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-08T07:48:59.700Z

## File Summaries
- **analyticsSelectors.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
  - Notes: Sunday Dec 6, 2026 -> Monday is Nov 30, 2026
- **analyticsSelectors.ts** (Logic module): AnalyticsRange, ANALYTICS_RANGE_STORAGE_KEY, loadAnalyticsRange, saveAnalyticsRange, DeltaSummary.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: * Returns local Monday of the week containing `referenceDate`.
- **BestStudyHoursCard.tsx** (UI component/module): BestStudyHoursCard.
  - Dependencies: @chakra-ui, lucide-react.
  - No hook usage detected.
- **DailyGoalHistoryCard.tsx** (UI component/module): DailyGoalHistoryCard.
  - Dependencies: @chakra-ui.
  - No hook usage detected.
- **PlaylistCompletionCard.tsx** (UI component/module): PlaylistCompletionCard.
  - Dependencies: @chakra-ui, lucide-react, react-router-dom.
  - No hook usage detected.
- **StatCard.tsx** (UI component/module): StatCard.
  - Dependencies: @chakra-ui, react.
  - No hook usage detected.
- **StudyHeatmap.tsx** (UI component/module): StudyHeatmap.
  - Dependencies: @chakra-ui, react.
  - Hooks: useMemo.
- **SubjectBreakdownCard.tsx** (UI component/module): SubjectBreakdownCard.
  - Dependencies: @chakra-ui.
  - No hook usage detected.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, lucide-react, react, react-router-dom, vitest.
- analyticsSelectors.test.ts imports local modules: ../../db/dailyStats, ../../db/db, ../../utils/date, ./analyticsSelectors.
- analyticsSelectors.ts imports local modules: ../../db/db, ../../utils/date, ../../utils/duration, ../../utils/storage, ../../utils/studyStats, ../../utils/subjectTags.
- BestStudyHoursCard.tsx imports local modules: ../../utils/duration, ./analyticsSelectors.
- DailyGoalHistoryCard.tsx imports local modules: ../../utils/duration, ./analyticsSelectors.
- PlaylistCompletionCard.tsx imports local modules: ../../utils/duration, ./analyticsSelectors.
- StudyHeatmap.tsx imports local modules: ../../utils/date, ../../utils/duration.
- SubjectBreakdownCard.tsx imports local modules: ../../utils/duration.

## Risks / Follow-ups
- No obvious high-risk patterns detected from static scan; validate with runtime tests.
