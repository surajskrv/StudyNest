import Dexie, { type Table } from 'dexie';
import { bucketSessionsByLocalDay } from '../utils/studyStats';
import {
    sanitizePlaylist,
    sanitizeStudySession,
    sanitizeVideo,
    sanitizeVideoNote,
} from './sanitize';
import { notifyCrossTabDbChange } from '../services/crossTab';

// ─── Type Definitions ────────────────────────────────────────────────

export type VideoTag = 'physics' | 'chemistry' | 'maths' | 'custom' | null;

export interface VideoChapter {
    title: string;
    timeSeconds: number;
}

export interface Video {
    id: string; // YouTube video ID (primary key)
    title: string;
    channelName: string;
    thumbnailUrl: string;
    durationSeconds: number;
    addedAt: string; // ISO timestamp
    sourceType: 'manual' | 'playlist';
    playlistId: string | null;
    sortOrder: number;
    tag: VideoTag;
    favorite: boolean;
    watched: boolean;
    lastPositionSeconds?: number;
    chapters?: VideoChapter[];
    addedBySync?: boolean;
    playbackRate?: number;
}

export interface Playlist {
    id: string; // YouTube playlist ID (primary key)
    title: string;
    channelName: string;
    thumbnailUrl: string;
    lastSyncedAt: string; // ISO timestamp
    autoSync: boolean;
    syncIntervalMinutes: number;
    sortOrder: number;
    favorite: boolean;
    watched: boolean;
    removedVideoIds?: string[];
    unavailable?: boolean;
}

export const AUTOSYNC_UPGRADED_TOAST_KEY = 'studynest_autosync_upgraded_toast';

export interface StudySession {
    id: string; // uuid
    videoId: string;
    startTime: string; // ISO timestamp
    endTime: string; // ISO timestamp
    focusedDurationSeconds: number;
    playbackRate: number;
}

export type SessionEventType =
    | 'play'
    | 'pause'
    | 'focus_lost'
    | 'focus_gained'
    | 'rate_change';

export interface SessionEvent {
    id?: number; // auto-increment
    sessionId: string;
    eventType: SessionEventType;
    timestamp: string; // ISO timestamp
    playbackRate: number;
}

export interface VideoNote {
    id: string; // uuid
    videoId: string;
    timestampSeconds: number;
    content: string;
    createdAt: string; // ISO timestamp
}

// ─── Database ────────────────────────────────────────────────────────

export class StudyNestDB extends Dexie {
    videos!: Table<Video, string>;
    playlists!: Table<Playlist, string>;
    studySessions!: Table<StudySession, string>;
    sessionEvents!: Table<SessionEvent, number>;
    videoNotes!: Table<VideoNote, string>;

