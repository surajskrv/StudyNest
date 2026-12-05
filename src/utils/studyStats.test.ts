import { describe, expect, it } from 'vitest';
import { localDateKey } from './date';
import {
    bucketSessionsByLocalDay,
    computeCurrentStreak,
    computeTodayFocusedSeconds,
    splitSessionByLocalDay,
} from './studyStats';

function makeLocalSession(
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    durationMinutes: number,
    focusedSeconds: number,
) {
    const start = new Date(year, month - 1, day, hour, minute, 0, 0);
    const end = new Date(start.getTime() + durationMinutes * 60 * 1000);
    return {
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        focusedDurationSeconds: focusedSeconds,
    };
}

describe('localDateKey', () => {
    it('maps 2026-12-06T22:00:00Z according to local timezone', () => {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const key = localDateKey('2026-12-06T22:00:00Z');
        if (tz === 'Asia/Kolkata') {
            expect(key).toBe('2026-12-07');
        } else if (tz === 'America/Los_Angeles') {
            expect(key).toBe('2026-12-06');
        } else {
            expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        }
    });

    it('returns empty string for invalid inputs and preserves YYYY-MM-DD', () => {
        expect(localDateKey('')).toBe('');
        expect(localDateKey('not-a-date')).toBe('');
        expect(localDateKey('2026-12-07')).toBe('2026-12-07');
    });
});

describe('splitSessionByLocalDay & bucketSessionsByLocalDay', () => {
    it('splits a session crossing local midnight proportionally and preserves total', () => {
        // 23:40 to 00:40 next day -> 20m before midnight (1/3), 40m after midnight (2/3)
        const session = makeLocalSession(2026, 12, 6, 23, 40, 60, 100);
        const slices = splitSessionByLocalDay(session);
        expect(slices).toHaveLength(2);
        expect(slices[0]).toEqual({ date: '2026-12-06', seconds: 33 });
        expect(slices[1]).toEqual({ date: '2026-12-07', seconds: 67 });
        const total = slices.reduce((sum, s) => sum + s.seconds, 0);
        expect(total).toBe(100);
    });

    it('keeps same-day sessions in one local bucket', () => {
        const session = makeLocalSession(2026, 12, 7, 1, 0, 30, 1500);
        const buckets = bucketSessionsByLocalDay([session]);
        expect(buckets.get('2026-12-07')).toBe(1500);
        expect(buckets.size).toBe(1);
    });
});

describe('computeCurrentStreak', () => {
    it('counts consecutive days ending today and stops at a gap', () => {
        const ref = new Date(2026, 11, 7, 10, 0, 0);
        const sessions = [
            makeLocalSession(2026, 12, 4, 15, 0, 20, 600), // gap on Dec 5
            makeLocalSession(2026, 12, 6, 20, 0, 20, 600),
            makeLocalSession(2026, 12, 7, 1, 0, 20, 600),
        ];
        expect(computeCurrentStreak(sessions, ref)).toBe(2);
    });

    it('survives when today is empty but yesterday has study', () => {
        const ref = new Date(2026, 11, 7, 10, 0, 0);
        const sessions = [
            makeLocalSession(2026, 12, 5, 19, 0, 20, 600),
            makeLocalSession(2026, 12, 6, 21, 0, 20, 600),
        ];
        expect(computeCurrentStreak(sessions, ref)).toBe(2);
    });

    it('handles DST transitions cleanly', () => {
        // March 8, 2026 (US spring-forward) and Nov 1, 2026 (US fall-back)
        const springRef = new Date(2026, 2, 9, 12, 0, 0);
        const springSessions = [
            makeLocalSession(2026, 3, 7, 18, 0, 20, 600),
            makeLocalSession(2026, 3, 8, 18, 0, 20, 600),
            makeLocalSession(2026, 3, 9, 9, 0, 20, 600),
        ];
        expect(computeCurrentStreak(springSessions, springRef)).toBe(3);

        const fallRef = new Date(2026, 10, 2, 12, 0, 0);
        const fallSessions = [
            makeLocalSession(2026, 10, 31, 18, 0, 20, 600),
            makeLocalSession(2026, 11, 1, 18, 0, 20, 600),
            makeLocalSession(2026, 11, 2, 9, 0, 20, 600),
        ];
        expect(computeCurrentStreak(fallSessions, fallRef)).toBe(3);
    });
});

describe('computeTodayFocusedSeconds', () => {
    it('does not double count or misattribute UTC-boundary sessions', () => {
        // 2026-12-06T22:00:00Z is 2026-12-07 03:30 IST, 2026-12-06 14:00 PST
        const session = {
            startTime: '2026-12-06T22:00:00Z',
            endTime: '2026-12-06T22:30:00Z',
            focusedDurationSeconds: 1800,
        };
        const istRef = new Date('2026-12-07T04:00:00+05:30');
        const dec7Local = new Date(2026, 11, 7, 12, 0, 0);
        const dec6Local = new Date(2026, 11, 6, 12, 0, 0);

        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (tz === 'Asia/Kolkata') {
            expect(computeTodayFocusedSeconds([session], istRef)).toBe(1800);
            expect(computeTodayFocusedSeconds([session], dec6Local)).toBe(0);
        } else if (tz === 'America/Los_Angeles') {
            expect(computeTodayFocusedSeconds([session], dec6Local)).toBe(1800);
            expect(computeTodayFocusedSeconds([session], dec7Local)).toBe(0);
        } else {
            const total =
                computeTodayFocusedSeconds([session], dec6Local) +
                computeTodayFocusedSeconds([session], dec7Local);
            expect(total).toBe(1800);
        }
    });
});
