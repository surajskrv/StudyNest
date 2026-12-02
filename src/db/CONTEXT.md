# Context: src/db

## Purpose
- Persistence models and client-side database access.
- Generated on: 2026-12-02T11:14:27.686Z

## File Summaries
- **db.ts** (Database): VideoTag, VideoChapter, Video, Playlist, StudySession.
  - Dependencies: dexie.
  - No hook usage detected.
  - Notes: Aggregate study minutes per day for heatmap

## Data Flow and Dependencies
- External dependencies referenced here: dexie.
- Internal module links: no local imports in this directory.

## Risks / Follow-ups
- Files with side effects or environment coupling: db.ts.
