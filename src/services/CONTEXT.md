# Context: src/services

## Purpose
- External integration and API-facing logic.
- Generated on: 2026-12-02T11:14:27.698Z

## File Summaries
- **auth.ts** (Logic module): onAuthStateChange.
  - Dependencies: @supabase.
  - No hook usage detected.
- **supabaseClient.ts** (Logic module): hasSupabaseConfig, getSupabaseClient.
  - Dependencies: @supabase.
  - No hook usage detected.
- **videoLogMerge.ts** (Logic module): makeVideoLogKey.
  - Dependencies: local modules only.
  - No hook usage detected.
- **videoLogSync.ts** (Logic module): initializeVideoLogSync, queueVideoWatchEntry, getVideoLogSyncStatus, subscribeVideoLogSyncStatus.
  - Dependencies: local modules only.
  - No hook usage detected.
- **videoLogTypes.ts** (Logic module): VideoWatchEntry, isSubjectTag, isValidVideoWatchEntry.
  - Dependencies: local modules only.
  - No hook usage detected.
- **youtube.ts** (Logic module): parseYouTubeUrl, SearchResult.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: ─── URL Parsing ─────────────────────────────────────────────────────

## Data Flow and Dependencies
- External dependencies referenced here: @supabase.
- auth.ts imports local modules: ./supabaseClient.
- videoLogMerge.ts imports local modules: ./videoLogTypes.
- videoLogSync.ts imports local modules: ../db/db, ./auth, ./supabaseClient, ./videoLogMerge, ./videoLogTypes.
- youtube.ts imports local modules: ../db/db.

## Risks / Follow-ups
- Files with side effects or environment coupling: auth.ts, videoLogSync.ts, youtube.ts.
