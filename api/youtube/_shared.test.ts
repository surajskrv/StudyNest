import { afterEach, describe, expect, it } from 'vitest';
import {
    __resetRateLimitForTests,
    buildCanonicalCacheKey,
    consumeRateLimitToken,
    normalizeSearchQueryText,
} from './_shared';

afterEach(() => {
    __resetRateLimitForTests();
});

describe('API cache key normalizer & rate limiter', () => {
    it('normalizes search queries cleanly for consistent cache keys', () => {
        expect(normalizeSearchQueryText('  Calculus   II  ')).toBe('calculus ii');
        const key1 = buildCanonicalCacheKey('/api/youtube/search', {
            q: '  Calculus   II ',
            type: 'video',
            duration: 'medium',
        });
        const key2 = buildCanonicalCacheKey('/api/youtube/search', {
            duration: 'medium',
            type: 'video',
            q: 'calculus ii',
        });
        expect(key1).toBe(key2);
    });

    it('enforces per-IP token bucket limits and refills over time', () => {
        const t0 = 1_796_000_000_000;
        expect(consumeRateLimitToken('ip-1', t0, 2, 1 / 1000)).toBe(true);
        expect(consumeRateLimitToken('ip-1', t0, 2, 1 / 1000)).toBe(true);
        expect(consumeRateLimitToken('ip-1', t0, 2, 1 / 1000)).toBe(false);
        expect(consumeRateLimitToken('ip-1', t0 + 1500, 2, 1 / 1000)).toBe(true);
    });
});
