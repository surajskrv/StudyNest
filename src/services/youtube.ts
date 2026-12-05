import { db, type Video, type Playlist, type VideoChapter } from '../db/db';

// ─── URL Parsing ─────────────────────────────────────────────────────

const YOUTUBE_URL_PATTERNS: { regex: RegExp; type: 'video' | 'playlist' }[] = [
    { regex: /(?:youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/, type: 'video' },
    { regex: /youtube\.com\/watch\?.*v=([a-zA-Z0-9_-]{11})/, type: 'video' },
    { regex: /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/, type: 'video' },
    { regex: /youtube\.com\/live\/([a-zA-Z0-9_-]{11})/, type: 'video' },
    { regex: /youtube\.com\/.*[?&]list=((?:PL|OL|UU|FL)[a-zA-Z0-9_-]{10,})/, type: 'playlist' },
];

interface ParsedYouTubeUrl {
    type: 'video' | 'playlist';
    id: string;
}

export function parseYouTubeUrl(url: string): ParsedYouTubeUrl | null {
    for (const { regex, type } of YOUTUBE_URL_PATTERNS) {
        const match = regex.exec(url);
        if (match?.[1]) {
            return { type, id: match[1] };
        }
    }
    // Check if it's a bare video ID
    if (/^[a-zA-Z0-9_-]{11}$/.test(url.trim())) {
        return { type: 'video', id: url.trim() };
    }
    return null;
}

// ─── API Client ──────────────────────────────────────────────────────

interface VideoResponse {
    id: string;
    title: string;
    channelName: string;
    thumbnailUrl: string;
    durationSeconds: number;
    chapters?: VideoChapter[];
}

interface PlaylistResponse {
    id: string;
    title: string;
    channelName: string;
    videos: {
        videoId: string;
        title: string;
        channelName: string;
        thumbnailUrl: string;
    }[];
}

const API_TIMEOUT_MS = 15000;

export class ApiHttpError extends Error {
    readonly status: number;

    constructor(message: string, status: number) {
        super(message);
        this.name = 'ApiHttpError';
        this.status = status;
    }
}

async function fetchJsonWithTimeout<T>(url: string, fallbackError: string): Promise<T> {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
        const res = await fetch(url, { signal: controller.signal });
        const text = await res.text();

        if (!res.ok) {
            let message = `${fallbackError} (${res.status})`;
            try {
                const parsed = JSON.parse(text) as { error?: string };
                if (parsed.error) message = parsed.error;
            } catch {
                if (text.trim()) message = text.trim().slice(0, 200);
            }
            throw new ApiHttpError(message, res.status);
        }

        try {
            return JSON.parse(text) as T;
        } catch (parseErr) {
            throw new Error('Received invalid response from server', { cause: parseErr });
        }
    } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') {
            throw new Error('Request timed out. Please check your connection and try again.', { cause: err });
        }
        throw err;
    } finally {
        window.clearTimeout(timer);
    }
}

export async function fetchVideoMetadata(videoId: string): Promise<VideoResponse> {
    // Check cache first (only skip fetch if duration & chapters are already populated)
    const cached = await db.videos.get(videoId);
    if (cached && cached.durationSeconds > 0 && cached.chapters !== undefined) {
        return {
            id: cached.id,
            title: cached.title,
            channelName: cached.channelName,
            thumbnailUrl: cached.thumbnailUrl,
            durationSeconds: cached.durationSeconds,
            chapters: cached.chapters,
        };
    }

    const fresh = await fetchJsonWithTimeout<VideoResponse>(
        `/api/youtube/video?id=${encodeURIComponent(videoId)}`,
        'Failed to fetch video metadata',
    );
    if (cached) {
        await db.videos.update(videoId, {
            durationSeconds: fresh.durationSeconds || cached.durationSeconds,
            chapters: fresh.chapters ?? [],
        });
    }
    return fresh;
}

export async function fetchPlaylistData(playlistId: string): Promise<PlaylistResponse> {
    return fetchJsonWithTimeout<PlaylistResponse>(
        `/api/youtube/playlist?id=${encodeURIComponent(playlistId)}`,
        'Failed to fetch playlist',
    );
}

export interface PlaylistSyncItem {
    videoId: string;
    title: string;
    channelName: string;
    thumbnailUrl: string;
    publishedAt: string;
}

export interface PlaylistSyncResponse {
    etag: string;
    videos: PlaylistSyncItem[];
    truncated?: boolean;
}

export async function fetchPlaylistSyncItems(playlistId: string): Promise<PlaylistSyncResponse> {
    return fetchJsonWithTimeout<PlaylistSyncResponse>(
        `/api/youtube/sync?id=${encodeURIComponent(playlistId)}`,
        'Failed to sync playlist',
    );
}

// ─── High-Level Operations ───────────────────────────────────────────

