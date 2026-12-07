import type { VercelRequest, VercelResponse } from '@vercel/node';

export const MAX_SEARCH_QUERY_LENGTH = 100;
export const ALLOWED_SEARCH_TYPES = new Set(['video', 'playlist']);
export const ALLOWED_DURATIONS = new Set(['short', 'medium', 'long', 'any']);

export type CachePreset = 'search' | 'video' | 'playlist' | 'sync';

const CACHE_HEADERS: Record<CachePreset, string> = {
    search: 'public, s-maxage=3600, stale-while-revalidate=600',
    video: 'public, s-maxage=86400, stale-while-revalidate=3600',
    playlist: 'public, s-maxage=900, stale-while-revalidate=180',
    sync: 'private, max-age=60',
};

export function setApiCacheHeaders(res: VercelResponse, preset: CachePreset): void {
    res.setHeader('Cache-Control', CACHE_HEADERS[preset]);
}

export function sendApiError(
    res: VercelResponse,
    status: number,
    error: string,
    code: string,
): void {
    res.status(status).json({ error, code });
}

export function normalizeSearchQueryText(raw: string): string {
    return raw.trim().replace(/\s+/g, ' ').toLowerCase();
}

export function buildCanonicalCacheKey(
    endpoint: string,
    params: Record<string, string | undefined>,
): string {
    const entries = Object.entries(params)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0)
        .map(([k, v]) => [k, k === 'q' ? normalizeSearchQueryText(v) : v.trim()] as const)
        .sort(([a], [b]) => a.localeCompare(b));

    const sp = new URLSearchParams();
    for (const [k, v] of entries) {
        sp.set(k, v);
    }
    const qs = sp.toString();
    return qs ? `${endpoint}?${qs}` : endpoint;
}

/**
 * Lightweight best-effort in-memory per-IP token bucket limiter.
 * Note: serverless warm containers do not share memory across regions/cold starts,
 * so this provides per-instance burst protection rather than a global distributed quota.
 */
interface Bucket {
    tokens: number;
    lastRefillMs: number;
}

const buckets = new Map<string, Bucket>();
const DEFAULT_CAPACITY = 30;
const DEFAULT_REFILL_PER_MS = 30 / 60_000; // 30 requests / minute

export function getClientIp(req: VercelRequest): string {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string' && forwarded.trim()) {
        return forwarded.split(',')[0]?.trim() || 'unknown';
    }
    if (Array.isArray(forwarded) && forwarded[0]) {
        return forwarded[0].trim();
    }
    return req.socket?.remoteAddress ?? 'unknown';
}

export function consumeRateLimitToken(
    key: string,
    nowMs: number = Date.now(),
    capacity: number = DEFAULT_CAPACITY,
    refillPerMs: number = DEFAULT_REFILL_PER_MS,
): boolean {
    const existing = buckets.get(key);
    const currentTokens = existing
        ? Math.min(capacity, existing.tokens + Math.max(0, nowMs - existing.lastRefillMs) * refillPerMs)
        : capacity;

    if (currentTokens < 1) {
        buckets.set(key, { tokens: currentTokens, lastRefillMs: nowMs });
        return false;
    }

    buckets.set(key, { tokens: currentTokens - 1, lastRefillMs: nowMs });

    if (buckets.size > 1000) {
        for (const [entryKey, bucket] of buckets.entries()) {
            if (nowMs - bucket.lastRefillMs > 300_000) {
                buckets.delete(entryKey);
            }
        }
    }

    return true;
}

export function __resetRateLimitForTests(): void {
    buckets.clear();
}
