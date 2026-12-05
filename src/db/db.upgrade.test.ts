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
