# Context: src

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-01T16:43:05.208Z

## File Summaries
- **App.tsx** (UI component/module): App, NavBar, InstallBanner, AppContent.
  - Dependencies: @chakra-ui, @vercel, lucide-react, react, react-router-dom.
  - Hooks: useAuthSession, useEffect, useInstallPrompt, useLocation, useState, useVideoLogSyncStatus.
- **env.d.ts** (Logic module): No obvious exported symbols.
  - Dependencies: local modules only.
  - No hook usage detected.
  - Notes: / <reference types="vite/client" />
- **index.css** (Styling): No obvious exported symbols.
  - Dependencies: local modules only.
  - No hook usage detected.
- **main.tsx** (UI component/module): No obvious exported symbols.
  - Dependencies: react, react-dom.
  - No hook usage detected.
  - Notes: Register service worker (vite-plugin-pwa handles this in production builds)
- **sw.ts** (Logic module): No obvious exported symbols.
  - Dependencies: workbox-core, workbox-expiration, workbox-precaching, workbox-routing, workbox-strategies.
  - No hook usage detected.
  - Notes: / <reference lib="webworker" />

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, @vercel, lucide-react, react, react-dom, react-router-dom, workbox-core, workbox-expiration, workbox-precaching, workbox-routing, workbox-strategies.
- App.tsx imports local modules: ./components/ui/dialog, ./hooks/useAuthSession, ./hooks/useInstallPrompt, ./hooks/useVideoLogSyncStatus, ./pages/AnalyticsPage, ./pages/LibraryPage, ./pages/PlayerPage, ./pages/PlaylistPage, ./pages/SearchPage, ./services/auth, ./services/videoLogSync.
- main.tsx imports local modules: ./App, ./index.css.

## Risks / Follow-ups
- Files with side effects or environment coupling: App.tsx, main.tsx, sw.ts.
