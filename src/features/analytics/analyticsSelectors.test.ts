import { describe, expect, it } from 'vitest';
import type { Playlist, StudySession, Video } from '../../db/db';
import {
    computeDeltaSummary,
    formatBestHourInsight,
    getLocalWeekStart,
    selectAnalyticsFromDailyStats,
    selectAnalyticsSnapshot,
} from './analyticsSelectors';
import { recomputeDailyStats } from '../../db/dailyStats';
import { toDateString } from '../../utils/date';

function makeLocalSession(
    id: string,
    videoId: string,
    year: number,
    month: number,
    day: number,
    hour: number,
    minute: number,
    focusedSeconds: number,
): StudySession {
    const start = new Date(year, month - 1, day, hour, minute, 0, 0);
    const end = new Date(start.getTime() + focusedSeconds * 1000);
    return {
        id,
        videoId,
        startTime: start.toISOString(),
        endTime: end.toISOString(),
        focusedDurationSeconds: focusedSeconds,
        playbackRate: 1,
    };
}

describe('analyticsSelectors week boundaries & deltas', () => {
    it('computes Monday-start local week boundaries cleanly across Sunday and Monday', () => {
        // Sunday Dec 6, 2026 -> Monday is Nov 30, 2026
        const sunday = new Date(2026, 11, 6, 15, 0, 0);
        expect(toDateString(getLocalWeekStart(sunday))).toBe('2026-11-30');

        // Monday Dec 7, 2026 -> Monday is Dec 7, 2026
        const monday = new Date(2026, 11, 7, 9, 0, 0);
        expect(toDateString(getLocalWeekStart(monday))).toBe('2026-12-07');
    });

    it('handles zero baseline in computeDeltaSummary without NaN or Infinity', () => {
        const fromZero = computeDeltaSummary(3600, 0);
        expect(fromZero.diff).toBe(3600);
        expect(fromZero.percentChange).toBeNull();

        const bothZero = computeDeltaSummary(0, 0);
        expect(bothZero.diff).toBe(0);
        expect(bothZero.percentChange).toBeNull();

        const growth = computeDeltaSummary(118, 100);
        expect(growth.diff).toBe(18);
        expect(growth.percentChange).toBe(18);
    });
});

describe('selectAnalyticsSnapshot', () => {
    const videos: Video[] = [
        {
            id: 'v1',
            title: 'Lecture 1',
            channelName: 'Chan',
            thumbnailUrl: '',
            durationSeconds: 3600,
            addedAt: '2026-12-01T00:00:00Z',
            sourceType: 'playlist',
            playlistId: 'pl1',
            sortOrder: 1,
            tag: 'physics',
            favorite: false,
            watched: true,
        },
        {
            id: 'v2',
            title: 'Lecture 2',
            channelName: 'Chan',
            thumbnailUrl: '',
            durationSeconds: 3600,
            addedAt: '2026-12-01T00:00:00Z',
            sourceType: 'playlist',
            playlistId: 'pl1',
            sortOrder: 2,
            tag: 'physics',
            favorite: false,
            watched: false,
        },
    ];
    const playlists: Playlist[] = [
        {
            id: 'pl1',
            title: 'Physics Course',
            channelName: 'Chan',
            thumbnailUrl: '',
            lastSyncedAt: '2026-12-01T00:00:00Z',
            autoSync: true,
            syncIntervalMinutes: 360,
            sortOrder: 1,
            favorite: false,
            watched: false,
        },
    ];

    it('computes weekly summary, best hours, goal history, and playlist finish estimate', () => {
        // Reference date: Wednesday Dec 9, 2026 (week starts Monday Dec 7)
        const ref = new Date(2026, 11, 9, 22, 0, 0);
        const sessions: StudySession[] = [
            // Last week (Dec 2): 1800s
            makeLocalSession('s0', 'v1', 2026, 12, 2, 19, 0, 1800),
            // This week: Dec 7, 8, 9 at 19:00 and 20:00
            makeLocalSession('s1', 'v1', 2026, 12, 7, 19, 0, 1800),
            makeLocalSession('s2', 'v2', 2026, 12, 8, 19, 30, 3600),
            makeLocalSession('s3', 'v2', 2026, 12, 9, 20, 0, 2400),
            makeLocalSession('s4', 'v2', 2026, 12, 9, 20, 45, 1200),
        ];

        const snapshot = selectAnalyticsSnapshot({
            sessions,
            videos,
            playlists,
            range: '7d',
            dailyGoalMinutes: 30,
            referenceDate: ref,
        });

        expect(snapshot.weekSummary.totalSeconds).toBe(9000);
        expect(snapshot.weekSummary.activeDays).toBe(3);
        expect(snapshot.weekSummary.playlistsProgressed).toBe(1);
        expect(snapshot.weekSummary.longestSessionSeconds).toBe(3600);
        expect(snapshot.weekOverWeek.seconds.previous).toBe(1800);
        expect(snapshot.weekOverWeek.seconds.current).toBe(9000);
        expect(snapshot.bestStudyWindowLabel).toBe('You focus best between 7 and 9 pm.');
        expect(snapshot.dailyGoalHistory.daysMet).toBe(3);
        expect(snapshot.playlistCompletions[0]?.watchedCount).toBe(1);
        expect(snapshot.playlistCompletions[0]?.remainingSeconds).toBe(3600);
        expect(snapshot.playlistCompletions[0]?.estimatedFinishLabel).toContain('Est. finish');
    });

    it('reports Not enough data yet when playlist pace is sparse/zero', () => {
        const ref = new Date(2026, 11, 9, 12, 0, 0);
        const snapshot = selectAnalyticsSnapshot({
            sessions: [],
            videos,
            playlists,
            range: '30d',
            dailyGoalMinutes: 60,
            referenceDate: ref,
        });
        expect(snapshot.playlistCompletions[0]?.estimatedFinishLabel).toBe('Not enough data yet');
        expect(formatBestHourInsight(new Array(24).fill(0))).toBe('');
    });

    it('produces identical analytics snapshots from pre-aggregated dailyStats', () => {
        const ref = new Date(2026, 11, 9, 22, 0, 0);
        const sessions: StudySession[] = [
            makeLocalSession('s0', 'v1', 2026, 12, 2, 19, 0, 1800),
            makeLocalSession('s1', 'v1', 2026, 12, 7, 19, 0, 1800),
            makeLocalSession('s2', 'v2', 2026, 12, 8, 19, 30, 3600),
            makeLocalSession('s3', 'v2', 2026, 12, 9, 20, 0, 2400),
        ];
        const fromSessions = selectAnalyticsSnapshot({
            sessions,
            videos,
            playlists,
            range: '7d',
            dailyGoalMinutes: 30,
            referenceDate: ref,
        });
        const dailyStats = recomputeDailyStats(sessions, videos);
        const fromDailyStats = selectAnalyticsFromDailyStats({
            dailyStats,
            videos,
            playlists,
            range: '7d',
            dailyGoalMinutes: 30,
            referenceDate: ref,
        });

        expect(fromDailyStats).toEqual(fromSessions);
    });
});
