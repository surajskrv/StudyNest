import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchYouTubeWithFallback, getYouTubeApiKeys } from './_keys.js';
import { parseVideoChapters } from './_chapters.js';
import {
    consumeRateLimitToken,
    getClientIp,
    sendApiError,
    setApiCacheHeaders,
} from './_shared.js';

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

interface YouTubeVideoSnippet {
    title: string;
    description?: string;
    channelTitle: string;
    thumbnails: {
        medium: { url: string };
    };
}

interface YouTubeVideoContentDetails {
    duration: string; // ISO 8601
}

interface YouTubeVideoItem {
    id: string;
    snippet: YouTubeVideoSnippet;
    contentDetails: YouTubeVideoContentDetails;
}

interface YouTubeVideoListResponse {
    items: YouTubeVideoItem[];
}

function parseDuration(iso: string): number {
    const match = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(iso);
    if (!match) return 0;
    const hours = parseInt(match[1] ?? '0', 10);
    const minutes = parseInt(match[2] ?? '0', 10);
    const seconds = parseInt(match[3] ?? '0', 10);
    return hours * 3600 + minutes * 60 + seconds;
}

export default async function handler(
    req: VercelRequest,
    res: VercelResponse,
): Promise<void> {
    if (req.method !== 'GET') {
        sendApiError(res, 405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
        return;
    }

    if (!consumeRateLimitToken(`video:${getClientIp(req)}`)) {
        sendApiError(res, 429, 'Too many requests. Please slow down.', 'RATE_LIMITED');
        return;
    }

    const videoId = req.query['id'];
    if (typeof videoId !== 'string' || !VIDEO_ID_REGEX.test(videoId)) {
        sendApiError(res, 400, 'Invalid video ID format', 'INVALID_PARAM');
        return;
    }

    const apiKeys = getYouTubeApiKeys();
    if (apiKeys.length === 0) {
        sendApiError(res, 500, 'YouTube API key not configured', 'SERVER_CONFIG_ERROR');
        return;
    }

    try {
        const response = await fetchYouTubeWithFallback((apiKey) => {
            const url = new URL('https://www.googleapis.com/youtube/v3/videos');
            url.searchParams.set('part', 'snippet,contentDetails');
            url.searchParams.set('id', videoId);
            url.searchParams.set('key', apiKey);
            return url;
        }, apiKeys);

        if (response.status === 403) {
            sendApiError(res, 429, 'YouTube API quota exceeded. Try again later.', 'QUOTA_EXCEEDED');
            return;
        }

        if (!response.ok) {
            sendApiError(res, response.status, 'YouTube API error', 'UPSTREAM_ERROR');
            return;
        }

        const data = (await response.json()) as YouTubeVideoListResponse;
        const item = data.items[0];

        if (!item) {
            sendApiError(res, 404, 'Video not found', 'NOT_FOUND');
            return;
        }

        setApiCacheHeaders(res, 'video');
        res.status(200).json({
            id: item.id,
            title: item.snippet.title,
            channelName: item.snippet.channelTitle,
            thumbnailUrl: item.snippet.thumbnails.medium.url,
            durationSeconds: parseDuration(item.contentDetails.duration),
            chapters: parseVideoChapters(item.snippet.description),
        });
    } catch {
        sendApiError(res, 500, 'Failed to fetch video data', 'INTERNAL_ERROR');
    }
}
