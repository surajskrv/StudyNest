import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    ACTIVE_SESSION_CHECKPOINT_KEY,
    computeElapsedDeltaSeconds,
    enforceSessionSanity,
    MAX_SESSION_DURATION_SECONDS,
    recoverStaleOpenSession,
    writeSessionCheckpoint,
} from './sessionAccounting';

afterEach(() => {
    vi.useRealTimers();
});

describe('sessionAccounting reliability', () => {
    it('computes elapsed deltas under fake timers and caps sleep/throttled gaps at 5s', () => {
        vi.useFakeTimers();
        const t0 = 1_796_000_000_000;
        vi.setSystemTime(t0);

        vi.advanceTimersByTime(1000);
        expect(computeElapsedDeltaSeconds(t0, Date.now())).toBe(1);

        // Laptop slept for 2 hours -> capped at 5s
        const tAfterSleep = Date.now() + 2 * 60 * 60 * 1000;
        expect(computeElapsedDeltaSeconds(t0, tAfterSleep)).toBe(5);

        // Negative clock jump ignored
        expect(computeElapsedDeltaSeconds(t0 + 5000, t0)).toBe(0);
    });

    it('rejects negative durations, repairs endTime < startTime, and clamps > 12h sessions', () => {
        expect(
            enforceSessionSanity({
                id: 's1',
                videoId: 'v1',
                startTime: '2026-12-07T10:00:00.000Z',
                endTime: '2026-12-07T10:01:00.000Z',
                focusedDurationSeconds: -10,
                playbackRate: 1,
            }),
        ).toBeNull();

        const checked = enforceSessionSanity({
            id: 's2',
            videoId: 'v1',
            startTime: '2026-12-07T10:00:00.000Z',
            endTime: '2026-12-07T09:00:00.000Z',
            focusedDurationSeconds: 60_000,
            playbackRate: 1.5,
        });

        expect(checked).not.toBeNull();
        expect(checked?.clamped).toBe(true);
        expect(checked?.session.focusedDurationSeconds).toBe(MAX_SESSION_DURATION_SECONDS);
        expect(Date.parse(checked?.session.endTime ?? '')).toBeGreaterThanOrEqual(
            Date.parse(checked?.session.startTime ?? ''),
        );
    });

    it('recovers and closes a stale open session checkpoint on app start', async () => {
        const store = new Map<string, string>();
        Object.defineProperty(globalThis, 'localStorage', {
            value: {
                getItem: (k: string) => store.get(k) ?? null,
                setItem: (k: string, v: string) => store.set(k, v),
                removeItem: (k: string) => store.delete(k),
            },
            configurable: true,
        });

        const t0 = 1_796_000_000_000;
        writeSessionCheckpoint({
            sessionId: 'crashed-sess',
            videoId: 'v123',
            startTime: new Date(t0).toISOString(),
            lastSavedAtMs: t0 + 420_000,
            focusedDurationSeconds: 420,
            playbackRate: 1.25,
        });

        const persist = vi.fn().mockResolvedValue(undefined);
        const recovered = await recoverStaleOpenSession(t0 + 2_000_000, persist);

        expect(recovered).toBe(true);
        expect(persist).toHaveBeenCalledTimes(1);
        expect(persist.mock.calls[0]?.[0]).toMatchObject({
            id: 'crashed-sess',
            videoId: 'v123',
            focusedDurationSeconds: 420,
        });
        expect(store.get(ACTIVE_SESSION_CHECKPOINT_KEY)).toBeUndefined();
    });
});
