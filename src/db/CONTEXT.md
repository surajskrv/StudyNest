# Context: src/db

## Purpose
- Persistence models and client-side database access.
- Generated on: 2026-12-08T07:48:59.685Z

## File Summaries
- **backup.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: dexie, fake-indexeddb, vitest.
  - No hook usage detected.
  - Notes: Wipe database completely
- **backup.ts** (Logic module): MAX_BACKUP_FILE_BYTES, BACKUP_WRITE_CHUNK_SIZE, BACKUP_SETTINGS_KEYS, BackupSettingsKey, BackupSettings.
  - Dependencies: dexie.
  - No hook usage detected.
  - Notes: Omit auto-increment id on replace so IndexedDB assigns clean contiguous IDs
- **backupReminder.ts** (Logic module): LAST_BACKUP_AT_KEY, BACKUP_REMINDER_DISMISSED_AT_KEY, BACKUP_REMINDER_MIN_VIDEOS, getLastBackupTimestamp, shouldShowBackupReminder.
  - Dependencies: local modules only.
  - No hook usage detected.
- **dailyStats.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
  - Notes: Session s1 updated three times as it grows (simulating 10s interval saves)
- **dailyStats.ts** (Logic module): DailyStat, SessionVideoMeta, createEmptyDailyStat, applySessionToDailyStatMap, recomputeDailyStats.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: * Applies (+1) or subtracts (-1) a single session's contribution into a date-keyed DailyStat map. * Used identically for both full backfill/rebuild and incre...
- **db.integration.test.ts** (Database): No obvious exported symbols.
  - Dependencies: dexie, fake-indexeddb, vitest.
  - No hook usage detected.
  - Notes: Aggregate dailyStats remain intact after cleaning up watched/deleted videos
- **db.ts** (Database): SESSION_SAVED_EVENT, VideoTag, VideoChapter, Video, Playlist.
  - Dependencies: dexie.
  - No hook usage detected.
  - Notes: Latest study session timestamp (ms) keyed by videoId
- **db.upgrade.test.ts** (Database): No obvious exported symbols.
  - Dependencies: dexie, fake-indexeddb, vitest.
  - No hook usage detected.
  - Notes: Create and seed a v9 database
- **dbHealth.ts** (Database): DbHealthStatus, DbErrorKind, DbHealthState, getDbHealthState, subscribeDbHealth.
  - Dependencies: react.
  - Hooks: useDbHealth, useSyncExternalStore.
  - Notes: Ignore browser storage API failures in restricted contexts
- **DbRecoveryScreen.tsx** (UI component/module): DbRecoveryScreen.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useState.
- **sanitize.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **sanitize.ts** (Logic module): MAX_SANITIZED_SESSION_SECONDS, MAX_VIDEO_DURATION_SECONDS, sanitizeVideo, sanitizePlaylist, sanitizeStudySession.
  - Dependencies: local modules only.
  - No hook usage detected.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, dexie, fake-indexeddb, lucide-react, react, vitest.
- backup.test.ts imports local modules: ./backup, ./backupReminder, ./db.
- backup.ts imports local modules: ../services/crossTab, ../utils/date, ../utils/storage, ./backupReminder, ./dailyStats, ./db, ./sanitize.
- backupReminder.ts imports local modules: ../utils/storage.
- dailyStats.test.ts imports local modules: ../utils/date, ./dailyStats, ./db.
- dailyStats.ts imports local modules: ../utils/date, ../utils/studyStats, ./db.
- db.integration.test.ts imports local modules: ../services/pendingDeletes, ./backup, ./db.
- db.ts imports local modules: ../services/crossTab, ./dailyStats, ./sanitize.
- db.upgrade.test.ts imports local modules: ./db.
- dbHealth.ts imports local modules: ../utils/storage, ./db, ./sanitize.
- DbRecoveryScreen.tsx imports local modules: ./dbHealth.
- sanitize.test.ts imports local modules: ./sanitize.
- sanitize.ts imports local modules: ../utils/subjectTags, ./db.

## Risks / Follow-ups
- Files with side effects or environment coupling: DbRecoveryScreen.tsx, backup.test.ts, backup.ts, db.integration.test.ts, db.ts, db.upgrade.test.ts, dbHealth.ts.
