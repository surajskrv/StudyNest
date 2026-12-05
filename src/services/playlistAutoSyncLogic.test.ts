import { describe, expect, it } from 'vitest';
import {
    computeBackoffDelayMs,
    diffUpstreamPlaylistItems,
    isPlaylistDueForSync,
    isVideoNewFromSync,
    MAX_BACKOFF_MS,
} from './playlistAutoSyncLogic';

describe('isPlaylistDueForSync', () => {
    const now = Date.UTC(2026, 11, 6, 12, 0, 0);

    it('skips playlists with autoSync off, unavailable, or zero interval', () => {
        expect(
            isPlaylistDueForSync(
                { autoSync: false, syncIntervalMinutes: 360, lastSyncedAt: '2026-12-01T00:00:00Z', unavailable: false },
                now,
            ),
        ).toBe(false);
        expect(
            isPlaylistDueForSync(
                { autoSync: true, syncIntervalMinutes: 360, lastSyncedAt: '2026-12-01T00:00:00Z', unavailable: true },
                now,
            ),
        ).toBe(false);
        expect(
            isPlaylistDueForSync(
                { autoSync: true, syncIntervalMinutes: 0, lastSyncedAt: '2026-12-01T00:00:00Z', unavailable: false },
                now,
            ),
        ).toBe(false);
    });

    it('checks elapsed interval and backoff deadline', () => {
        const recent = new Date(now - 2 * 60 * 60 * 1000).toISOString(); // 2h ago
        const stale = new Date(now - 7 * 60 * 60 * 1000).toISOString(); // 7h ago

        expect(
            isPlaylistDueForSync(
                { autoSync: true, syncIntervalMinutes: 360, lastSyncedAt: recent, unavailable: false },
                now,
            ),
        ).toBe(false);
        expect(
            isPlaylistDueForSync(
                { autoSync: true, syncIntervalMinutes: 360, lastSyncedAt: stale, unavailable: false },
                now,
            ),
        ).toBe(true);
        expect(
            isPlaylistDueForSync(
                { autoSync: true, syncIntervalMinutes: 360, lastSyncedAt: stale, unavailable: false },
                now,
                now + 60_000,
            ),
        ).toBe(false);
    });
});

describe('diffUpstreamPlaylistItems', () => {
    const upstream = [
        { videoId: 'v1', title: 'Lecture 1', channelName: 'C', thumbnailUrl: '', publishedAt: '2026-12-01T00:00:00Z' },
        { videoId: 'v2', title: 'Deleted video', channelName: 'C', thumbnailUrl: '', publishedAt: '2026-12-02T00:00:00Z' },
        { videoId: 'v3', title: 'Lecture 3 (user deleted)', channelName: 'C', thumbnailUrl: '', publishedAt: '2026-12-03T00:00:00Z' },
        { videoId: 'v4', title: 'Lecture 4 (new)', channelName: 'C', thumbnailUrl: '', publishedAt: '2026-12-04T00:00:00Z' },
        { videoId: 'v4', title: 'Lecture 4 duplicate', channelName: 'C', thumbnailUrl: '', publishedAt: '2026-12-04T00:00:00Z' },
    ];

    it('skips existing IDs, user-deleted IDs, placeholder deleted titles, and upstream duplicates', () => {
        const diff = diffUpstreamPlaylistItems(
            upstream,
            new Set(['v1']),
            new Set(['v3']),
        );
        expect(diff.map((d) => d.videoId)).toEqual(['v4']);
    });
});

describe('computeBackoffDelayMs', () => {
    it('grows exponentially and caps at 1 hour after 3 failures', () => {
        expect(computeBackoffDelayMs(0)).toBe(0);
        expect(computeBackoffDelayMs(1)).toBe(5 * 60 * 1000);
        expect(computeBackoffDelayMs(2)).toBe(15 * 60 * 1000);
        expect(computeBackoffDelayMs(3)).toBe(45 * 60 * 1000);
        expect(computeBackoffDelayMs(4)).toBe(MAX_BACKOFF_MS);
        expect(computeBackoffDelayMs(10)).toBe(MAX_BACKOFF_MS);
    });
});

describe('isVideoNewFromSync', () => {
    const now = Date.UTC(2026, 11, 6, 12, 0, 0);

    it('returns true only for unwatched sync-added videos within 7 days', () => {
        const twoDaysAgo = new Date(now - 2 * 24 * 60 * 60 * 1000).toISOString();
        const tenDaysAgo = new Date(now - 10 * 24 * 60 * 60 * 1000).toISOString();

        expect(isVideoNewFromSync({ addedBySync: true, watched: false, addedAt: twoDaysAgo }, now)).toBe(true);
        expect(isVideoNewFromSync({ addedBySync: true, watched: true, addedAt: twoDaysAgo }, now)).toBe(false);
        expect(isVideoNewFromSync({ addedBySync: false, watched: false, addedAt: twoDaysAgo }, now)).toBe(false);
        expect(isVideoNewFromSync({ addedBySync: true, watched: false, addedAt: tenDaysAgo }, now)).toBe(false);
    });
});
