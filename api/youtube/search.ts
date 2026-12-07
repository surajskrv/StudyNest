import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchYouTubeWithFallback, getYouTubeApiKeys } from './_keys.js';
import {
  ALLOWED_DURATIONS,
  ALLOWED_SEARCH_TYPES,
  consumeRateLimitToken,
  getClientIp,
  MAX_SEARCH_QUERY_LENGTH,
  normalizeSearchQueryText,
  sendApiError,
  setApiCacheHeaders,
} from './_shared.js';

interface SearchItem {
  id: { videoId?: string; playlistId?: string };
  snippet: {
    title: string;
    description?: string;
    channelTitle: string;
    thumbnails: {
      medium?: { url: string };
      high?: { url: string };
    };
    publishedAt: string;
  };
}

interface SearchListResponse {
  items: SearchItem[];
  nextPageToken?: string;
}

export default async function handler(
  req: VercelRequest,
  res: VercelResponse,
): Promise<void> {
  if (req.method !== 'GET') {
    sendApiError(res, 405, 'Method not allowed', 'METHOD_NOT_ALLOWED');
    return;
  }

  if (!consumeRateLimitToken(`search:${getClientIp(req)}`)) {
    sendApiError(res, 429, 'Too many search requests. Please wait a moment.', 'RATE_LIMITED');
    return;
  }

  const rawQ = req.query['q'];
  const pageToken = req.query['pageToken'];
  const rawDuration = req.query['duration'];
  const rawType = req.query['type'];

  const searchType = typeof rawType === 'string' ? rawType : 'video';
  if (!ALLOWED_SEARCH_TYPES.has(searchType)) {
    sendApiError(res, 400, 'Invalid search type', 'INVALID_PARAM');
    return;
  }

  const duration = typeof rawDuration === 'string' && rawDuration.length > 0 ? rawDuration : 'medium';
  if (!ALLOWED_DURATIONS.has(duration)) {
    sendApiError(res, 400, 'Invalid duration filter', 'INVALID_PARAM');
    return;
  }

  if (typeof rawQ !== 'string') {
    sendApiError(res, 400, 'Search query must be a string', 'INVALID_PARAM');
    return;
  }
  const normalizedQ = normalizeSearchQueryText(rawQ);
  if (normalizedQ.length < 2 || normalizedQ.length > MAX_SEARCH_QUERY_LENGTH) {
    sendApiError(
      res,
      400,
      `Search query must be between 2 and ${MAX_SEARCH_QUERY_LENGTH} characters`,
      'INVALID_PARAM',
    );
    return;
  }

  const apiKeys = getYouTubeApiKeys();
  if (apiKeys.length === 0) {
    sendApiError(res, 500, 'YouTube API key not configured', 'SERVER_CONFIG_ERROR');
    return;
  }

  try {
    const response = await fetchYouTubeWithFallback((apiKey) => {
      const url = new URL('https://www.googleapis.com/youtube/v3/search');
      url.searchParams.set('part', 'snippet');
      url.searchParams.set('type', searchType);
      url.searchParams.set('q', normalizedQ);
      url.searchParams.set('maxResults', '24');
      url.searchParams.set('order', 'relevance');
      url.searchParams.set('safeSearch', 'moderate');
      url.searchParams.set('key', apiKey);

      if (searchType === 'video') {
        url.searchParams.set('videoCategoryId', '27'); // Education category
        // Prefer longer educational content (avoid most Shorts)
        if (duration === 'medium') {
          url.searchParams.set('videoDuration', 'medium');
        } else if (duration === 'long') {
          url.searchParams.set('videoDuration', 'long');
        } else if (duration === 'short') {
          url.searchParams.set('videoDuration', 'short');
        }
      }

      if (typeof pageToken === 'string' && pageToken.length > 0) {
        url.searchParams.set('pageToken', pageToken);
      }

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

    const data = (await response.json()) as SearchListResponse;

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

    setApiCacheHeaders(res, 'search');
    res.status(200).json({
      results,
      nextPageToken: data.nextPageToken || null,
    });
  } catch (err) {
    console.error(err);
    sendApiError(res, 500, 'Failed to search YouTube', 'INTERNAL_ERROR');
  }
}