    constructor(dbName = 'studynest') {
        super(dbName);

        this.version(1).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
        });

        this.version(2).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
        });

        this.version(3).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
        }).upgrade(tx => {
            return tx.table('videos').toCollection().modify(video => {
                if (video.tag === undefined) {
                    video.tag = null;
                }
            });
        });

        this.version(4).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
        }).upgrade(async tx => {
            await tx.table('videos').toCollection().modify(video => {
                if (video.favorite === undefined) video.favorite = false;
            });
            await tx.table('playlists').toCollection().modify(playlist => {
                if (playlist.favorite === undefined) playlist.favorite = false;
            });
        });

        this.version(5).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
        }).upgrade(async tx => {
            await tx.table('videos').toCollection().modify(video => {
                if (video.watched === undefined) video.watched = false;
            });
            await tx.table('playlists').toCollection().modify(playlist => {
                if (playlist.watched === undefined) playlist.watched = false;
            });
        });

        this.version(6).stores({
            videos: 'id, playlistId, customFolderId, sortOrder, addedAt',
            playlists: 'id, customFolderId, sortOrder',
            customFolders: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
        }).upgrade(async tx => {
            await tx.table('videos').toCollection().modify(video => {
                if (video.customFolderId === undefined) video.customFolderId = null;
            });
            await tx.table('playlists').toCollection().modify(playlist => {
                if (playlist.customFolderId === undefined) playlist.customFolderId = null;
            });
        });

        this.version(7).stores({
            videos: 'id, playlistId, customFolderId, sortOrder, addedAt',
            playlists: 'id, customFolderId, sortOrder',
            customFolders: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
        }).upgrade(async tx => {
            await tx.table('videos').toCollection().modify(video => {
                if (video.lastPositionSeconds === undefined) video.lastPositionSeconds = 0;
            });
        });

        this.version(8).stores({
            videos: 'id, playlistId, customFolderId, sortOrder, addedAt',
            playlists: 'id, customFolderId, sortOrder',
            customFolders: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
            videoNotes: 'id, videoId, timestampSeconds, createdAt',
        });

        // v9: Remove incomplete Custom Folders feature (table & foreign-key fields).
        // Kept historical v6-v8 definitions above for clean Dexie upgrades; folders can be re-added later if needed.
        this.version(9).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            customFolders: null,
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
            videoNotes: 'id, videoId, timestampSeconds, createdAt',
        }).upgrade(async tx => {
            await tx.table('videos').toCollection().modify((video: Record<string, unknown>) => {
                delete video.customFolderId;
            });
            await tx.table('playlists').toCollection().modify((playlist: Record<string, unknown>) => {
                delete playlist.customFolderId;
            });
        });

        // v10: Add playlist auto-sync fields (removedVideoIds, unavailable, autoSync defaults),
        // video addedBySync flag, and per-video playbackRate memory.
        this.version(10).stores({
            videos: 'id, playlistId, sortOrder, addedAt',
            playlists: 'id, sortOrder',
            studySessions: 'id, videoId, startTime',
            sessionEvents: '++id, sessionId, eventType, timestamp',
            videoNotes: 'id, videoId, timestampSeconds, createdAt',
        }).upgrade(async tx => {
            let upgradedPlaylists = false;
            await tx.table('playlists').toCollection().modify((playlist: Record<string, unknown>) => {
                if (playlist.removedVideoIds === undefined) playlist.removedVideoIds = [];
                if (playlist.unavailable === undefined) playlist.unavailable = false;
                if (playlist.autoSync === false) {
                    playlist.autoSync = true;
                    playlist.syncIntervalMinutes = 360;
                    upgradedPlaylists = true;
                } else if (playlist.syncIntervalMinutes === undefined) {
                    playlist.syncIntervalMinutes = 360;
                }
            });
            await tx.table('videos').toCollection().modify((video: Record<string, unknown>) => {
                if (video.addedBySync === undefined) video.addedBySync = false;
            });
            if (upgradedPlaylists && typeof localStorage !== 'undefined') {
                try {
                    if (!localStorage.getItem(AUTOSYNC_UPGRADED_TOAST_KEY)) {
                        localStorage.setItem(AUTOSYNC_UPGRADED_TOAST_KEY, 'pending');
                    }
                } catch {
                    // Ignore storage errors inside IndexedDB upgrade
                }
            }
        });
    }
}

export const db = new StudyNestDB();

// ─── Repository Helpers ──────────────────────────────────────────────

export async function getVideos(): Promise<Video[]> {
    const rows = await db.videos.orderBy('sortOrder').toArray();
    return rows.map(sanitizeVideo).filter((v): v is Video => v !== null);
}

export async function getVideoById(id: string): Promise<Video | undefined> {
    const row = await db.videos.get(id);
    if (!row) return undefined;
    return sanitizeVideo(row) ?? undefined;
}

export async function updateVideoTag(id: string, tag: VideoTag): Promise<void> {
    await db.videos.update(id, { tag });
    notifyCrossTabDbChange('library');
}

export async function toggleVideoFavorite(id: string): Promise<boolean> {
    const video = await db.videos.get(id);
    if (!video) return false;
    const newFav = !video.favorite;
    await db.videos.update(id, { favorite: newFav });
    notifyCrossTabDbChange('library');
    return newFav;
}

