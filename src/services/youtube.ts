import { db, type Video, type Playlist, type VideoChapter } from '../db/db';
import {
    ApiHttpError,
    buildNormalizedApiUrl,
    DEFAULT_API_TIMEOUT_MS,
    fetchJson,
    PLAYLIST_IMPORT_TIMEOUT_MS,
} from './fetchJson';
import { notifyCrossTabDbChange } from './crossTab';

export { ApiHttpError };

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

function isRecord(val: unknown): val is Record<string, unknown> {
    return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function assertValidVideoResponse(raw: unknown): VideoResponse {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id || typeof raw.title !== 'string') {
        throw new Error('Malformed video metadata received from server');
    }
    return {
        id: raw.id,
        title: raw.title,
        channelName: typeof raw.channelName === 'string' ? raw.channelName : '',
        thumbnailUrl: typeof raw.thumbnailUrl === 'string' ? raw.thumbnailUrl : '',
        durationSeconds:
            typeof raw.durationSeconds === 'number' && Number.isFinite(raw.durationSeconds)
                ? Math.max(0, Math.floor(raw.durationSeconds))
                : 0,
        chapters: Array.isArray(raw.chapters)
            ? raw.chapters.filter(
                  (c): c is VideoChapter =>
                      isRecord(c) &&
                      typeof c.title === 'string' &&
                      typeof c.timeSeconds === 'number' &&
                      Number.isFinite(c.timeSeconds),
              )
            : undefined,
    };
}

function assertValidPlaylistResponse(raw: unknown): PlaylistResponse {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id || !Array.isArray(raw.videos)) {
        throw new Error('Malformed playlist data received from server');
    }
    return {
        id: raw.id,
        title: typeof raw.title === 'string' && raw.title ? raw.title : 'Untitled playlist',
        channelName: typeof raw.channelName === 'string' ? raw.channelName : '',
        videos: raw.videos.filter(
            (v): v is PlaylistResponse['videos'][number] =>
                isRecord(v) && typeof v.videoId === 'string' && v.videoId.length > 0 && typeof v.title === 'string',
        ),
    };
}

function assertValidPlaylistSyncResponse(raw: unknown): PlaylistSyncResponse {
    if (!isRecord(raw) || !Array.isArray(raw.videos)) {
        throw new Error('Malformed playlist sync response received from server');
    }
    return {
        etag: typeof raw.etag === 'string' ? raw.etag : '',
        truncated: Boolean(raw.truncated),
        videos: raw.videos.filter(
            (v): v is PlaylistSyncItem =>
                isRecord(v) && typeof v.videoId === 'string' && v.videoId.length > 0 && typeof v.title === 'string',
        ),
    };
}

function assertValidSearchResponse(raw: unknown): SearchResponse {
    if (!isRecord(raw) || !Array.isArray(raw.results)) {
        throw new Error('Malformed search results received from server');
    }
    return {
        results: raw.results.filter(
            (r): r is SearchResult =>
                isRecord(r) && typeof r.id === 'string' && r.id.length > 0 && typeof r.title === 'string',
        ),
        nextPageToken: typeof raw.nextPageToken === 'string' ? raw.nextPageToken : null,
    };
}

export async function fetchVideoMetadata(
    videoId: string,
    signal?: AbortSignal,
): Promise<VideoResponse> {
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

    const raw = await fetchJson<unknown>(
        buildNormalizedApiUrl('/api/youtube/video', { id: videoId }),
        { timeoutMs: DEFAULT_API_TIMEOUT_MS, signal, fallbackError: 'Failed to fetch video metadata' },
    );
    const fresh = assertValidVideoResponse(raw);
    if (cached) {
        await db.videos.update(videoId, {
            durationSeconds: fresh.durationSeconds || cached.durationSeconds,
            chapters: fresh.chapters ?? [],
        });
    }
    return fresh;
}

export async function fetchPlaylistData(
    playlistId: string,
    signal?: AbortSignal,
): Promise<PlaylistResponse> {
    const raw = await fetchJson<unknown>(
        buildNormalizedApiUrl('/api/youtube/playlist', { id: playlistId }),
        { timeoutMs: PLAYLIST_IMPORT_TIMEOUT_MS, signal, fallbackError: 'Failed to fetch playlist' },
    );
    return assertValidPlaylistResponse(raw);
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

export async function fetchPlaylistSyncItems(
    playlistId: string,
    signal?: AbortSignal,
): Promise<PlaylistSyncResponse> {
    const raw = await fetchJson<unknown>(
        buildNormalizedApiUrl('/api/youtube/sync', { id: playlistId }),
        { timeoutMs: PLAYLIST_IMPORT_TIMEOUT_MS, signal, fallbackError: 'Failed to sync playlist' },
    );
    return assertValidPlaylistSyncResponse(raw);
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
    notifyCrossTabDbChange('library');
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
  options: { duration?: 'short' | 'medium' | 'long' | 'any'; type?: 'video' | 'playlist'; pageToken?: string; signal?: AbortSignal } = {},
): Promise<SearchResponse> {
  const url = buildNormalizedApiUrl('/api/youtube/search', {
    q: query,
    type: options.type,
    duration: options.duration,
    pageToken: options.pageToken,
  });

  const raw = await fetchJson<unknown>(url, {
    timeoutMs: DEFAULT_API_TIMEOUT_MS,
    signal: options.signal,
    fallbackError: 'Search failed',
  });
  return assertValidSearchResponse(raw);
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
