# Context: src/utils

## Purpose
- Pure helpers and utility logic used by multiple modules.
- Generated on: 2026-12-02T07:50:49.836Z

## File Summaries
- **date.ts** (Logic module): toDateString, today, daysAgo, dateRange, monthName.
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

## Data Flow and Dependencies
- External dependencies referenced here: none.
- exportCsv.ts imports local modules: ../db/db, ./date.

## Risks / Follow-ups
- No obvious high-risk patterns detected from static scan; validate with runtime tests.
