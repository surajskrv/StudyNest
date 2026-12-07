import type { Table } from 'dexie';
import {
    db,
    type Playlist,
    type SessionEvent,
    type StudyNestDB,
    type StudySession,
    type Video,
    type VideoNote,
} from './db';
import {
    sanitizePlaylist,
    sanitizeSessionEvent,
    sanitizeStudySession,
    sanitizeVideo,
    sanitizeVideoNote,
} from './sanitize';
import { recomputeDailyStats } from './dailyStats';
import { safeGetStorage, safeSetStorage } from '../utils/storage';
import { toDateString } from '../utils/date';
import { notifyCrossTabDbChange } from '../services/crossTab';
import { LAST_BACKUP_AT_KEY } from './backupReminder';

export const MAX_BACKUP_FILE_BYTES = 50 * 1024 * 1024; // 50 MB
export const BACKUP_WRITE_CHUNK_SIZE = 500;

export const BACKUP_SETTINGS_KEYS = [
    'studynest_daily_goal_minutes',
    'studynest_analytics_range',
    'studynest_onboarding_done',
    'studynest_playback_rate',
    'studynest_volume',
    'studynest_muted',
    'studynest_strict_focus',
    'studynest_theater_mode',
    'studynest_focus_mode',
    'studynest_timer_minutes',
    'studynest_timer_pause_video',
    'studynest_recent_searches_v1',
    'studynest_install_dismissed',
] as const;

export type BackupSettingsKey = (typeof BACKUP_SETTINGS_KEYS)[number];
export type BackupSettings = Partial<Record<BackupSettingsKey, string>>;

export interface StudyNestBackup {
    app: 'StudyNest';
    schemaVersion: number;
    exportedAt: string;
    videos: Video[];
    playlists: Playlist[];
    studySessions: StudySession[];
    sessionEvents: SessionEvent[];
    videoNotes: VideoNote[];
    settings: BackupSettings;
}

export interface BackupPreview {
    schemaVersion: number;
    exportedAt: string;
    videoCount: number;
    playlistCount: number;
    noteCount: number;
    sessionCount: number;
    totalFocusedSeconds: number;
}

export type BackupValidationResult =
    | { ok: true; backup: StudyNestBackup; preview: BackupPreview }
    | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function collectAllowlistedSettings(): BackupSettings {
    const settings: BackupSettings = {};
    if (typeof localStorage === 'undefined') return settings;
    for (const key of BACKUP_SETTINGS_KEYS) {
        const val = safeGetStorage(key);
        if (val !== null) {
            settings[key] = val;
        }
    }
    return settings;
}

function restoreAllowlistedSettings(settings: BackupSettings, mode: 'merge' | 'replace'): void {
    if (typeof localStorage === 'undefined') return;
    for (const key of BACKUP_SETTINGS_KEYS) {
        const val = settings[key];
        if (typeof val !== 'string') continue;
        if (mode === 'merge' && safeGetStorage(key) !== null) {
            continue;
        }
        safeSetStorage(key, val);
    }
}

function sanitizeBackupSettings(raw: unknown): BackupSettings {
    if (!isRecord(raw)) return {};
    const result: BackupSettings = {};
    for (const key of BACKUP_SETTINGS_KEYS) {
        const val = raw[key];
        if (typeof val === 'string' && val.length <= 20_000) {
            result[key] = val;
        }
    }
    return result;
}

async function chunkedBulkPut<T, K>(table: Table<T, K>, rows: T[]): Promise<void> {
    for (let i = 0; i < rows.length; i += BACKUP_WRITE_CHUNK_SIZE) {
        await table.bulkPut(rows.slice(i, i + BACKUP_WRITE_CHUNK_SIZE));
    }
}

async function chunkedBulkAdd<T, K>(table: Table<T, K>, rows: T[]): Promise<void> {
    for (let i = 0; i < rows.length; i += BACKUP_WRITE_CHUNK_SIZE) {
        await table.bulkAdd(rows.slice(i, i + BACKUP_WRITE_CHUNK_SIZE));
    }
}

