# StudyNest

A distraction-free, local-first YouTube study Progressive Web App (PWA) designed for students. Watch educational YouTube videos without recommendations, comments, or sidebars while tracking your focused study time and taking timestamped notes locally.

## Features

- **Distraction-Free Player**
  - Uses privacy-enhanced embeds (`youtube-nocookie.com`) with no recommendations, comments, or annotations.
  - **End-Screen Distraction Shield**: Displays a clean StudyNest completion screen (`Replay` / `Next Lecture`) when a video ends instead of YouTube's suggested videos.
  - **Strict Focus Mode**: Optional toggle that automatically pauses playback if you switch browser tabs.
  - **Resume & Auto-Watched**: Saves playback position every 5 seconds and automatically marks videos as watched at ≥90% completion.
  - **Keyboard Shortcuts**: `Space`/`K` (play/pause), `J`/`←` (-10s), `L`/`→` (+10s), `[` / `]` (playback speed).
- **Timestamped Study Notes**
  - Jot down notes or bookmarks at the current video timestamp (`Ctrl+Enter` / `Cmd+Enter`) stored locally in IndexedDB.
  - Click any note's timestamp badge to jump straight to that moment in the lecture.
- **Study Search**
  - Searches strictly within YouTube's **Education** category (`videoCategoryId=27`) with duration pills (`4–20 min`, `> 20 min`, `Any length`) and quick-subject buttons (Physics, Mathematics, Chemistry, JEE, NEET, etc.).
  - Add videos directly to your library and jump straight into watching.
- **Personal Library**
  - Add YouTube videos or playlists by URL (with automatic clipboard detection).
  - Quick filter pills (`All`, `Unwatched`, `Favorites`, `Playlists`), custom folders, and visual watch-progress bars on video and playlist cards.
- **Study Analytics**
  - Tracks *focused* study time (only when playing and the tab is visible/focused).
  - Includes total study time, active days, **current study streak**, **subject breakdown**, activity heatmap, and CSV export.
  - Optional background cloud sync via Supabase.
- **PWA Support**
  - Installable as a standalone app with a custom Workbox service worker (caches app shell, API responses, and thumbnails while bypassing video streams to prevent memory bloat).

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
   ```
   Get a free YouTube API key from [Google Cloud Console](https://console.cloud.google.com/) and enable **YouTube Data API v3**.

3. **Run locally:**
   ```bash
   pnpm dev
   ```

4. **Build & preview:**
   ```bash
   pnpm build
   pnpm preview
   ```

5. **Lint:**
   ```bash
   pnpm lint
   ```

## Deploy Publicly (Vercel – Recommended)

1. Push this project to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) → Import the repository.
3. Add the `YOUTUBE_API_KEY` or `YOUTUBE_API_KEYS` environment variable (and optional `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`).
4. Deploy.

## Privacy

StudyNest is local-first. Your library, notes, and study history stay in your browser's IndexedDB. Nothing is sent to a server unless you explicitly sign in and use the optional Supabase sync feature.
