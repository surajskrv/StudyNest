import { describe, expect, it } from 'vitest';
import {
    MAX_SANITIZED_SESSION_SECONDS,
    sanitizePlaylist,
    sanitizeStudySession,
    sanitizeVideo,
    sanitizeVideoNote,
} from './sanitize';

describe('database row sanitizers', () => {
    it('repairs missing duration and NaN positions on videos', () => {
        const repaired = sanitizeVideo({
            id: 'abc12345678',
            title: '',
            durationSeconds: Number.NaN,
            lastPositionSeconds: -50,
            sortOrder: Number.NaN,
            playbackRate: 99,
        });

        expect(repaired).not.toBeNull();
        expect(repaired?.title).toBe('Untitled video');
        expect(repaired?.durationSeconds).toBe(0);
        expect(repaired?.lastPositionSeconds).toBe(0);
        expect(repaired?.sortOrder).toBe(0);
        expect(repaired?.playbackRate).toBeUndefined();
    });

    it('preserves valid custom subject tags and strips reserved/empty tags', () => {
        expect(sanitizeVideo({ id: 'v1', tag: 'operating-systems' })?.tag).toBe('operating-systems');
        expect(sanitizeVideo({ id: 'v2', tag: '   ' })?.tag).toBeNull();
        expect(sanitizeVideo({ id: 'v3', tag: '__proto__' })?.tag).toBeNull();
    });

    it('drops unrecoverable rows without valid IDs', () => {
        expect(sanitizeVideo({ title: 'no id' })).toBeNull();
        expect(sanitizePlaylist(null)).toBeNull();
        expect(sanitizeVideoNote({ id: 'n1', videoId: 'v1' })).toBeNull();
    });

    it('clamps corrupt session durations > 24h and repairs endTime before startTime', () => {
        const fixed = sanitizeStudySession({
            id: 's1',
            videoId: 'v1',
            startTime: '2026-12-07T10:00:00.000Z',
            endTime: '2026-12-07T08:00:00.000Z',
            focusedDurationSeconds: 200_000,
            playbackRate: -2,
        });

        expect(fixed).not.toBeNull();
        expect(fixed?.focusedDurationSeconds).toBe(MAX_SANITIZED_SESSION_SECONDS);
        expect(Date.parse(fixed?.endTime ?? '')).toBeGreaterThanOrEqual(
            Date.parse(fixed?.startTime ?? ''),
        );
        expect(fixed?.playbackRate).toBe(1);
    });
});