function parseIsoMs(iso: string | undefined): number {
    if (!iso) return 0;
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? 0 : ms;
}

function mergeVideos(existing: Video | undefined, incoming: Video): Video {
    if (!existing) return incoming;
    const incomingNewer = parseIsoMs(incoming.addedAt) >= parseIsoMs(existing.addedAt);
    const primary = incomingNewer ? incoming : existing;
    const secondary = incomingNewer ? existing : incoming;

    return {
        ...secondary,
        ...primary,
        watched: existing.watched || incoming.watched,
        favorite: existing.favorite || incoming.favorite,
        lastPositionSeconds: Math.max(
            existing.lastPositionSeconds ?? 0,
            incoming.lastPositionSeconds ?? 0,
        ),
        durationSeconds: primary.durationSeconds || secondary.durationSeconds,
        chapters: primary.chapters ?? secondary.chapters,
        tag: primary.tag ?? secondary.tag,
    };
}

function mergePlaylists(existing: Playlist | undefined, incoming: Playlist): Playlist {
    if (!existing) return incoming;
    const incomingNewer =
        parseIsoMs(incoming.lastSyncedAt) >= parseIsoMs(existing.lastSyncedAt);
    const primary = incomingNewer ? incoming : existing;
    const secondary = incomingNewer ? existing : incoming;
    const removedSet = new Set([
        ...(existing.removedVideoIds ?? []),
        ...(incoming.removedVideoIds ?? []),
    ]);

    return {
        ...secondary,
        ...primary,
        watched: existing.watched || incoming.watched,
        favorite: existing.favorite || incoming.favorite,
        removedVideoIds: Array.from(removedSet),
    };
}

function mergeSession(existing: StudySession | undefined, incoming: StudySession): StudySession {
    if (!existing) return incoming;
    const incomingNewer =
        parseIsoMs(incoming.endTime || incoming.startTime) >=
        parseIsoMs(existing.endTime || existing.startTime);
    if (incomingNewer || incoming.focusedDurationSeconds > existing.focusedDurationSeconds) {
        return incoming;
    }
    return existing;
}

function mergeNote(existing: VideoNote | undefined, incoming: VideoNote): VideoNote {
    if (!existing) return incoming;
    return parseIsoMs(incoming.createdAt) >= parseIsoMs(existing.createdAt) ? incoming : existing;
}

export async function buildBackupPayload(sourceDb: StudyNestDB = db): Promise<StudyNestBackup> {
    const [rawVideos, rawPlaylists, rawSessions, rawEvents, rawNotes] = await Promise.all([
        sourceDb.videos.toArray(),
        sourceDb.playlists.toArray(),
        sourceDb.studySessions.toArray(),
        sourceDb.sessionEvents.toArray(),
        sourceDb.videoNotes.toArray(),
    ]);

    return {
        app: 'StudyNest',
        schemaVersion: sourceDb.verno,
        exportedAt: new Date().toISOString(),
        videos: rawVideos.map(sanitizeVideo).filter((v): v is Video => v !== null),
        playlists: rawPlaylists.map(sanitizePlaylist).filter((p): p is Playlist => p !== null),
        studySessions: rawSessions
            .map(sanitizeStudySession)
            .filter((s): s is StudySession => s !== null),
        sessionEvents: rawEvents
            .map(sanitizeSessionEvent)
            .filter((e): e is SessionEvent => e !== null),
        videoNotes: rawNotes.map(sanitizeVideoNote).filter((n): n is VideoNote => n !== null),
        settings: collectAllowlistedSettings(),
    };
}

export async function exportBackupToFile(sourceDb: StudyNestDB = db): Promise<StudyNestBackup> {
    const payload = await buildBackupPayload(sourceDb);
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `studynest-backup-${toDateString(new Date())}.json`;
    link.click();
    URL.revokeObjectURL(url);

    safeSetStorage(LAST_BACKUP_AT_KEY, String(Date.now()));
    return payload;
}

