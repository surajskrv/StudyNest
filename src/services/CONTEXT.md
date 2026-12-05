# Context: src/services

## Purpose
- External integration and API-facing logic.
- Generated on: 2026-12-05T20:39:58.376Z

## File Summaries
- **auth.ts** (Logic module): onAuthStateChange.
  - Dependencies: @supabase.
  - No hook usage detected.
- **pendingDeletes.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - Hooks: useFakeTimers, useRealTimers.
  - Notes: Double delete same item: no-op
- **pendingDeletes.ts** (Logic module): PendingDeleteKind, SchedulePendingDeleteOptions, schedulePendingDelete, undoPendingDelete, isPendingDelete.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: * Flush and commit all currently pending deletes immediately. * Called before starting a new delete, on route change, and on pagehide.
- **playlistAutoSync.ts** (Logic module): PLAYLIST_SYNCED_EVENT, SyncPlaylistResult, initializePlaylistAutoSync.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: Keep snippet info and let playback backfill duration if metadata call fails
- **playlistAutoSyncLogic.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **playlistAutoSyncLogic.ts** (Logic module): DEFAULT_SYNC_INTERVAL_MINUTES, QUOTA_COOLDOWN_MS, MAX_BACKOFF_MS, NEW_SYNC_VIDEO_WINDOW_MS, computeBackoffDelayMs.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: * Exponential backoff for repeated playlist sync failures: * 1st failure -> 5m, 2nd -> 15m, 3rd+ -> 60m (capped at 1 hour).
- **supabaseClient.ts** (Logic module): hasSupabaseConfig, getSupabaseClient.
  - Dependencies: @supabase.
  - No hook usage detected.
- **syncErrors.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **syncErrors.ts** (Logic module): SyncErrorAction, SyncStatusSnapshot, SyncTone, ResolvedSyncView, SyncErrorDescription.
  - Dependencies: @supabase.
  - No hook usage detected.
  - Notes: * Maps raw sync / auth / network errors into calm, plain-language guidance. * Never exposes Supabase, RLS, environment variable names, or stack traces.
- **videoLogMerge.ts** (Logic module): makeVideoLogKey.
  - Dependencies: local modules only.
  - No hook usage detected.
- **videoLogSync.ts** (Logic module): initializeVideoLogSync, queueVideoWatchEntry, getVideoLogSyncStatus, subscribeVideoLogSyncStatus.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: Synced watch logs are keyed by (video_id, local watched_date) over the last 45 days.
- **videoLogTypes.ts** (Logic module): VideoWatchEntry, isSubjectTag, isValidVideoWatchEntry.
  - Dependencies: local modules only.
  - No hook usage detected.
- **youtube.ts** (Logic module): parseYouTubeUrl, ApiHttpError, PlaylistSyncItem, PlaylistSyncResponse, SearchResult.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: ─── URL Parsing ─────────────────────────────────────────────────────

## Data Flow and Dependencies
- External dependencies referenced here: @supabase, vitest.
- auth.ts imports local modules: ./supabaseClient.
- pendingDeletes.test.ts imports local modules: ./pendingDeletes.
- playlistAutoSync.ts imports local modules: ../db/db, ../utils/storage, ../utils/toast, ./playlistAutoSyncLogic, ./youtube.
- playlistAutoSyncLogic.test.ts imports local modules: ./playlistAutoSyncLogic.
- playlistAutoSyncLogic.ts imports local modules: ../db/db, ./youtube.
- syncErrors.test.ts imports local modules: ./syncErrors.
- videoLogMerge.ts imports local modules: ./videoLogTypes.
- videoLogSync.ts imports local modules: ../db/db, ../utils/date, ../utils/studyStats, ./auth, ./supabaseClient, ./videoLogMerge, ./videoLogTypes.
- youtube.ts imports local modules: ../db/db.

## Risks / Follow-ups
- Files with side effects or environment coupling: auth.ts, playlistAutoSync.ts, syncErrors.test.ts, syncErrors.ts, videoLogSync.ts, youtube.ts.
