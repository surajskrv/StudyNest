# Context: src

## Purpose
- React modules for presentation and interaction in this feature area.
- Generated on: 2026-12-08T07:48:59.676Z

## File Summaries
- **App.tsx** (UI component/module): App, RouteLoadingFallback, InstallBanner, OfflineBanner, SwUpdateBanner.
  - Dependencies: @chakra-ui, @vercel, lucide-react, react, react-router-dom.
  - Hooks: useChunkFailure, useDbHealth, useEffect, useInstallPrompt, useIsOnboardingVisible, useLocation, useNavigate, useOnlineStatus, useRef, useSwUpdate.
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
- **sw.ts** (Logic module): No obvious exported symbols.
  - Dependencies: workbox-expiration, workbox-precaching, workbox-routing, workbox-strategies.
  - No hook usage detected.
  - Notes: / <reference lib="webworker" />

## Data Flow and Dependencies
- External dependencies referenced here: @chakra-ui, @vercel, lucide-react, react, react-dom, react-router-dom, workbox-expiration, workbox-precaching, workbox-routing, workbox-strategies.
- App.tsx imports local modules: ./components/ErrorBoundary, ./components/NavBar, ./components/ui/Toaster, ./db/DbRecoveryScreen, ./db/dbHealth, ./features/library/SkeletonCard, ./features/library/onboardingState, ./hooks/sessionAccounting, ./hooks/useInstallPrompt, ./hooks/useOnlineStatus, ./pages/LibraryPage, ./routes/prefetch, ./services/chunkRecovery, ./services/crossTab, ./services/offlineAddQueue, ./services/pendingDeletes, ./services/playlistAutoSync, ./services/swUpdate, ./services/videoLogSync, ./utils/toast.
- main.tsx imports local modules: ./App, ./db/dbHealth, ./index.css, ./services/chunkRecovery, ./services/errorLog, ./services/swUpdate, ./styles/fonts.css.

## Risks / Follow-ups
- Files with side effects or environment coupling: App.tsx, sw.ts.