export function validateBackupPayload(
    raw: unknown,
    maxSupportedSchema: number = db.verno,
): BackupValidationResult {
    if (!isRecord(raw)) {
        return { ok: false, error: 'Backup file must contain a JSON object.' };
    }
    if (raw.app !== 'StudyNest') {
        return { ok: false, error: 'This file is not a valid StudyNest backup.' };
    }
    if (
        typeof raw.schemaVersion !== 'number' ||
        !Number.isInteger(raw.schemaVersion) ||
        raw.schemaVersion < 1
    ) {
        return { ok: false, error: 'Backup schemaVersion is missing or invalid.' };
    }
    if (raw.schemaVersion > maxSupportedSchema) {
        return {
            ok: false,
            error: `This backup uses schema v${raw.schemaVersion}, which is newer than this app version (v${maxSupportedSchema}). Update StudyNest before importing.`,
        };
    }
    if (
        !Array.isArray(raw.videos) ||
        !Array.isArray(raw.playlists) ||
        !Array.isArray(raw.studySessions) ||
        !Array.isArray(raw.videoNotes)
    ) {
        return {
            ok: false,
            error: 'Backup is missing required library or study history tables.',
        };
    }

    const videos = raw.videos.map(sanitizeVideo).filter((v): v is Video => v !== null);
    const playlists = raw.playlists.map(sanitizePlaylist).filter((p): p is Playlist => p !== null);
    const studySessions = raw.studySessions
        .map(sanitizeStudySession)
        .filter((s): s is StudySession => s !== null);
    const rawEvents = Array.isArray(raw.sessionEvents) ? raw.sessionEvents : [];
    const sessionEvents = rawEvents
        .map(sanitizeSessionEvent)
        .filter((e): e is SessionEvent => e !== null);
    const videoNotes = raw.videoNotes
        .map(sanitizeVideoNote)
        .filter((n): n is VideoNote => n !== null);
    const settings = sanitizeBackupSettings(raw.settings);
    const exportedAt =
        typeof raw.exportedAt === 'string' && !Number.isNaN(Date.parse(raw.exportedAt))
            ? raw.exportedAt
            : new Date().toISOString();

    const backup: StudyNestBackup = {
        app: 'StudyNest',
        schemaVersion: raw.schemaVersion,
        exportedAt,
        videos,
        playlists,
        studySessions,
        sessionEvents,
        videoNotes,
        settings,
    };

    const totalFocusedSeconds = studySessions.reduce(
        (sum, s) => sum + Math.max(0, s.focusedDurationSeconds),
        0,
    );

    return {
        ok: true,
        backup,
        preview: {
            schemaVersion: backup.schemaVersion,
            exportedAt,
            videoCount: videos.length,
            playlistCount: playlists.length,
            noteCount: videoNotes.length,
            sessionCount: studySessions.length,
            totalFocusedSeconds,
        },
    };
}

export async function parseBackupFile(
    file: Pick<File, 'size' | 'text'>,
    maxSupportedSchema: number = db.verno,
): Promise<BackupValidationResult> {
    if (file.size > MAX_BACKUP_FILE_BYTES) {
        return {
            ok: false,
            error: 'Backup file exceeds the 50 MB size limit.',
        };
    }
    try {
        const text = await file.text();
        const parsed = JSON.parse(text) as unknown;
        return validateBackupPayload(parsed, maxSupportedSchema);
    } catch {
        return { ok: false, error: 'Could not read or parse backup JSON.' };
    }
}

export type BackupImportMode = 'merge' | 'replace';