export async function togglePlaylistFavorite(id: string): Promise<boolean> {
    const playlist = await db.playlists.get(id);
    if (!playlist) return false;
    const newFav = !playlist.favorite;
    await db.playlists.update(id, { favorite: newFav });
    notifyCrossTabDbChange('library');
    return newFav;
}

export async function toggleVideoWatched(id: string): Promise<boolean> {
    const video = await db.videos.get(id);
    if (!video) return false;
    const newVal = !video.watched;
    await db.videos.update(id, { watched: newVal });
    notifyCrossTabDbChange('library');
    return newVal;
}

export async function setVideoWatched(id: string, watched: boolean): Promise<void> {
    await db.videos.update(id, { watched });
    notifyCrossTabDbChange('library');
}

export async function updateVideoLastPosition(id: string, lastPositionSeconds: number): Promise<void> {
    await db.videos.update(id, {
        lastPositionSeconds: Math.max(0, Math.floor(lastPositionSeconds)),
    });
}

export async function updateVideoPlaybackRate(id: string, playbackRate: number): Promise<void> {
    await db.videos.update(id, { playbackRate });
}

export async function updatePlaylistSyncSettings(
    id: string,
    patch: Partial<Pick<Playlist, 'autoSync' | 'syncIntervalMinutes' | 'unavailable' | 'lastSyncedAt' | 'removedVideoIds'>>,
): Promise<void> {
    await db.playlists.update(id, patch);
    notifyCrossTabDbChange('library');
}

export async function togglePlaylistWatched(id: string): Promise<boolean> {
    const playlist = await db.playlists.get(id);
    if (!playlist) return false;
    const newVal = !playlist.watched;
    await db.playlists.update(id, { watched: newVal });
    notifyCrossTabDbChange('library');
    return newVal;
}

export async function deleteVideo(id: string): Promise<void> {
    await db.transaction('rw', [db.videos, db.playlists, db.studySessions, db.sessionEvents, db.videoNotes], async () => {
        const existingVideo = await db.videos.get(id);
        if (existingVideo?.playlistId) {
            const playlist = await db.playlists.get(existingVideo.playlistId);
            if (playlist) {
                const prevRemoved = Array.isArray(playlist.removedVideoIds)
                    ? playlist.removedVideoIds
                    : [];
                if (!prevRemoved.includes(id)) {
                    await db.playlists.update(playlist.id, {
                        removedVideoIds: [...prevRemoved, id],
                    });
                }
            }
        }
        const sessions = await db.studySessions.where('videoId').equals(id).toArray();
        const sessionIds = sessions.map((s) => s.id);
        await db.sessionEvents.where('sessionId').anyOf(sessionIds).delete();
        await db.studySessions.where('videoId').equals(id).delete();
        await db.videoNotes.where('videoId').equals(id).delete();
        await db.videos.delete(id);
    });
    notifyCrossTabDbChange('library');
}

export async function getVideosByPlaylist(playlistId: string): Promise<Video[]> {
    const rows = await db.videos.where('playlistId').equals(playlistId).sortBy('sortOrder');
    return rows.map(sanitizeVideo).filter((v): v is Video => v !== null);
}

export async function getPlaylists(): Promise<Playlist[]> {
    const rows = await db.playlists.orderBy('sortOrder').toArray();
    return rows.map(sanitizePlaylist).filter((p): p is Playlist => p !== null);
}

export async function getPlaylistById(id: string): Promise<Playlist | undefined> {
    const row = await db.playlists.get(id);
    if (!row) return undefined;
    return sanitizePlaylist(row) ?? undefined;
}

export interface PlaylistDeletionSummary {
    videoCount: number;
    noteCount: number;
    sessionCount: number;
    totalFocusedSeconds: number;
}

