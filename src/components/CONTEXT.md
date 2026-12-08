# Context: src/components

## Purpose
- Reusable UI building blocks shared across the app.
- Generated on: 2026-12-08T07:48:59.682Z

## File Summaries
- **ErrorBoundary.test.ts** (Logic module): No obvious exported symbols.
  - Dependencies: vitest.
  - No hook usage detected.
- **ErrorBoundary.tsx** (UI component/module): ErrorFallbackContext, CompactErrorFallback, ErrorBoundary, DefaultErrorFallback.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useState.
  - Notes: Clipboard unavailable
- **errorBoundaryUtils.ts** (Logic module): haveResetKeysChanged.
  - Dependencies: local modules only.
  - No hook usage detected.
- **NavBar.tsx** (UI component/module): NavBar.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useAuthSession, useLocation, useOnlineStatus, useState, useStudySummary, useVideoLogSyncStatus.
- **SettingsDataSection.tsx** (UI component/module): SettingsDataSection.
  - Dependencies: @chakra-ui, lucide-react, react.
  - Hooks: useDbHealth, useEffect, useRef, useState.
- **SettingsDialog.tsx** (UI component/module): SettingsDialog.
  - Dependencies: @chakra-ui, @supabase, lucide-react, react.
  - Hooks: useErrorLog, useState.
- **SyncStatusBadge.tsx** (UI component/module): SyncStatusChip, SyncStatusPanel.
  - Dependencies: @chakra-ui, @supabase, lucide-react, react.
  - Hooks: useEffect, useState, useThirtySecondTicker.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, @supabase, lucide-react, react, react-router-dom, vitest.
- ErrorBoundary.test.ts imports local modules: ./ErrorBoundary, ./errorBoundaryUtils.
- ErrorBoundary.tsx imports local modules: ../services/errorLog, ./errorBoundaryUtils.
- NavBar.tsx imports local modules: ../hooks/useAuthSession, ../hooks/useOnlineStatus, ../hooks/useStudySummary, ../hooks/useVideoLogSyncStatus, ../routes/prefetch, ../services/syncErrors, ../services/videoLogSync, ../utils/duration, ../utils/storage, ./SyncStatusBadge, ./ui/dialog.
- SettingsDataSection.tsx imports local modules: ../db/backup, ../db/backupReminder, ../db/db, ../db/dbHealth, ../utils/duration, ../utils/toast.
- SettingsDialog.tsx imports local modules: ../services/auth, ../services/errorLog, ../utils/studyStats, ./SettingsDataSection, ./SyncStatusBadge, ./ui/dialog.
- SyncStatusBadge.tsx imports local modules: ../services/syncErrors.

## Risks / Follow-ups
- Files with side effects or environment coupling: ErrorBoundary.tsx, SettingsDialog.tsx, SyncStatusBadge.tsx.