export async function addVideoByUrl(url: string): Promise<Video> {
    const parsed = parseYouTubeUrl(url);
    if (!parsed || parsed.type !== 'video') {
        throw new Error('Invalid YouTube video URL');
    }

    const metadata = await fetchVideoMetadata(parsed.id);
    const existingVideos = await db.videos.orderBy('sortOrder').reverse().first();
    const nextSort = (existingVideos?.sortOrder ?? 0) + 1;

    const video: Video = {
        id: metadata.id,
        title: metadata.title,
        channelName: metadata.channelName,
        thumbnailUrl: metadata.thumbnailUrl,
        durationSeconds: metadata.durationSeconds,
        chapters: metadata.chapters ?? [],
        addedAt: new Date().toISOString(),
        sourceType: 'manual',
        playlistId: null,
        sortOrder: nextSort,
        tag: null,
        favorite: false,
        watched: false,
    };

    await db.videos.put(video);
    return video;
}

export async function importPlaylist(url: string): Promise<Playlist> {
    const parsed = parseYouTubeUrl(url);
    if (!parsed || parsed.type !== 'playlist') {
        throw new Error('Invalid YouTube playlist URL');
    }

    const data = await fetchPlaylistData(parsed.id);

    // Get sortOrder for playlist (global ordering alongside standalone videos)
    const lastVideo = await db.videos.orderBy('sortOrder').reverse().first();
    const lastPlaylist = await db.playlists.orderBy('sortOrder').reverse().first();
    const maxSort = Math.max(lastVideo?.sortOrder ?? 0, lastPlaylist?.sortOrder ?? 0);
    let nextSort = maxSort + 1;

    const validVideos = Array.isArray(data.videos)
        ? data.videos.filter((v) => typeof v.videoId === 'string' && v.videoId.length > 0)
        : [];
    const thumbnail = validVideos[0]?.thumbnailUrl ?? '';

    const playlist: Playlist = {
        id: data.id,
        title: data.title,
        channelName: data.channelName,
        thumbnailUrl: thumbnail,
        lastSyncedAt: new Date().toISOString(),
        autoSync: true,
        syncIntervalMinutes: 360,
        sortOrder: nextSort++,
        favorite: false,
        watched: false,
        removedVideoIds: [],
        unavailable: false,
    };

    await db.playlists.put(playlist);

    for (const v of validVideos) {
        const exists = await db.videos.get(v.videoId);
        if (!exists) {
            await db.videos.put({
                id: v.videoId,
                title: v.title,
                channelName: v.channelName,
                thumbnailUrl: v.thumbnailUrl,
                durationSeconds: 0, // Duration fetched on play
                addedAt: new Date().toISOString(),
                sourceType: 'playlist',
                playlistId: data.id,
                sortOrder: nextSort++,
                tag: null,
                favorite: false,
                watched: false,
                addedBySync: false,
            });
        }
    }

    return playlist;
}

// ─── Search ──────────────────────────────────────────────────────────

export interface SearchResult {
  id: string;
  type?: 'video' | 'playlist';
  title: string;
  description?: string;
  channelName: string;
  thumbnailUrl: string;
  publishedAt: string;
}

interface SearchResponse {
  results: SearchResult[];
  nextPageToken: string | null;
}

export async function searchEducationalVideos(
  query: string,
  options: { duration?: 'short' | 'medium' | 'long' | 'any'; type?: 'video' | 'playlist'; pageToken?: string } = {},
): Promise<SearchResponse> {
  const params = new URLSearchParams();
  params.set('q', query);
  if (options.type) params.set('type', options.type);
  if (options.duration) params.set('duration', options.duration);
  if (options.pageToken) params.set('pageToken', options.pageToken);

  return fetchJsonWithTimeout<SearchResponse>(
    `/api/youtube/search?${params.toString()}`,
    'Search failed',
  );
}

export async function addVideoFromSearch(result: SearchResult): Promise<Video> {
  // Fetch full metadata (including duration) then add
  const metadata = await fetchVideoMetadata(result.id);
  const existingVideos = await db.videos.orderBy('sortOrder').reverse().first();
  const nextSort = (existingVideos?.sortOrder ?? 0) + 1;

  const video: Video = {
    id: metadata.id,
    title: metadata.title,
    channelName: metadata.channelName,
    thumbnailUrl: metadata.thumbnailUrl,
    durationSeconds: metadata.durationSeconds,
    chapters: metadata.chapters ?? [],
    addedAt: new Date().toISOString(),
    sourceType: 'manual',
    playlistId: null,
    sortOrder: nextSort,
    tag: null,
    favorite: false,
    watched: false,
  };

  await db.videos.put(video);
  return video;
}

export async function addPlaylistFromSearch(result: SearchResult): Promise<Playlist> {
  return importPlaylist(`https://www.youtube.com/playlist?list=${result.id}`);
}
