# Context: src/db

## Purpose
- Persistence models and client-side database access.
- Generated on: 2026-12-05T20:39:58.354Z

## File Summaries
- **db.ts** (Database): VideoTag, VideoChapter, Video, Playlist, AUTOSYNC_UPGRADED_TOAST_KEY.
  - Dependencies: dexie.
  - No hook usage detected.
  - Notes: Latest study session timestamp (ms) keyed by videoId
- **db.upgrade.test.ts** (Database): No obvious exported symbols.
  - Dependencies: dexie, fake-indexeddb, vitest.
  - No hook usage detected.
  - Notes: Create and seed a v9 database

## Data Flow and Dependencies
- External dependencies referenced here: dexie, fake-indexeddb, vitest.
- db.ts imports local modules: ../utils/studyStats.
- db.upgrade.test.ts imports local modules: ./db.

## Risks / Follow-ups
- Files with side effects or environment coupling: db.ts, db.upgrade.test.ts.
