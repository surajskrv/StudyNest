import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
    __resetVideoLogSyncForTests,
    flushVideoLogsNow,
    getVideoLogSyncStatus,
    queueVideoWatchEntry,
    VIDEO_LOG_QUEUE_STORAGE_KEY,
} from './videoLogSync';
import { clampVideoWatchEntry } from './videoLogTypes';
import { toDateString } from '../utils/date';

beforeEach(() => {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
        value: {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => store.set(k, v),
            removeItem: (k: string) => store.delete(k),
        },
        configurable: true,
    });
    if (typeof globalThis.window === 'undefined') {
        Object.defineProperty(globalThis, 'window', {
            value: {
                setInterval: globalThis.setInterval.bind(globalThis),
                clearInterval: globalThis.clearInterval.bind(globalThis),
                setTimeout: globalThis.setTimeout.bind(globalThis),
                clearTimeout: globalThis.clearTimeout.bind(globalThis),
            },
            configurable: true,
        });
    }
    __resetVideoLogSyncForTests();
});

afterEach(() => {
    __resetVideoLogSyncForTests();
});

describe('videoLogSync stability & clamping', () => {
    it('clamps future dates (>1 day ahead) and negative or oversized durations before queuing', () => {
        const ref = new Date(2026, 11, 7, 12, 0, 0);
        const clamped = clampVideoWatchEntry(
            {
                video_id: 'v1',
                video_name: 'Physics 1',
                subject: 'physics',
                watched_seconds: 200_000,
                watched_date: '2026-12-25',
            },
            ref,
        );
        expect(clamped.watched_date).toBe(toDateString(ref));
        expect(clamped.watched_seconds).toBe(86_400);

        // Negative entry is ignored at queue boundary
        queueVideoWatchEntry({
            video_id: 'v1',
            video_name: 'Physics 1',
            subject: 'physics',
            watched_seconds: -10,
            watched_date: '2026-12-07',
        });
        expect(getVideoLogSyncStatus().queuedCount).toBe(0);
    });

    it('keeps queue intact on RPC timeout and always clears isFlushing so later flushes succeed', async () => {
        const todayStr = toDateString(new Date());
        queueVideoWatchEntry({
            video_id: 'v1',
            video_name: 'Lecture',
            subject: 'physics',
            watched_seconds: 1200,
            watched_date: todayStr,
        });

        expect(globalThis.localStorage.getItem(VIDEO_LOG_QUEUE_STORAGE_KEY)).toBeTruthy();

        const hangingClient = {
            rpc: vi.fn(() => new Promise(() => {})),
        } as unknown as SupabaseClient;

        const firstResult = await flushVideoLogsNow({
            getClient: async () => hangingClient,
            getUser: async () => ({ id: 'user-1' }),
            timeoutMs: 25,
        });

        expect(firstResult.ok).toBe(false);
        expect(firstResult.error).toContain('timed out');
        expect(getVideoLogSyncStatus().queuedCount).toBe(1);

        // Next flush must NOT be wedged by isFlushing=true
        const okRpc = vi.fn().mockResolvedValue({ error: null });
        const okClient = { rpc: okRpc } as unknown as SupabaseClient;

        const secondResult = await flushVideoLogsNow({
            getClient: async () => okClient,
            getUser: async () => ({ id: 'user-1' }),
            timeoutMs: 500,
        });

        expect(secondResult).toEqual({ ok: true, reason: 'synced' });
        expect(okRpc).toHaveBeenCalledTimes(1);
        expect(getVideoLogSyncStatus().queuedCount).toBe(0);
    });

    it('keeps queue on expired auth, surfaces sign-in prompt, and flushes cleanly once signed in', async () => {
        const todayStr = toDateString(new Date());
        queueVideoWatchEntry({
            video_id: 'v2',
            video_name: 'Calculus',
            subject: 'maths',
            watched_seconds: 900,
            watched_date: todayStr,
        });

        const expiredClient = {
            rpc: vi.fn().mockResolvedValue({ error: { message: 'JWT expired 401', code: 'PGRST301' } }),
        } as unknown as SupabaseClient;

        const resExpired = await flushVideoLogsNow({
            getClient: async () => expiredClient,
            getUser: async () => ({ id: 'user-1' }),
        });

        expect(resExpired.ok).toBe(false);
        expect(resExpired.reason).toBe('auth_expired');
        expect(getVideoLogSyncStatus().lastError).toBe('Please sign in again');
        expect(getVideoLogSyncStatus().queuedCount).toBe(1);

        // Re-authenticated client succeeds without losing or duplicating queue
        const okRpc = vi.fn().mockResolvedValue({ error: null });
        const resRecovered = await flushVideoLogsNow({
            getClient: async () => ({ rpc: okRpc } as unknown as SupabaseClient),
            getUser: async () => ({ id: 'user-1' }),
        });

        expect(resRecovered).toEqual({ ok: true, reason: 'synced' });
        expect(okRpc).toHaveBeenCalledWith('merge_video_logs', {
            new_logs: [
                {
                    video_id: 'v2',
                    video_name: 'Calculus',
                    subject: 'maths',
                    watched_seconds: 900,
                    watched_date: todayStr,
                },
            ],
        });
        expect(getVideoLogSyncStatus().queuedCount).toBe(0);
    });
});
