import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchYouTubeWithFallback, getYouTubeApiKeys } from './_keys.js';

const PLAYLIST_ID_REGEX = /^(PL|OL|UU|FL)[a-zA-Z0-9_-]{10,}$/;
const MAX_PLAYLIST_ITEMS = 500;

interface PlaylistItemSnippet {
    publishedAt: string;
    channelTitle: string;
    resourceId?: { videoId?: string };
    title: string;
    thumbnails?: {
        medium?: { url: string };
        default?: { url: string };
    };
}

interface PlaylistSyncResponse {
    items: { snippet: PlaylistItemSnippet }[];
    etag?: string;
    nextPageToken?: string;
}

async function classifyForbidden(response: Response): Promise<'quota' | 'unavailable'> {
    try {
        const text = await response.text();
        const parsed = JSON.parse(text) as {
            error?: { errors?: { reason?: string }[] };
        };
        const reason = parsed.error?.errors?.[0]?.reason ?? '';
        if (reason === 'playlistItemsNotAccessible' || reason === 'playlistNotFound') {
            return 'unavailable';
        }
    } catch {
        // Fallback to quota on unparseable 403
    }
    return 'quota';
}

export default async function handler(
    req: VercelRequest,
    res: VercelResponse,
): Promise<void> {
    if (req.method !== 'GET') {
        res.status(405).json({ error: 'Method not allowed' });
        return;
    }

    const playlistId = req.query['id'];

    if (typeof playlistId !== 'string' || !PLAYLIST_ID_REGEX.test(playlistId)) {
        res.status(400).json({ error: 'Invalid playlist ID format' });
        return;
    }

    const apiKeys = getYouTubeApiKeys();
    if (apiKeys.length === 0) {
        res.status(500).json({ error: 'YouTube API key not configured' });
        return;
    }

    try {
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

        do {
            const response = await fetchYouTubeWithFallback((apiKey) => {
                const url = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
                url.searchParams.set('part', 'snippet');
                url.searchParams.set('playlistId', playlistId);
                url.searchParams.set('maxResults', '50');
                url.searchParams.set('key', apiKey);
                if (pageToken) url.searchParams.set('pageToken', pageToken);
                return url;
            }, apiKeys);

            if (response.status === 404) {
                res.status(404).json({ error: 'Playlist unavailable' });
                return;
            }

            if (response.status === 403) {
                const kind = await classifyForbidden(response);
                if (kind === 'unavailable') {
                    res.status(404).json({ error: 'Playlist unavailable' });
                    return;
                }
                res.status(429).json({ error: 'YouTube API quota exceeded' });
                return;
            }

            if (!response.ok) {
                res.status(response.status).json({ error: 'YouTube API error' });
                return;
            }

            const data = (await response.json()) as PlaylistSyncResponse;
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
                    console.warn(`[sync] Capped playlist ${playlistId} sync at ${MAX_PLAYLIST_ITEMS} items`);
                }
                break;
            }

            pageToken = data.nextPageToken;
        } while (pageToken);

        res.status(200).json({
            etag,
            videos,
            truncated,
        });
    } catch {
        res.status(500).json({ error: 'Failed to sync playlist' });
    }
}
