# Context: src/components

## Purpose
- Reusable UI building blocks shared across the app.
- Generated on: 2026-12-02T11:14:27.684Z

## File Summaries
- **ErrorBoundary.tsx** (UI component/module): ErrorBoundary.
  - Dependencies: @chakra-ui, lucide-react, react.
  - No hook usage detected.
- **NavBar.tsx** (UI component/module): NavBar.
  - Dependencies: @chakra-ui, lucide-react, react, react-router-dom.
  - Hooks: useAuthSession, useLocation, useState, useVideoLogSyncStatus.
- **SettingsDialog.tsx** (UI component/module): SettingsDialog.
  - Dependencies: @chakra-ui, @supabase, lucide-react.
  - No hook usage detected.

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, @supabase, lucide-react, react, react-router-dom.
- NavBar.tsx imports local modules: ../hooks/useAuthSession, ../hooks/useVideoLogSyncStatus, ../services/videoLogSync, ../utils/storage, ./SettingsDialog, ./ui/dialog.
- SettingsDialog.tsx imports local modules: ../services/auth, ./ui/dialog.

## Risks / Follow-ups
- Files with side effects or environment coupling: ErrorBoundary.tsx.
