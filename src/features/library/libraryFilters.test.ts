import { describe, expect, it } from 'vitest';
import type { Playlist, Video } from '../../db/db';
import {
    buildLibrarySearchParams,
    countActiveFilters,
    filterAndSortLibraryItems,
    parseLibrarySearchParams,
} from './libraryFilters';

function makeVideo(overrides: Partial<Video>): Video {
    return {
        id: 'v1',
        title: 'Video 1',
        channelName: 'Channel',
        thumbnailUrl: '',
        durationSeconds: 600,
        addedAt: '2026-12-01T00:00:00Z',
        sourceType: 'manual',
        playlistId: null,
        sortOrder: 1,
        tag: null,
        favorite: false,
        watched: false,
        ...overrides,
    };
}

function makePlaylist(overrides: Partial<Playlist>): Playlist {
    return {
        id: 'pl1',
        title: 'Playlist 1',
        channelName: 'Channel',
        thumbnailUrl: '',
        lastSyncedAt: '2026-12-01T00:00:00Z',
        autoSync: false,
        syncIntervalMinutes: 360,
        sortOrder: 10,
        favorite: false,
        watched: false,
        ...overrides,
    };
}

describe('libraryFilters URL state', () => {
    it('parses valid query params and falls back cleanly on invalid ones', () => {
        const parsed = parseLibrarySearchParams(
            new URLSearchParams('q=calculus&status=unwatched&tag=maths&sort=duration'),
        );
        expect(parsed).toEqual({
            q: 'calculus',
            status: 'unwatched',
            tag: 'maths',
            sort: 'duration',
        });

        const invalid = parseLibrarySearchParams(
            new URLSearchParams('status=bogus&tag=unknown&sort=bad'),
        );
        expect(invalid).toEqual({
            q: '',
            status: 'all',
            tag: 'all',
            sort: 'recent',
        });
    });

    it('omits defaults when building URLSearchParams and counts active filters', () => {
        const params = buildLibrarySearchParams({
            q: '',
            status: 'all',
            tag: 'all',
            sort: 'recent',
        });
        expect(params.toString()).toBe('');
        expect(countActiveFilters({ status: 'all', tag: 'all' })).toBe(0);
        expect(countActiveFilters({ status: 'favorites', tag: 'physics' })).toBe(2);
    });
});

describe('filterAndSortLibraryItems', () => {
    const videos: Video[] = [
        makeVideo({ id: 'v1', title: 'Optics Lecture', tag: 'physics', sortOrder: 1, lastPositionSeconds: 45 }),
        makeVideo({ id: 'v2', title: 'Organic Chem', tag: 'chemistry', sortOrder: 2, watched: true }),
        makeVideo({ id: 'v3', title: 'Linear Algebra', tag: 'maths', sortOrder: 3, favorite: true }),
        makeVideo({ id: 'pv1', title: 'PL Vid 1', sourceType: 'playlist', playlistId: 'pl1', sortOrder: 11, watched: true }),
        makeVideo({ id: 'pv2', title: 'PL Vid 2', sourceType: 'playlist', playlistId: 'pl1', sortOrder: 12 }),
    ];
    const playlists: Playlist[] = [makePlaylist({ id: 'pl1', title: 'Full Physics Course' })];

    it('filters unwatched (in progress + not started, excluding completed)', () => {
        const result = filterAndSortLibraryItems({
            videos,
            playlists,
            latestActivityByVideo: {},
            state: { q: '', status: 'unwatched', tag: 'all', sort: 'recent' },
        });
        expect(result.map((r) => r.data.id)).toEqual(['v3', 'pl1', 'v1']);
    });

    it('filters by tag across standalone videos and playlist children', () => {
        const result = filterAndSortLibraryItems({
            videos,
            playlists,
            latestActivityByVideo: {},
            state: { q: '', status: 'all', tag: 'physics', sort: 'title' },
        });
        expect(result.map((r) => r.data.id)).toEqual(['v1']);
    });

    it('filters in_progress and sorts by recently_watched', () => {
        const result = filterAndSortLibraryItems({
            videos,
            playlists,
            latestActivityByVideo: { v1: 100, pv1: 200 },
            state: { q: '', status: 'in_progress', tag: 'all', sort: 'recently_watched' },
        });
        expect(result.map((r) => r.data.id)).toEqual(['pl1', 'v1']);
    });
});
