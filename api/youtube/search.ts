import type { VercelRequest, VercelResponse } from '@vercel/node';
import { fetchYouTubeWithFallback, getYouTubeApiKeys } from './_keys.js';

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
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const q = req.query['q'];
  const pageToken = req.query['pageToken'];
  const duration = (req.query['duration'] as string) || 'medium'; // short | medium | long | any
  const searchType = req.query['type'] === 'playlist' ? 'playlist' : 'video';

  if (typeof q !== 'string' || q.trim().length < 2) {
    res.status(400).json({ error: 'Search query must be at least 2 characters' });
    return;
  }

  const apiKeys = getYouTubeApiKeys();
  if (apiKeys.length === 0) {
    res.status(500).json({ error: 'YouTube API key not configured' });
    return;
  }

  try {
    const response = await fetchYouTubeWithFallback((apiKey) => {
      const url = new URL('https://www.googleapis.com/youtube/v3/search');
      url.searchParams.set('part', 'snippet');
      url.searchParams.set('type', searchType);
      url.searchParams.set('q', q.trim());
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
      res.status(429).json({ error: 'YouTube API quota exceeded. Try again later.' });
      return;
    }

    if (!response.ok) {
      res.status(response.status).json({ error: 'YouTube API error' });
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

    res.status(200).json({
      results,
      nextPageToken: data.nextPageToken || null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to search YouTube' });
  }
}