export async function getPlaylistDeletionSummary(
    id: string,
): Promise<PlaylistDeletionSummary> {
    const videos = await db.videos.where('playlistId').equals(id).toArray();
    const videoIds = videos.map((v) => v.id);
    if (videoIds.length === 0) {
        return { videoCount: 0, noteCount: 0, sessionCount: 0, totalFocusedSeconds: 0 };
    }
    const [noteCount, sessions] = await Promise.all([
        db.videoNotes.where('videoId').anyOf(videoIds).count(),
        db.studySessions.where('videoId').anyOf(videoIds).toArray(),
    ]);
    const totalFocusedSeconds = sessions.reduce(
        (sum, s) => sum + Math.max(0, s.focusedDurationSeconds),
        0,
    );
    return {
        videoCount: videos.length,
        noteCount,
        sessionCount: sessions.length,
        totalFocusedSeconds,
    };
}

export async function deletePlaylistKeepVideos(id: string): Promise<void> {
    await db.transaction('rw', [db.playlists, db.videos], async () => {
        await db.videos.where('playlistId').equals(id).modify({
            sourceType: 'manual',
            playlistId: null,
        });
        await db.playlists.delete(id);
    });
    notifyCrossTabDbChange('library');
}

export async function deletePlaylistWithVideos(id: string): Promise<void> {
    await db.transaction('rw', [db.playlists, db.videos, db.studySessions, db.sessionEvents, db.videoNotes], async () => {
        const videos = await db.videos.where('playlistId').equals(id).toArray();
        for (const v of videos) {
            const sessions = await db.studySessions.where('videoId').equals(v.id).toArray();
            const sessionIds = sessions.map((s) => s.id);
            if (sessionIds.length > 0) {
                await db.sessionEvents.where('sessionId').anyOf(sessionIds).delete();
            }
            await db.studySessions.where('videoId').equals(v.id).delete();
            await db.videoNotes.where('videoId').equals(v.id).delete();
        }
        await db.videos.where('playlistId').equals(id).delete();
        await db.playlists.delete(id);
    });
    notifyCrossTabDbChange('library');
}

export async function getStudySessions(): Promise<StudySession[]> {
    const rows = await db.studySessions.orderBy('startTime').toArray();
    return rows.map(sanitizeStudySession).filter((s): s is StudySession => s !== null);
}

export async function getSessionsByVideoId(videoId: string): Promise<StudySession[]> {
    const rows = await db.studySessions.where('videoId').equals(videoId).toArray();
    return rows.map(sanitizeStudySession).filter((s): s is StudySession => s !== null);
}

/** Latest study session timestamp (ms) keyed by videoId */
export async function getLatestActivityByVideo(): Promise<Record<string, number>> {
    const sessions = await getStudySessions();
    const latest: Record<string, number> = {};
    for (const session of sessions) {
        const ts = Date.parse(session.endTime || session.startTime);
        if (!Number.isNaN(ts) && ts > (latest[session.videoId] ?? 0)) {
            latest[session.videoId] = ts;
        }
    }
    return latest;
}

