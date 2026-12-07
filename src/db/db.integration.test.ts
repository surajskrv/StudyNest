import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import {
    db,
    deletePlaylistKeepVideos,
    deletePlaylistWithVideos,
    deleteVideo,
    saveStudySession,
    StudyNestDB,
} from './db';
import { buildBackupPayload, importBackup, validateBackupPayload } from './backup';
import {
    flushPendingDeletes,
    getPendingDeleteIds,
    schedulePendingDelete,
    undoPendingDelete,
} from '../services/pendingDeletes';

const tempDbNames: string[] = [];

afterEach(async () => {
    for (const kind of ['video', 'playlist', 'note'] as const) {
        for (const id of getPendingDeleteIds(kind)) {
            undoPendingDelete(`${kind}:${id}`);
        }
    }
    await Promise.all([
        db.videos.clear(),
        db.playlists.clear(),
        db.studySessions.clear(),
        db.sessionEvents.clear(),
        db.videoNotes.clear(),
        db.dailyStats.clear(),
    ]);
    while (tempDbNames.length > 0) {
        const name = tempDbNames.pop();
        if (name) await Dexie.delete(name);
    }
});

describe('Dexie integration suite (cascades, multi-step upgrade, backup, pending-delete flush)', () => {
    it('cascades video & playlist deletions cleanly while preserving dailyStats history', async () => {
        await db.open();
        await db.playlists.put({
            id: 'PL_1',
            title: 'Course A',
            channelName: 'Chan',
            thumbnailUrl: '',
            lastSyncedAt: '2026-12-01T00:00:00Z',
            autoSync: true,
            syncIntervalMinutes: 360,
            sortOrder: 1,
            favorite: false,
            watched: false,
            removedVideoIds: [],
            unavailable: false,
        });
        await db.videos.bulkPut([
            {
                id: 'V_1',
                title: 'Lecture 1',
                channelName: 'Chan',
                thumbnailUrl: '',
                durationSeconds: 600,
                addedAt: '2026-12-01T00:00:00Z',
                sourceType: 'playlist',
                playlistId: 'PL_1',
                sortOrder: 2,
                tag: 'physics',
                favorite: false,
                watched: false,
            },
            {
                id: 'V_2',
                title: 'Lecture 2',
                channelName: 'Chan',
                thumbnailUrl: '',
                durationSeconds: 600,
                addedAt: '2026-12-01T00:00:00Z',
                sourceType: 'playlist',
                playlistId: 'PL_1',
                sortOrder: 3,
                tag: 'physics',
                favorite: false,
                watched: false,
            },
        ]);
        await db.videoNotes.put({
            id: 'N_1',
            videoId: 'V_1',
            timestampSeconds: 10,
            content: 'Important formula',
            createdAt: '2026-12-06T09:00:00Z',
        });
        await saveStudySession(
            {
                id: 'S_1',
                videoId: 'V_1',
                startTime: '2026-12-06T09:00:00Z',
                endTime: '2026-12-06T09:10:00Z',
                focusedDurationSeconds: 600,
                playbackRate: 1,
            },
            [{ sessionId: 'S_1', eventType: 'play', timestamp: '2026-12-06T09:00:00Z', playbackRate: 1 }],
        );

        await deleteVideo('V_1');
        expect(await db.videos.get('V_1')).toBeUndefined();
        expect(await db.videoNotes.where('videoId').equals('V_1').count()).toBe(0);
        expect(await db.studySessions.where('videoId').equals('V_1').count()).toBe(0);
        expect(await db.sessionEvents.where('sessionId').equals('S_1').count()).toBe(0);
        expect((await db.playlists.get('PL_1'))?.removedVideoIds).toContain('V_1');
        // Aggregate dailyStats remain intact after cleaning up watched/deleted videos
        expect((await db.dailyStats.toArray()).reduce((s, d) => s + d.focusedSeconds, 0)).toBe(600);

        // Now keep V_2 when deleting playlist PL_1
        await deletePlaylistKeepVideos('PL_1');
        expect(await db.playlists.get('PL_1')).toBeUndefined();
        const standaloneV2 = await db.videos.get('V_2');
        expect(standaloneV2?.playlistId).toBeNull();
        expect(standaloneV2?.sourceType).toBe('manual');

        // Delete another playlist with videos
        await db.playlists.put({
            id: 'PL_2',
            title: 'Course B',
            channelName: 'Chan',
            thumbnailUrl: '',
            lastSyncedAt: '2026-12-01T00:00:00Z',
            autoSync: true,
            syncIntervalMinutes: 360,
            sortOrder: 4,
            favorite: false,
            watched: false,
            removedVideoIds: [],
            unavailable: false,
        });
        await db.videos.put({
            id: 'V_3',
            title: 'Lecture 3',
            channelName: 'Chan',
            thumbnailUrl: '',
            durationSeconds: 300,
            addedAt: '2026-12-01T00:00:00Z',
            sourceType: 'playlist',
            playlistId: 'PL_2',
            sortOrder: 5,
            tag: null,
            favorite: false,
            watched: false,
        });
        await db.videoNotes.put({
            id: 'N_3',
            videoId: 'V_3',
            timestampSeconds: 5,
            content: 'Note 3',
            createdAt: '2026-12-06T09:00:00Z',
        });

        await deletePlaylistWithVideos('PL_2');
        expect(await db.playlists.get('PL_2')).toBeUndefined();
        expect(await db.videos.get('V_3')).toBeUndefined();
        expect(await db.videoNotes.get('N_3')).toBeUndefined();
    });

    it('upgrades cleanly across v9 -> v10 -> v11 preserving data and defaults', async () => {
        const name = `studynest_v9_to_v11_${Date.now()}`;
        tempDbNames.push(name);

        const v9 = new Dexie(name);
        v9.version(9).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
            videoNotes: 'id, videoId, timestampSeconds, createdAt',
        });
        await v9.open();
        await v9.table('playlists').put({
            id: 'PL_LEGACY',
            title: 'Legacy PL',
            channelName: 'Chan',
            thumbnailUrl: '',
            lastSyncedAt: '2026-10-01T00:00:00Z',
            autoSync: false,
            syncIntervalMinutes: 60,
            sortOrder: 1,
            favorite: false,
            watched: false,
        });
        await v9.table('videos').put({
            id: 'V_LEGACY',
            title: 'Legacy Video',
            channelName: 'Chan',
            thumbnailUrl: '',
            durationSeconds: 1000,
            addedAt: '2026-10-01T00:00:00Z',
            sourceType: 'playlist',
            playlistId: 'PL_LEGACY',
            sortOrder: 2,
            tag: 'maths',
            favorite: true,
            watched: false,
        });
        await v9.table('studySessions').put({
            id: 'S_LEGACY',
            videoId: 'V_LEGACY',
            startTime: '2026-12-05T10:00:00.000Z',
            endTime: '2026-12-05T10:15:00.000Z',
            focusedDurationSeconds: 900,
            playbackRate: 1,
        });
        v9.close();

        const upgraded = new StudyNestDB(name);
        await upgraded.open();

        const pl = await upgraded.playlists.get('PL_LEGACY');
        expect(pl?.autoSync).toBe(true);
        expect(pl?.removedVideoIds).toEqual([]);

        const vid = await upgraded.videos.get('V_LEGACY');
        expect(vid?.addedBySync).toBe(false);
        expect(vid?.lastStudiedAt).toBe('2026-12-05T10:15:00.000Z');

        const stats = await upgraded.dailyStats.toArray();
        expect(stats.reduce((s, d) => s + d.focusedSeconds, 0)).toBe(900);

        // Backup round-trip on upgraded DB preserves dailyStats too
        const exported = await buildBackupPayload(upgraded);
        const validated = validateBackupPayload(JSON.parse(JSON.stringify(exported)), upgraded.verno);
        expect(validated.ok).toBe(true);
        if (validated.ok) {
            await upgraded.videos.clear();
            await upgraded.dailyStats.clear();
            await importBackup(validated.backup, 'replace', upgraded);
            const restoredStats = await upgraded.dailyStats.toArray();
            expect(restoredStats.reduce((s, d) => s + d.focusedSeconds, 0)).toBe(900);
        }

        upgraded.close();
    });

    it('handles pending delete scheduling, undo cancellation, and flush to Dexie', async () => {
        await db.open();
        await db.videos.bulkPut([
            {
                id: 'V_UNDO',
                title: 'Undo me',
                channelName: 'Chan',
                thumbnailUrl: '',
                durationSeconds: 100,
                addedAt: '2026-12-07T00:00:00Z',
                sourceType: 'manual',
                playlistId: null,
                sortOrder: 1,
                tag: null,
                favorite: false,
                watched: false,
            },
            {
                id: 'V_FLUSH',
                title: 'Flush me',
                channelName: 'Chan',
                thumbnailUrl: '',
                durationSeconds: 100,
                addedAt: '2026-12-07T00:00:00Z',
                sourceType: 'manual',
                playlistId: null,
                sortOrder: 2,
                tag: null,
                favorite: false,
                watched: false,
            },
        ]);

        const kUndo = schedulePendingDelete({
            kind: 'video',
            id: 'V_UNDO',
            delayMs: 60_000,
            commit: () => deleteVideo('V_UNDO'),
        });
        expect(getPendingDeleteIds('video')).toEqual(new Set(['V_UNDO']));
        expect(undoPendingDelete(kUndo)).toBe(true);
        expect(getPendingDeleteIds('video')).toEqual(new Set());

        schedulePendingDelete({
            kind: 'video',
            id: 'V_FLUSH',
            delayMs: 60_000,
            commit: () => deleteVideo('V_FLUSH'),
        });
        expect(getPendingDeleteIds('video')).toEqual(new Set(['V_FLUSH']));

        await flushPendingDeletes();
        expect(await db.videos.get('V_UNDO')).toBeDefined();
        expect(await db.videos.get('V_FLUSH')).toBeUndefined();
    });
});
