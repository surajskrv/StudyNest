import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { StudyNestDB } from './db';
import { buildBackupPayload, importBackup, validateBackupPayload } from './backup';
import {
    BACKUP_REMINDER_DISMISSED_AT_KEY,
    dismissBackupReminder,
    LAST_BACKUP_AT_KEY,
    shouldShowBackupReminder,
} from './backupReminder';

const createdDbs: string[] = [];

afterEach(async () => {
    while (createdDbs.length > 0) {
        const name = createdDbs.pop();
        if (name) await Dexie.delete(name);
    }
});

describe('backup export / import round-trip', () => {
    it('exports, wipes, and restores identical library and history in IndexedDB', async () => {
        const name = `studynest_backup_rt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        createdDbs.push(name);
        const testDb = new StudyNestDB(name);
        await testDb.open();

        await testDb.playlists.put({
            id: 'PL_TEST',
            title: 'Algorithms',
            channelName: 'MIT OCW',
            thumbnailUrl: 'https://i.ytimg.com/vi/x/mqdefault.jpg',
            lastSyncedAt: '2026-12-01T10:00:00.000Z',
            autoSync: true,
            syncIntervalMinutes: 360,
            sortOrder: 1,
            favorite: true,
            watched: false,
            removedVideoIds: ['REMOVED_1'],
            unavailable: false,
        });

        await testDb.videos.put({
            id: 'VID_TEST_1',
            title: 'Lecture 1',
            channelName: 'MIT OCW',
            thumbnailUrl: 'https://i.ytimg.com/vi/x/mqdefault.jpg',
            durationSeconds: 3600,
            addedAt: '2026-12-01T10:00:00.000Z',
            sourceType: 'playlist',
            playlistId: 'PL_TEST',
            sortOrder: 2,
            tag: 'maths',
            favorite: false,
            watched: true,
            lastPositionSeconds: 120,
            playbackRate: 1.5,
        });

        await testDb.studySessions.put({
            id: 'sess-1',
            videoId: 'VID_TEST_1',
            startTime: '2026-12-06T09:00:00.000Z',
            endTime: '2026-12-06T09:45:00.000Z',
            focusedDurationSeconds: 2700,
            playbackRate: 1.5,
        });

        await testDb.sessionEvents.add({
            sessionId: 'sess-1',
            eventType: 'play',
            timestamp: '2026-12-06T09:00:00.000Z',
            playbackRate: 1.5,
        });

        await testDb.videoNotes.put({
            id: 'note-1',
            videoId: 'VID_TEST_1',
            timestampSeconds: 90,
            content: 'Key recurrence relation',
            createdAt: '2026-12-06T09:02:00.000Z',
        });

        const exported = await buildBackupPayload(testDb);
        const validation = validateBackupPayload(JSON.parse(JSON.stringify(exported)), testDb.verno);
        expect(validation.ok).toBe(true);
        if (!validation.ok) return;

        // Wipe database completely
        await Promise.all([
            testDb.videos.clear(),
            testDb.playlists.clear(),
            testDb.studySessions.clear(),
            testDb.sessionEvents.clear(),
            testDb.videoNotes.clear(),
        ]);

        await importBackup(validation.backup, 'replace', testDb);
        const restored = await buildBackupPayload(testDb);

        expect(restored.playlists).toEqual(exported.playlists);
        expect(restored.videos).toEqual(exported.videos);
        expect(restored.studySessions).toEqual(exported.studySessions);
        expect(restored.videoNotes).toEqual(exported.videoNotes);
        expect(restored.sessionEvents.map(({ sessionId, eventType, timestamp, playbackRate }) => ({
            sessionId,
            eventType,
            timestamp,
            playbackRate,
        }))).toEqual(
            exported.sessionEvents.map(({ sessionId, eventType, timestamp, playbackRate }) => ({
                sessionId,
                eventType,
                timestamp,
                playbackRate,
            })),
        );

        testDb.close();
    });

    it('refuses backups from newer schema versions and supports merge without deletion', async () => {
        const futureRes = validateBackupPayload(
            {
                app: 'StudyNest',
                schemaVersion: 99,
                exportedAt: '2026-12-07T00:00:00.000Z',
                videos: [],
                playlists: [],
                studySessions: [],
                sessionEvents: [],
                videoNotes: [],
                settings: {},
            },
            10,
        );
        expect(futureRes.ok).toBe(false);
        if (!futureRes.ok) {
            expect(futureRes.error).toContain('newer');
        }

        const name = `studynest_backup_merge_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        createdDbs.push(name);
        const testDb = new StudyNestDB(name);
        await testDb.open();

        await testDb.videos.put({
            id: 'KEEP_ME',
            title: 'Existing Video',
            channelName: 'Chan',
            thumbnailUrl: '',
            durationSeconds: 100,
            addedAt: '2026-12-05T00:00:00.000Z',
            sourceType: 'manual',
            playlistId: null,
            sortOrder: 1,
            tag: null,
            favorite: false,
            watched: false,
        });

        await importBackup(
            {
                app: 'StudyNest',
                schemaVersion: testDb.verno,
                exportedAt: '2026-12-07T00:00:00.000Z',
                videos: [
                    {
                        id: 'NEW_ONE',
                        title: 'Incoming Video',
                        channelName: 'Chan',
                        thumbnailUrl: '',
                        durationSeconds: 200,
                        addedAt: '2026-12-07T00:00:00.000Z',
                        sourceType: 'manual',
                        playlistId: null,
                        sortOrder: 2,
                        tag: null,
                        favorite: true,
                        watched: false,
                    },
                ],
                playlists: [],
                studySessions: [],
                sessionEvents: [],
                videoNotes: [],
                settings: {},
            },
            'merge',
            testDb,
        );

        const all = await testDb.videos.toArray();
        expect(all.map((v) => v.id).sort()).toEqual(['KEEP_ME', 'NEW_ONE']);
        testDb.close();
    });

    it('respects weekly suppression on auto-backup reminder', () => {
        const store = new Map<string, string>();
        Object.defineProperty(globalThis, 'localStorage', {
            value: {
                getItem: (k: string) => store.get(k) ?? null,
                setItem: (k: string, v: string) => store.set(k, v),
                removeItem: (k: string) => store.delete(k),
            },
            configurable: true,
        });

        const day0 = 1_796_000_000_000;
        expect(shouldShowBackupReminder(10, day0)).toBe(false);
        expect(shouldShowBackupReminder(11, day0)).toBe(true);

        dismissBackupReminder(day0);
        expect(store.get(BACKUP_REMINDER_DISMISSED_AT_KEY)).toBe(String(day0));
        expect(shouldShowBackupReminder(15, day0 + 3 * 24 * 60 * 60 * 1000)).toBe(false);
        expect(shouldShowBackupReminder(15, day0 + 8 * 24 * 60 * 60 * 1000)).toBe(true);

        store.set(LAST_BACKUP_AT_KEY, String(day0));
        expect(shouldShowBackupReminder(15, day0 + 20 * 24 * 60 * 60 * 1000)).toBe(false);
        expect(shouldShowBackupReminder(15, day0 + 31 * 24 * 60 * 60 * 1000)).toBe(true);
    });
});
