# StudyNest

A distraction-free, local-first YouTube study Progressive Web App (PWA) designed for students. Watch educational YouTube videos without recommendations, comments, or sidebars while tracking your focused study time and taking timestamped notes locally.

## Features

- **Distraction-Free Player**
  - Uses privacy-enhanced embeds (`youtube-nocookie.com`) with no recommendations, comments, or annotations.
  - **End-Screen Distraction Shield**: Displays a clean StudyNest completion screen (`Replay` / `Next Lecture`) when a video ends instead of YouTube's suggested videos.
  - **Strict Focus Mode**: Optional toggle that automatically pauses playback if you switch browser tabs.
  - **Resume, Per-Video Speed & A–B Loop**: Saves playback position every 5 seconds, remembers playback speed per video, supports A–B section looping with timeline highlights, and automatically marks videos as watched at ≥90% completion.
  - **Chapter Navigation & Keyboard Shortcuts**: `Space`/`K` (play/pause), `J`/`←` (-10s), `L`/`→` (+10s), `[`/`]` or `,`/`.` (speed), `A`/`B`/`Shift+A` (A–B loop), `P`/`N` (chapters), `F` (fullscreen), `Shift+F` (focus mode), `?` (shortcuts help).
- **Timestamped Study Notes**
  - Jot down notes or bookmarks at the current video timestamp (`Ctrl+Enter` / `Cmd+Enter`) stored locally in IndexedDB, with search, Markdown export, and instant Undo on delete.
  - Click any note's timestamp badge to jump straight to that moment in the lecture.
- **Study Search**
  - Searches strictly within YouTube's **Education** category (`videoCategoryId=27`) with duration/playlist pills, grouped subject suggestions, recent search chips, and an inline non-autoplaying preview modal before adding.
  - Clearly highlights items already in your library (`Open`) and lets you add videos/playlists directly (`/` to focus search).
- **Personal Library & Auto-Sync**
  - Unified toolbar with search (`Ctrl/Cmd+K`), status & subject filters (URL-persisted), sorting, and URL/clipboard add (`Ctrl/Cmd+Shift+A`).
  - First-run onboarding guide, Undo toasts for accidental video/note/playlist deletions, offline link queue (auto-adds saved URLs when back online), and automatic background playlist sync (checks for new lectures every 6 hours by default, skips user-deleted videos, and marks newly synced unwatched videos).
- **Study Analytics**
  - Tracks *focused* study time using timestamp-delta session accounting, stale-session crash recovery, and pre-aggregated daily stats (`dailyStats` table) for instant queries across local calendar dates (splitting midnight-crossing sessions proportionally across local days).
  - Includes weekly summary, week-over-week deltas, time-range filter (`7d` / `30d` / `90d` / `All`), best study hours chart, daily goal history, playlist completion estimates, subject breakdown, activity heatmap, and chunked CSV export (`studynest-sessions-YYYY-MM-DD.csv`).
  - Optional background cloud sync via Supabase (loaded lazily only when needed) with idempotent flushes, persistent pending queue, auth expiry pause/resume, and plain-language error messages.
- **PWA, Backups & Stability**
  - Installable as a standalone app with separate `any` and `maskable` icons, app shortcuts, install screenshots, Latin-subset self-hosted Inter font, prompt-based service worker updates (never interrupts playback or unsaved notes), and a custom Workbox service worker (caches app shell, fonts, API responses, and thumbnails while bypassing video streams to prevent memory bloat).
  - Settings → Data includes JSON backup export/import (`Merge` or `Replace`), persistent storage status, `Repair data`, and a client-side error log viewer.

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Chakra UI, Lucide Icons
- **Local Database**: IndexedDB via Dexie.js
- **API Proxy**: Vercel Serverless Functions (`api/youtube/*`)
- **Optional Cloud Sync**: Supabase
- **PWA**: Vite PWA + custom Workbox (`src/sw.ts`)

## Getting Started

1. **Install dependencies:**
   ```bash
   pnpm install
   ```

2. **Configure environment variables:**
   Create a `.env.local` file in the project root (or `.env` for Vercel):
   ```env
   # Single key
   YOUTUBE_API_KEY=your_youtube_data_api_v3_key

   # Or multiple keys for automatic fallback if one fails or hits its daily quota:
   # YOUTUBE_API_KEYS=key1,key2,key3
   # YOUTUBE_API_KEY_1=key1
   # YOUTUBE_API_KEY_2=key2

   # Optional: only needed for Google Sign-In & Supabase cloud sync
   VITE_SUPABASE_URL=your_supabase_url
   VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

   # Optional: browser Sentry DSN for production error monitoring
   # VITE_SENTRY_DSN=your_sentry_dsn
   ```
   Get a free YouTube API key from [Google Cloud Console](https://console.cloud.google.com/) and enable **YouTube Data API v3**.

3. **Run locally:**
   ```bash
   pnpm dev
   ```

4. **Build, analyze & preview:**
   ```bash
   pnpm build
   pnpm analyze
   pnpm preview
   ```

5. **Lint, unit/integration tests & E2E smoke tests:**
   ```bash
   pnpm lint
   pnpm test
   pnpm e2e
   ```

6. **Regenerate icons, screenshots & context docs (for contributors):**
   ```bash
   pnpm generate:icons
   pnpm capture:screenshots
   pnpm generate:context
   ```

## Deploy Publicly (Vercel – Recommended)

1. Push this project to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) → Import the repository.
3. Add the `YOUTUBE_API_KEY` or `YOUTUBE_API_KEYS` environment variable (and optional `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`).
4. Deploy.

## Privacy

StudyNest is local-first. Your library, playlists, notes, and study history stay in your browser's IndexedDB. Nothing is sent to a cloud database unless you explicitly sign in and use the optional Supabase sync feature—when enabled and signed in, only your subject-tagged watch logs and study durations for the last 45 days are synced. Self-hosted fonts are bundled locally so no requests are made to external font hosts.
