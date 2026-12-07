import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { describe, expect, it } from 'vitest';
import { StudyNestDB } from './db';

describe('Dexie v9 to v10 migration', () => {
    it('upgrades v9 playlists and videos safely with defaults', async () => {
        const dbName = `studynest_upgrade_test_${Date.now()}`;

        // Create and seed a v9 database
        const v9 = new Dexie(dbName);
        v9.version(9).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
            videoNotes: 'id, videoId, timestampSeconds, createdAt',
        });
        await v9.open();
        await v9.table('playlists').put({
            id: 'PL_OLD_1',
            title: 'Old Playlist',
            channelName: 'Chan',
            thumbnailUrl: '',
            lastSyncedAt: '2026-11-01T00:00:00Z',
            autoSync: false,
            syncIntervalMinutes: 60,
            sortOrder: 1,
            favorite: false,
            watched: false,
        });
        await v9.table('videos').put({
            id: 'VID_OLD_1',
            title: 'Old Video',
            channelName: 'Chan',
            thumbnailUrl: '',
            durationSeconds: 300,
            addedAt: '2026-11-01T00:00:00Z',
            sourceType: 'playlist',
            playlistId: 'PL_OLD_1',
            sortOrder: 2,
            tag: null,
            favorite: false,
            watched: false,
            lastPositionSeconds: 45,
        });
        v9.close();

        // Open with v10 StudyNestDB
        const v10 = new StudyNestDB(dbName);
        await v10.open();

        const upgradedPlaylist = await v10.playlists.get('PL_OLD_1');
        expect(upgradedPlaylist).toBeDefined();
        expect(upgradedPlaylist?.autoSync).toBe(true);
        expect(upgradedPlaylist?.syncIntervalMinutes).toBe(360);
        expect(upgradedPlaylist?.removedVideoIds).toEqual([]);
        expect(upgradedPlaylist?.unavailable).toBe(false);

        const upgradedVideo = await v10.videos.get('VID_OLD_1');
        expect(upgradedVideo).toBeDefined();
        expect(upgradedVideo?.addedBySync).toBe(false);
        expect(upgradedVideo?.playbackRate).toBeUndefined();
        expect(upgradedVideo?.lastPositionSeconds).toBe(45);

        v10.close();
        await Dexie.delete(dbName);
    });
});

describe('Dexie v9/v10 to v11 migration', () => {
    it('backfills dailyStats, lastStudiedAt, and supports [videoId+startTime] compound queries', async () => {
        const dbName = `studynest_v11_test_${Date.now()}`;

        const v10 = new Dexie(dbName);
        v10.version(10).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
            videoNotes: 'id, videoId, timestampSeconds, createdAt',
        });
        await v10.open();
        await v10.table('videos').put({
            id: 'VID_1',
            title: 'Lecture 1',
            channelName: 'Chan',
            thumbnailUrl: '',
            durationSeconds: 1800,
            addedAt: '2026-12-01T10:00:00Z',
            sourceType: 'manual',
            playlistId: null,
            sortOrder: 1,
            tag: 'physics',
            favorite: false,
            watched: false,
        });
        await v10.table('studySessions').put({
            id: 'S_1',
            videoId: 'VID_1',
            startTime: '2026-12-06T09:00:00.000Z',
            endTime: '2026-12-06T09:30:00.000Z',
            focusedDurationSeconds: 1800,
            playbackRate: 1.5,
        });
        v10.close();

        const v11 = new StudyNestDB(dbName);
        await v11.open();

        const stats = await v11.dailyStats.toArray();
        expect(stats.length).toBeGreaterThanOrEqual(1);
        const total = stats.reduce((s, d) => s + d.focusedSeconds, 0);
        expect(total).toBe(1800);
        expect(stats.reduce((s, d) => s + d.bySubject['physics']!, 0)).toBe(1800);

        const vid = await v11.videos.get('VID_1');
        expect(vid?.lastStudiedAt).toBe('2026-12-06T09:30:00.000Z');

        const compound = await v11.studySessions
            .where('[videoId+startTime]')
            .between(['VID_1', '2026-12-01'], ['VID_1', '2026-12-31'])
            .toArray();
        expect(compound).toHaveLength(1);

        v11.close();
        await Dexie.delete(dbName);
    });
});
