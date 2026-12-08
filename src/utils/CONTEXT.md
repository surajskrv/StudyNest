# Context: src/utils

## Purpose
- Pure helpers and utility logic used by multiple modules.
- Generated on: 2026-12-08T07:48:59.697Z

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
- **id.ts** (Logic module): generateId.
  - Dependencies: local modules only.
  - No hook usage detected.
- **storage.ts** (Logic module): safeGetStorage, safeSetStorage, safeRemoveStorage.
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
- **subjectTags.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
  - Notes: Re-creating matching label returns existing tag without duplicate
- **subjectTags.ts** (Logic module): SubjectTagOption, CUSTOM_TAGS_STORAGE_KEY, TAGS_CHANGED_EVENT, BUILTIN_SUBJECT_TAGS, LEGACY_CUSTOM_TAG.
  - Dependencies: react.
  - Hooks: useEffect, useState, useSubjectTags.
- **thumbnail.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **thumbnail.ts** (Logic module): toGridThumbnailUrl.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: * Downscales high-resolution YouTube thumbnail URLs (`maxresdefault`, `sddefault`, `hqdefault`) * to `mqdefault` (320x180) for card grids so lists transfer ~...
- **toast.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **toast.ts** (Logic module): ERROR_TOAST_DEDUPE_MS, toaster, shouldShowDeduplicatedToast, __resetToastDedupeForTests, showSuccessToast.
  - Dependencies: @chakra-ui.
  - No hook usage detected.
  - Notes: Prune expired entries occasionally so the map stays small

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, react, vitest.
- exportCsv.ts imports local modules: ../db/db, ../db/sanitize, ./date, ./studyStats.
- studyStats.test.ts imports local modules: ./date, ./studyStats.
- studyStats.ts imports local modules: ../db/db, ./date, ./storage.
- subjectTags.test.ts imports local modules: ./subjectTags.
- subjectTags.ts imports local modules: ./storage.
- thumbnail.test.ts imports local modules: ./thumbnail.
- toast.test.ts imports local modules: ./toast.

## Risks / Follow-ups
- Files with side effects or environment coupling: storage.ts, studyStats.ts, subjectTags.test.ts, subjectTags.ts.
