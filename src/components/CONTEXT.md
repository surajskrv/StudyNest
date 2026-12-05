# Context: src/components

## Purpose
- Reusable UI building blocks shared across the app.
- Generated on: 2026-12-05T20:39:58.347Z

## File Summaries
- **ErrorBoundary.tsx** (UI component/module): ErrorBoundary.
  - Dependencies: @chakra-ui, lucide-react, react.
  - No hook usage detected.
- **NavBar.tsx** (UI component/module): NavBar.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useAuthSession, useLocation, useOnlineStatus, useState, useStudySummary, useVideoLogSyncStatus.
- **SettingsDialog.tsx** (UI component/module): SettingsDialog.
  - Dependencies: @chakra-ui, @supabase, lucide-react, react.
  - Hooks: useState.
- **SyncStatusBadge.tsx** (UI component/module): SyncStatusChip, SyncStatusPanel.
  - Dependencies: @chakra-ui, @supabase, lucide-react, react.
  - Hooks: useEffect, useState, useThirtySecondTicker.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, @supabase, lucide-react, react, react-router-dom.
- NavBar.tsx imports local modules: ../hooks/useAuthSession, ../hooks/useOnlineStatus, ../hooks/useStudySummary, ../hooks/useVideoLogSyncStatus, ../services/syncErrors, ../services/videoLogSync, ../utils/duration, ../utils/storage, ./SettingsDialog, ./SyncStatusBadge, ./ui/dialog.
- SettingsDialog.tsx imports local modules: ../services/auth, ../utils/studyStats, ./SyncStatusBadge, ./ui/dialog.
- SyncStatusBadge.tsx imports local modules: ../services/syncErrors.

## Risks / Follow-ups
- Files with side effects or environment coupling: ErrorBoundary.tsx, SyncStatusBadge.tsx.
