import { describe, expect, it } from 'vitest';
import {
    applySessionToDailyStatMap,
    recomputeDailyStats,
    selectDailyStudySummary,
    type DailyStat,
} from './dailyStats';
import type { StudySession } from './db';
import { toDateString } from '../utils/date';

describe('dailyStats engine', () => {
    it('keeps incremental updates equal to full recomputation (property-style test)', () => {
        const videos = [
            { id: 'v1', tag: 'physics' as const, playlistId: 'pl1' },
            { id: 'v2', tag: 'maths' as const, playlistId: null },
        ];
        const metaMap = new Map(videos.map((v) => [v.id, { tag: v.tag, playlistId: v.playlistId }]));

        const sequence: StudySession[] = [
            // Session s1 updated three times as it grows (simulating 10s interval saves)
            {
                id: 's1',
                videoId: 'v1',
                startTime: '2026-12-05T18:10:00.000Z',
                endTime: '2026-12-05T18:10:10.000Z',
                focusedDurationSeconds: 10,
                playbackRate: 1,
            },
            {
                id: 's1',
                videoId: 'v1',
                startTime: '2026-12-05T18:10:00.000Z',
                endTime: '2026-12-05T18:12:00.000Z',
                focusedDurationSeconds: 120,
                playbackRate: 1,
            },
            {
                id: 's1',
                videoId: 'v1',
                startTime: '2026-12-05T18:10:00.000Z',
                endTime: '2026-12-05T18:45:00.000Z',
                focusedDurationSeconds: 2100,
                playbackRate: 1.25,
            },
            // Session s2 crossing midnight
            {
                id: 's2',
                videoId: 'v2',
                startTime: '2026-12-06T18:20:00.000Z',
                endTime: '2026-12-06T18:50:00.000Z',
                focusedDurationSeconds: 1800,
                playbackRate: 1,
            },
            {
                id: 's2',
                videoId: 'v2',
                startTime: '2026-12-06T18:20:00.000Z',
                endTime: '2026-12-06T19:10:00.000Z',
                focusedDurationSeconds: 3000,
                playbackRate: 1,
            },
        ];

        const latestById = new Map<string, StudySession>();
        const incrementalMap = new Map<string, DailyStat>();

        for (const next of sequence) {
            const prev = latestById.get(next.id);
            const meta = metaMap.get(next.videoId);
            if (prev) {
                applySessionToDailyStatMap(incrementalMap, prev, meta, -1);
            }
            applySessionToDailyStatMap(incrementalMap, next, meta, 1);
            latestById.set(next.id, next);
        }

        const incrementalResult = Array.from(incrementalMap.values()).sort((a, b) =>
            a.date.localeCompare(b.date),
        );
        const fullResult = recomputeDailyStats(Array.from(latestById.values()), videos);

        expect(incrementalResult).toEqual(fullResult);
    });

    it('computes summary from dailyStats across 20,000 sessions well under 20 ms', () => {
        const refDate = new Date('2026-12-07T12:00:00');
        const sessions: StudySession[] = [];
        const baseMs = refDate.getTime();

        for (let i = 0; i < 20_000; i++) {
            const dayOffset = i % 365;
            const start = new Date(baseMs - dayOffset * 24 * 60 * 60 * 1000);
            const end = new Date(start.getTime() + 600_000);
            sessions.push({
                id: `s-${i}`,
                videoId: `v-${i % 20}`,
                startTime: start.toISOString(),
                endTime: end.toISOString(),
                focusedDurationSeconds: 600,
                playbackRate: 1,
            });
        }

        const stats = recomputeDailyStats(sessions, []);

        const t0 = performance.now();
        const summary = selectDailyStudySummary(stats, refDate);
        const elapsedMs = performance.now() - t0;

        expect(summary.currentStreak).toBe(365);
        expect(summary.todaySeconds).toBeGreaterThan(0);
        expect(stats.find((s) => s.date === toDateString(refDate))?.sessionCount).toBeGreaterThan(50);
        expect(elapsedMs).toBeLessThan(20);
    });
});