/** Aggregate study minutes per day for heatmap */
export async function getDailyStudyMinutes(): Promise<{ date: string; totalMinutes: number }[]> {
    const sessions = await getStudySessions();
    const dayMap = bucketSessionsByLocalDay(sessions);

    return Array.from(dayMap.entries())
        .map(([date, totalSeconds]) => ({ date, totalMinutes: Math.round(totalSeconds / 60) }))
        .sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Video Notes Helpers ─────────────────────────────────────────────

export async function addVideoNote(note: VideoNote): Promise<void> {
    await db.videoNotes.put(note);
}

export async function getVideoNotes(videoId: string): Promise<VideoNote[]> {
    const rows = await db.videoNotes.where('videoId').equals(videoId).sortBy('timestampSeconds');
    return rows.map(sanitizeVideoNote).filter((n): n is VideoNote => n !== null);
}

export async function deleteVideoNote(id: string): Promise<void> {
    await db.videoNotes.delete(id);
}

export interface RepairReport {
    repairedVideos: number;
    repairedSessions: number;
    repairedNotes: number;
    removedOrphanNotes: number;
    removedOrphanSessions: number;
    removedOrphanEvents: number;
}

export async function repairDatabaseData(targetDb: StudyNestDB = db): Promise<RepairReport> {
    const report: RepairReport = {
        repairedVideos: 0,
        repairedSessions: 0,
        repairedNotes: 0,
        removedOrphanNotes: 0,
        removedOrphanSessions: 0,
        removedOrphanEvents: 0,
    };

    await targetDb.transaction(
        'rw',
        [
            targetDb.videos,
            targetDb.playlists,
            targetDb.studySessions,
            targetDb.sessionEvents,
            targetDb.videoNotes,
        ],
        async () => {
            const [rawVideos, rawSessions, rawNotes, rawEvents] = await Promise.all([
                targetDb.videos.toArray(),
                targetDb.studySessions.toArray(),
                targetDb.videoNotes.toArray(),
                targetDb.sessionEvents.toArray(),
            ]);

            const validVideoIds = new Set<string>();
            const videosToPut: Video[] = [];
            const badVideoIds: string[] = [];

            for (const row of rawVideos) {
                const cleaned = sanitizeVideo(row);
                if (!cleaned) {
                    if (typeof (row as { id?: unknown }).id === 'string') {
                        badVideoIds.push((row as { id: string }).id);
                    }
                    continue;
                }
                validVideoIds.add(cleaned.id);
                if (JSON.stringify(row) !== JSON.stringify(cleaned)) {
                    videosToPut.push(cleaned);
                    report.repairedVideos++;
                }
            }
            if (videosToPut.length > 0) await targetDb.videos.bulkPut(videosToPut);
            if (badVideoIds.length > 0) await targetDb.videos.bulkDelete(badVideoIds);

            const validSessionIds = new Set<string>();
            const sessionsToPut: StudySession[] = [];
            const sessionsToDelete: string[] = [];

            for (const row of rawSessions) {
                const cleaned = sanitizeStudySession(row);
                if (!cleaned || !validVideoIds.has(cleaned.videoId)) {
                    if (typeof (row as { id?: unknown }).id === 'string') {
                        sessionsToDelete.push((row as { id: string }).id);
                    }
                    report.removedOrphanSessions++;
                    continue;
                }
                validSessionIds.add(cleaned.id);
                if (JSON.stringify(row) !== JSON.stringify(cleaned)) {
                    sessionsToPut.push(cleaned);
                    report.repairedSessions++;
                }
            }
            if (sessionsToPut.length > 0) await targetDb.studySessions.bulkPut(sessionsToPut);
            if (sessionsToDelete.length > 0) await targetDb.studySessions.bulkDelete(sessionsToDelete);

            const notesToPut: VideoNote[] = [];
            const notesToDelete: string[] = [];
            for (const row of rawNotes) {
                const cleaned = sanitizeVideoNote(row);
                if (!cleaned || !validVideoIds.has(cleaned.videoId)) {
                    if (typeof (row as { id?: unknown }).id === 'string') {
                        notesToDelete.push((row as { id: string }).id);
                    }
                    report.removedOrphanNotes++;
                    continue;
                }
                if (JSON.stringify(row) !== JSON.stringify(cleaned)) {
                    notesToPut.push(cleaned);
                    report.repairedNotes++;
                }
            }
            if (notesToPut.length > 0) await targetDb.videoNotes.bulkPut(notesToPut);
            if (notesToDelete.length > 0) await targetDb.videoNotes.bulkDelete(notesToDelete);

            const eventsToDelete: number[] = [];
            for (const ev of rawEvents) {
                if (!validSessionIds.has(ev.sessionId) && typeof ev.id === 'number') {
                    eventsToDelete.push(ev.id);
                    report.removedOrphanEvents++;
                }
            }
            if (eventsToDelete.length > 0) {
                await targetDb.sessionEvents.bulkDelete(eventsToDelete);
            }
        },
    );

    notifyCrossTabDbChange('library');
    return report;
}
