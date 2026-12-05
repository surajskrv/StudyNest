# Context: src/utils

## Purpose
- Pure helpers and utility logic used by multiple modules.
- Generated on: 2026-12-05T20:39:58.379Z

## File Summaries
- **date.ts** (Logic module): toDateString, localDateKey, today, daysAgo, dateRange.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: Get YYYY-MM-DD string for a Date in local timezone
- **duration.ts** (Logic module): parseDuration, formatDuration, formatDurationHuman.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: Parse ISO 8601 duration (PT#H#M#S) to total seconds
- **exportCsv.ts** (Logic module): No obvious exported symbols.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: Escape a CSV field per RFC 4180
- **storage.ts** (Logic module): safeGetStorage, safeSetStorage.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: Ignore storage quota or private-mode errors
- **studyStats.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
  - Notes: 23:40 to 00:40 next day -> 20m before midnight (1/3), 40m after midnight (2/3)
- **studyStats.ts** (Logic module): DAILY_GOAL_MINUTES_STORAGE_KEY, DAILY_GOAL_CHANGED_EVENT, DAILY_GOAL_OPTIONS, getDailyGoalMinutes, setDailyGoalMinutes.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: * Split a session's focusedDurationSeconds across local calendar days * proportionally when startTime and endTime cross local midnight.
- **toast.ts** (Logic module): toaster, showSuccessToast, showErrorToast, showActionToast, showUndoToast.
  - Dependencies: @chakra-ui.
  - No hook usage detected.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, vitest.
- exportCsv.ts imports local modules: ../db/db, ./date, ./studyStats.
- studyStats.test.ts imports local modules: ./date, ./studyStats.
- studyStats.ts imports local modules: ../db/db, ./date, ./storage.

## Risks / Follow-ups
- Files with side effects or environment coupling: storage.ts, studyStats.ts.
