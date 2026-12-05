/**
 * Vite dev server plugin that proxies /api/youtube/* requests locally.
 * In production, Vercel Serverless Functions handle these routes.
 * During dev, this plugin reads YOUTUBE_API_KEYS / YOUTUBE_API_KEY(_N)
 * from .env.local (or .env) and makes the YouTube API calls directly
 * with automatic fallback across keys.
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { Plugin } from 'vite';
import { fetchYouTubeWithFallback, getYouTubeApiKeys } from '../../api/youtube/_keys';
import { parseVideoChapters } from '../../api/youtube/_chapters';

function parseEnvFile(filePath: string, target: Record<string, string>): void {
    try {
        const content = readFileSync(filePath, 'utf-8');
        for (const line of content.split('\n')) {
            const trimmed = line.trim();
            if (!trimmed || trimmed.startsWith('#')) continue;
            const eqIndex = trimmed.indexOf('=');
            if (eqIndex === -1) continue;
            const key = trimmed.slice(0, eqIndex).trim();
            const value = trimmed.slice(eqIndex + 1).trim();
            if (!(key in target)) {
                target[key] = value;
            }
        }
    } catch {
        // File may not exist
    }
}

function loadEnv(): Record<string, string> {
    const env: Record<string, string> = {};
    parseEnvFile(resolve(process.cwd(), '.env.local'), env);
    parseEnvFile(resolve(process.cwd(), '.env'), env);
    return env;
}

function parseDuration(iso: string): number {
    const match = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
    if (!match) return 0;
    const hours = parseInt(match[1] ?? '0', 10);
    const minutes = parseInt(match[2] ?? '0', 10);
    const seconds = parseInt(match[3] ?? '0', 10);
    return hours * 3600 + minutes * 60 + seconds;
}

export function apiDevPlugin(): Plugin {
    let apiKeys: string[] = [];

    return {
        name: 'api-dev-proxy',
        configureServer(server) {
            const env = loadEnv();
            apiKeys = getYouTubeApiKeys(env);

            server.middlewares.use(async (req, res, next) => {
                const url = new URL(req.url ?? '', `http://${req.headers.host ?? 'localhost'}`);

                if (!url.pathname.startsWith('/api/youtube/')) {
                    next();
                    return;
                }

                res.setHeader('Content-Type', 'application/json');

                if (apiKeys.length === 0) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({ error: 'YOUTUBE_API_KEY / YOUTUBE_API_KEYS not set in .env.local' }));
                    return;
                }

                try {
                    if (url.pathname === '/api/youtube/video') {
                        await handleVideo(url, res, apiKeys);
                    } else if (url.pathname === '/api/youtube/playlist') {
                        await handlePlaylist(url, res, apiKeys);
                    } else if (url.pathname === '/api/youtube/sync') {
                        await handleSync(url, res, apiKeys);
                    } else if (url.pathname === '/api/youtube/search') {
                        await handleSearch(url, res, apiKeys);
                    } else {
                        res.statusCode = 404;
                        res.end(JSON.stringify({ error: 'Not found' }));
                    }
                } catch (err) {
                    res.statusCode = 500;
                    res.end(JSON.stringify({ error: String(err) }));
                }
            });
        },
    };
}

async function handleVideo(
    url: URL,
    res: import('http').ServerResponse,
    apiKeys: string[],
): Promise<void> {
    const videoId = url.searchParams.get('id');
    if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Invalid video ID format' }));
        return;
    }

    const response = await fetchYouTubeWithFallback((apiKey) => {
        const apiUrl = new URL('https://www.googleapis.com/youtube/v3/videos');
        apiUrl.searchParams.set('part', 'snippet,contentDetails');
        apiUrl.searchParams.set('id', videoId);
        apiUrl.searchParams.set('key', apiKey);
        return apiUrl;
    }, apiKeys);

    if (response.status === 403) {
        res.statusCode = 429;
        res.end(JSON.stringify({ error: 'YouTube API quota exceeded' }));
        return;
    }

    if (!response.ok) {
        res.statusCode = response.status;
        res.end(JSON.stringify({ error: 'YouTube API error' }));
        return;
    }

    const data = await response.json() as {
        items: {
            id: string;
            snippet: { title: string; description?: string; channelTitle: string; thumbnails: { medium: { url: string } } };
            contentDetails: { duration: string };
        }[];
    };

    const item = data.items[0];
    if (!item) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'Video not found' }));
        return;
    }

    res.statusCode = 200;
    res.end(JSON.stringify({
        id: item.id,
        title: item.snippet.title,
        channelName: item.snippet.channelTitle,
        thumbnailUrl: item.snippet.thumbnails.medium.url,
        durationSeconds: parseDuration(item.contentDetails.duration),
        chapters: parseVideoChapters(item.snippet.description),
    }));
}

async function handlePlaylist(
    url: URL,
    res: import('http').ServerResponse,
    apiKeys: string[],
): Promise<void> {
    const playlistId = url.searchParams.get('id');
    if (!playlistId || !/^(PL|OL|UU|FL)[a-zA-Z0-9_-]{10,}$/.test(playlistId)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Invalid playlist ID format' }));
        return;
    }

    // Fetch playlist meta
    const metaRes = await fetchYouTubeWithFallback((apiKey) => {
        const metaUrl = new URL('https://www.googleapis.com/youtube/v3/playlists');
        metaUrl.searchParams.set('part', 'snippet');
        metaUrl.searchParams.set('id', playlistId);
        metaUrl.searchParams.set('key', apiKey);
        return metaUrl;
    }, apiKeys);

    if (metaRes.status === 403) {
        res.statusCode = 429;
        res.end(JSON.stringify({ error: 'YouTube API quota exceeded' }));
        return;
    }

    if (!metaRes.ok) {
        res.statusCode = metaRes.status;
        res.end(JSON.stringify({ error: 'YouTube API error' }));
        return;
    }

    const metaData = await metaRes.json() as {
        items: { id: string; snippet: { title: string; channelTitle: string } }[];
    };

    const playlistMeta = metaData.items[0];
    if (!playlistMeta) {
        res.statusCode = 404;
        res.end(JSON.stringify({ error: 'Playlist not found' }));
        return;
    }

    // Fetch all items (capped at 500)
    const videos: { videoId: string; title: string; channelName: string; thumbnailUrl: string }[] = [];
    let pageToken: string | undefined;
    let truncated = false;
    const MAX_PLAYLIST_ITEMS = 500;

    do {
        const itemsRes = await fetchYouTubeWithFallback((apiKey) => {
            const itemsUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
            itemsUrl.searchParams.set('part', 'snippet');
            itemsUrl.searchParams.set('playlistId', playlistId);
            itemsUrl.searchParams.set('maxResults', '50');
            itemsUrl.searchParams.set('key', apiKey);
            if (pageToken) itemsUrl.searchParams.set('pageToken', pageToken);
            return itemsUrl;
        }, apiKeys);

        if (itemsRes.status === 403) {
            res.statusCode = 429;
            res.end(JSON.stringify({ error: 'YouTube API quota exceeded' }));
            return;
        }
        if (!itemsRes.ok) break;

        const itemsData = await itemsRes.json() as {
            items: { snippet: { title: string; channelTitle: string; thumbnails?: { medium?: { url: string }; default?: { url: string } }; resourceId?: { videoId?: string } } }[];
            nextPageToken?: string;
        };

        for (const item of itemsData.items) {
            const videoId = item.snippet.resourceId?.videoId;
            if (!videoId) continue;
            videos.push({
                videoId,
                title: item.snippet.title,
                channelName: item.snippet.channelTitle,
                thumbnailUrl:
                    item.snippet.thumbnails?.medium?.url ??
                    item.snippet.thumbnails?.default?.url ??
                    `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
            });
            if (videos.length >= MAX_PLAYLIST_ITEMS) {
                truncated = Boolean(itemsData.nextPageToken);
                break;
            }
        }
        if (videos.length >= MAX_PLAYLIST_ITEMS) {
            if (truncated) {
                console.warn(`[dev-proxy] Capped playlist ${playlistId} at ${MAX_PLAYLIST_ITEMS} items`);
            }
            break;
        }
        pageToken = itemsData.nextPageToken;
    } while (pageToken);

    res.statusCode = 200;
    res.end(JSON.stringify({
        id: playlistMeta.id,
        title: playlistMeta.snippet.title,
        channelName: playlistMeta.snippet.channelTitle,
        videos,
        truncated,
    }));
}

async function handleSync(
    url: URL,
    res: import('http').ServerResponse,
    apiKeys: string[],
): Promise<void> {
    const playlistId = url.searchParams.get('id');

    if (!playlistId || !/^(PL|OL|UU|FL)[a-zA-Z0-9_-]{10,}$/.test(playlistId)) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Invalid playlist ID format' }));
        return;
    }

    const videos: {
        videoId: string;
        title: string;
        channelName: string;
        thumbnailUrl: string;
        publishedAt: string;
    }[] = [];
    let etag = '';
    let pageToken: string | undefined;
    let truncated = false;
    const MAX_PLAYLIST_ITEMS = 500;

    do {
        const response = await fetchYouTubeWithFallback((apiKey) => {
            const apiUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
            apiUrl.searchParams.set('part', 'snippet');
            apiUrl.searchParams.set('playlistId', playlistId);
            apiUrl.searchParams.set('maxResults', '50');
            apiUrl.searchParams.set('key', apiKey);
            if (pageToken) apiUrl.searchParams.set('pageToken', pageToken);
            return apiUrl;
        }, apiKeys);

        if (response.status === 404) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Playlist unavailable' }));
            return;
        }

        if (response.status === 403) {
            try {
                const text = await response.text();
                const parsed = JSON.parse(text) as { error?: { errors?: { reason?: string }[] } };
                const reason = parsed.error?.errors?.[0]?.reason ?? '';
                if (reason === 'playlistItemsNotAccessible' || reason === 'playlistNotFound') {
                    res.statusCode = 404;
                    res.end(JSON.stringify({ error: 'Playlist unavailable' }));
                    return;
                }
            } catch {
                // Fall through to quota
            }
            res.statusCode = 429;
            res.end(JSON.stringify({ error: 'YouTube API quota exceeded' }));
            return;
        }

        if (!response.ok) {
            res.statusCode = response.status;
            res.end(JSON.stringify({ error: 'YouTube API error' }));
            return;
        }

        const data = await response.json() as {
            items: {
                snippet: {
                    publishedAt: string;
                    channelTitle: string;
                    resourceId?: { videoId?: string };
                    title: string;
                    thumbnails?: { medium?: { url: string }; default?: { url: string } };
                };
            }[];
            etag?: string;
            nextPageToken?: string;
        };
        if (!etag && data.etag) etag = data.etag;

        for (const item of data.items ?? []) {
            const videoId = item.snippet.resourceId?.videoId;
            if (!videoId) continue;
            videos.push({
                videoId,
                title: item.snippet.title,
                channelName: item.snippet.channelTitle,
                thumbnailUrl:
                    item.snippet.thumbnails?.medium?.url ??
                    item.snippet.thumbnails?.default?.url ??
                    `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
                publishedAt: item.snippet.publishedAt,
            });
            if (videos.length >= MAX_PLAYLIST_ITEMS) {
                truncated = Boolean(data.nextPageToken);
                break;
            }
        }
        if (videos.length >= MAX_PLAYLIST_ITEMS) {
            if (truncated) {
                console.warn(`[dev-proxy] Capped playlist ${playlistId} sync at ${MAX_PLAYLIST_ITEMS} items`);
            }
            break;
        }
        pageToken = data.nextPageToken;
    } while (pageToken);

    res.statusCode = 200;
    res.end(JSON.stringify({
        etag,
        videos,
        truncated,
    }));
}

async function handleSearch(
    url: URL,
    res: import('http').ServerResponse,
    apiKeys: string[],
): Promise<void> {
    const q = url.searchParams.get('q');
    const pageToken = url.searchParams.get('pageToken');
    const duration = url.searchParams.get('duration') || 'medium';
    const searchType = url.searchParams.get('type') === 'playlist' ? 'playlist' : 'video';

    if (!q || q.trim().length < 2) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Search query must be at least 2 characters' }));
        return;
    }

    const response = await fetchYouTubeWithFallback((apiKey) => {
        const apiUrl = new URL('https://www.googleapis.com/youtube/v3/search');
        apiUrl.searchParams.set('part', 'snippet');
        apiUrl.searchParams.set('type', searchType);
        apiUrl.searchParams.set('q', q.trim());
        apiUrl.searchParams.set('maxResults', '24');
        apiUrl.searchParams.set('order', 'relevance');
        apiUrl.searchParams.set('safeSearch', 'moderate');
        apiUrl.searchParams.set('key', apiKey);

        if (searchType === 'video') {
            apiUrl.searchParams.set('videoCategoryId', '27');
            if (duration === 'medium' || duration === 'long' || duration === 'short') {
                apiUrl.searchParams.set('videoDuration', duration);
            }
        }

        if (pageToken && pageToken.length > 0) {
            apiUrl.searchParams.set('pageToken', pageToken);
        }

        return apiUrl;
    }, apiKeys);

    if (response.status === 403) {
        res.statusCode = 429;
        res.end(JSON.stringify({ error: 'YouTube API quota exceeded. Try again later.' }));
        return;
    }

    if (!response.ok) {
        res.statusCode = response.status;
        res.end(JSON.stringify({ error: 'YouTube API error' }));
        return;
    }

    const data = await response.json() as {
        items?: {
            id: { videoId?: string; playlistId?: string };
            snippet: {
                title: string;
                description?: string;
                channelTitle: string;
                thumbnails: { medium?: { url: string }; high?: { url: string } };
                publishedAt: string;
            };
        }[];
        nextPageToken?: string;
    };

    const results = (data.items || [])
        .map((item) => {
            const id = searchType === 'playlist' ? item.id.playlistId : item.id.videoId;
            if (!id) return null;
            return {
                id,
                type: searchType,
                title: item.snippet.title,
                description: item.snippet.description || '',
                channelName: item.snippet.channelTitle,
                thumbnailUrl:
                    item.snippet.thumbnails.medium?.url ||
                    item.snippet.thumbnails.high?.url ||
                    (searchType === 'video' ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : ''),
                publishedAt: item.snippet.publishedAt,
            };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

    res.statusCode = 200;
    res.end(JSON.stringify({
        results,
        nextPageToken: data.nextPageToken || null,
    }));
}
