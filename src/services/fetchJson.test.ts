import { describe, expect, it, vi } from 'vitest';
import {
    ApiHttpError,
    buildNormalizedApiUrl,
    computeRetryDelayMs,
    fetchJson,
    NotFoundError,
    QuotaExceededError,
    shouldRetryRequest,
    TimeoutError,
} from './fetchJson';

describe('fetchJson retry, timeout, and cache-key normalization', () => {
    it('does not retry 4xx client errors (400, 404, 429)', async () => {
        const fetchMock = vi.fn().mockResolvedValue(
            new Response(JSON.stringify({ error: 'Not found', code: 'NOT_FOUND' }), {
                status: 404,
            }),
        );

        await expect(
            fetchJson('/api/youtube/video?id=missing', {
                fetchImpl: fetchMock,
                delayImpl: async () => {},
            }),
        ).rejects.toBeInstanceOf(NotFoundError);

        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(shouldRetryRequest(new QuotaExceededError())).toBe(false);
        expect(shouldRetryRequest(new ApiHttpError('Bad param', 400))).toBe(false);
    });

    it('retries 5xx/network errors up to maxRetries and succeeds on recovery', async () => {
        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce(
                new Response(JSON.stringify({ error: 'Upstream hiccup' }), { status: 503 }),
            )
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockResolvedValueOnce(
                new Response(JSON.stringify({ ok: true }), { status: 200 }),
            );

        const delays: number[] = [];
        const result = await fetchJson<{ ok: boolean }>('/api/youtube/video?id=abc12345678', {
            maxRetries: 2,
            fetchImpl: fetchMock,
            delayImpl: async (ms) => {
                delays.push(ms);
            },
        });

        expect(result.ok).toBe(true);
        expect(fetchMock).toHaveBeenCalledTimes(3);
        expect(delays).toHaveLength(2);
        expect(computeRetryDelayMs(0, () => 0)).toBe(300);
        expect(computeRetryDelayMs(1, () => 0)).toBe(600);
        expect(shouldRetryRequest(new TimeoutError())).toBe(true);
    });

    it('normalizes API query keys cleanly with sorted params and lowercased/trimmed q', () => {
        const urlA = buildNormalizedApiUrl('/api/youtube/search', {
            type: 'video',
            q: '  Organic   Chemistry  ',
            duration: 'medium',
        });
        const urlB = buildNormalizedApiUrl('/api/youtube/search', {
            duration: 'medium',
            q: 'organic chemistry',
            type: 'video',
            pageToken: undefined,
        });
        expect(urlA).toBe('/api/youtube/search?duration=medium&q=organic+chemistry&type=video');
        expect(urlB).toBe(urlA);
    });
});