export async function importBackup(
    backup: StudyNestBackup,
    mode: BackupImportMode = 'merge',
    targetDb: StudyNestDB = db,
): Promise<void> {
    await targetDb.transaction(
        'rw',
        [
            targetDb.videos,
            targetDb.playlists,
            targetDb.studySessions,
            targetDb.sessionEvents,
            targetDb.videoNotes,
            targetDb.dailyStats,
        ],
        async () => {
            if (mode === 'replace') {
                await Promise.all([
                    targetDb.videos.clear(),
                    targetDb.playlists.clear(),
                    targetDb.studySessions.clear(),
                    targetDb.sessionEvents.clear(),
                    targetDb.videoNotes.clear(),
                ]);

                await chunkedBulkPut(targetDb.playlists, backup.playlists);
                await chunkedBulkPut(targetDb.videos, backup.videos);
                await chunkedBulkPut(targetDb.studySessions, backup.studySessions);
                await chunkedBulkPut(targetDb.videoNotes, backup.videoNotes);
                // Omit auto-increment id on replace so IndexedDB assigns clean contiguous IDs
                const cleanEvents = backup.sessionEvents.map((ev) => ({
                    sessionId: ev.sessionId,
                    eventType: ev.eventType,
                    timestamp: ev.timestamp,
                    playbackRate: ev.playbackRate,
                }));
                await chunkedBulkAdd(targetDb.sessionEvents, cleanEvents);
                const rebuilt = recomputeDailyStats(backup.studySessions, backup.videos);
                await targetDb.dailyStats.clear();
                await chunkedBulkPut(targetDb.dailyStats, rebuilt);
                return;
            }

            // Merge mode (newest wins per record, never deletes existing records)
            const [existingVideos, existingPlaylists, existingSessions, existingEvents, existingNotes] =
                await Promise.all([
                    targetDb.videos.toArray(),
                    targetDb.playlists.toArray(),
                    targetDb.studySessions.toArray(),
                    targetDb.sessionEvents.toArray(),
                    targetDb.videoNotes.toArray(),
                ]);

            const videoMap = new Map(existingVideos.map((v) => [v.id, v] as const));
            const playlistMap = new Map(existingPlaylists.map((p) => [p.id, p] as const));
            const sessionMap = new Map(existingSessions.map((s) => [s.id, s] as const));
            const noteMap = new Map(existingNotes.map((n) => [n.id, n] as const));

            const mergedPlaylists = backup.playlists.map((pl) =>
                mergePlaylists(playlistMap.get(pl.id), pl),
            );
            const mergedVideos = backup.videos.map((v) => mergeVideos(videoMap.get(v.id), v));
            const mergedSessions = backup.studySessions.map((s) =>
                mergeSession(sessionMap.get(s.id), s),
            );
            const mergedNotes = backup.videoNotes.map((n) => mergeNote(noteMap.get(n.id), n));

            const seenEventKeys = new Set(
                existingEvents.map((e) => `${e.sessionId}::${e.eventType}::${e.timestamp}`),
            );
            const newEvents: SessionEvent[] = [];
            for (const ev of backup.sessionEvents) {
                const key = `${ev.sessionId}::${ev.eventType}::${ev.timestamp}`;
                if (!seenEventKeys.has(key)) {
                    seenEventKeys.add(key);
                    newEvents.push({
                        sessionId: ev.sessionId,
                        eventType: ev.eventType,
                        timestamp: ev.timestamp,
                        playbackRate: ev.playbackRate,
                    });
                }
            }

            await chunkedBulkPut(targetDb.playlists, mergedPlaylists);
            await chunkedBulkPut(targetDb.videos, mergedVideos);
            await chunkedBulkPut(targetDb.studySessions, mergedSessions);
            await chunkedBulkPut(targetDb.videoNotes, mergedNotes);
            await chunkedBulkAdd(targetDb.sessionEvents, newEvents);

            const [finalSessions, finalVideos] = await Promise.all([
                targetDb.studySessions.toArray(),
                targetDb.videos.toArray(),
            ]);
            const rebuilt = recomputeDailyStats(finalSessions, finalVideos);
            await targetDb.dailyStats.clear();
            await chunkedBulkPut(targetDb.dailyStats, rebuilt);
        },
    );

    restoreAllowlistedSettings(backup.settings, mode);
    notifyCrossTabDbChange('backup');
}
