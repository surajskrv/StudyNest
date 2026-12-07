import { useSyncExternalStore } from 'react';
import { db } from './db';
import { sanitizePlaylist, sanitizeSessionEvent, sanitizeStudySession, sanitizeVideo, sanitizeVideoNote } from './sanitize';
import { safeGetStorage, safeSetStorage } from '../utils/storage';

export type DbHealthStatus = 'ok' | 'error' | 'blocked' | 'versionchange';
export type DbErrorKind = 'quota' | 'version' | 'closed' | 'private_mode' | 'unknown';

export interface DbHealthState {
    status: DbHealthStatus;
    errorKind: DbErrorKind | null;
    message: string | null;
    storagePersisted: boolean | null;
    usageBytes: number | null;
    quotaBytes: number | null;
}

const PERSIST_REQUESTED_KEY = 'studynest_storage_persist_requested';

let state: DbHealthState = {
    status: 'ok',
    errorKind: null,
    message: null,
    storagePersisted: null,
    usageBytes: null,
    quotaBytes: null,
};

let initialized = false;
const listeners = new Set<() => void>();

function notify(): void {
    for (const listener of listeners) {
        listener();
    }
}

function setState(patch: Partial<DbHealthState>): void {
    state = { ...state, ...patch };
    notify();
}

export function getDbHealthState(): DbHealthState {
    return state;
}

export function subscribeDbHealth(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function useDbHealth(): DbHealthState {
    return useSyncExternalStore(subscribeDbHealth, getDbHealthState, getDbHealthState);
}

export function classifyDbError(err: unknown): { kind: DbErrorKind; message: string } {
    const name = err instanceof Error ? err.name : '';
    const rawMsg = err instanceof Error ? err.message : String(err ?? '');

    if (name === 'QuotaExceededError' || /quota/i.test(rawMsg)) {
        return {
            kind: 'quota',
            message:
                'Browser storage is full. Export a backup, remove unused videos or browser site data, and try again.',
        };
    }
    if (name === 'VersionError' || /version/i.test(rawMsg)) {
        return {
            kind: 'version',
            message:
                'Your browser has a newer StudyNest database version than this tab expects. Refresh the page to load the latest version.',
        };
    }
    if (name === 'DatabaseClosedError' || /DatabaseClosed/i.test(rawMsg)) {
        return {
            kind: 'closed',
            message:
                'The local database connection closed unexpectedly (often due to another tab updating or private browsing limits).',
        };
    }
    if (/SecurityError|InvalidStateError|indexedDB/i.test(name + ' ' + rawMsg)) {
        return {
            kind: 'private_mode',
            message:
                'This browser window is blocking IndexedDB storage (for example strict private mode).',
        };
    }
    return {
        kind: 'unknown',
        message: rawMsg || 'Could not open local study storage.',
    };
}

export function reportDbFailure(err: unknown): void {
    const { kind, message } = classifyDbError(err);
    setState({ status: 'error', errorKind: kind, message });
}

export async function refreshStorageStatus(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.storage) return;
    try {
        const persisted =
            typeof navigator.storage.persisted === 'function'
                ? await navigator.storage.persisted()
                : null;
        const estimate =
            typeof navigator.storage.estimate === 'function'
                ? await navigator.storage.estimate()
                : null;
        setState({
            storagePersisted: persisted,
            usageBytes: typeof estimate?.usage === 'number' ? estimate.usage : null,
            quotaBytes: typeof estimate?.quota === 'number' ? estimate.quota : null,
        });
    } catch {
        // Ignore browser storage API failures in restricted contexts
    }
}

async function requestPersistenceOnce(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return;
    try {
        if (safeGetStorage(PERSIST_REQUESTED_KEY) !== '1') {
            safeSetStorage(PERSIST_REQUESTED_KEY, '1');
            await navigator.storage.persist();
        }
    } catch {
        // Ignore if browser denies or throws
    } finally {
        await refreshStorageStatus();
    }
}

export async function retryDbOpen(): Promise<boolean> {
    try {
        if (!db.isOpen()) {
            await db.open();
        }
        setState({ status: 'ok', errorKind: null, message: null });
        return true;
    } catch (err) {
        reportDbFailure(err);
        return false;
    }
}

export async function exportRecoverableDataJson(): Promise<string> {
    const [rawVideos, rawPlaylists, rawSessions, rawEvents, rawNotes] = await Promise.all([
        db.videos.toArray().catch(() => []),
        db.playlists.toArray().catch(() => []),
        db.studySessions.toArray().catch(() => []),
        db.sessionEvents.toArray().catch(() => []),
        db.videoNotes.toArray().catch(() => []),
    ]);

    const payload = {
        app: 'StudyNest',
        schemaVersion: db.verno,
        exportedAt: new Date().toISOString(),
        partialRecovery: true,
        videos: rawVideos.map(sanitizeVideo).filter((v) => v !== null),
        playlists: rawPlaylists.map(sanitizePlaylist).filter((p) => p !== null),
        studySessions: rawSessions.map(sanitizeStudySession).filter((s) => s !== null),
        sessionEvents: rawEvents.map(sanitizeSessionEvent).filter((e) => e !== null),
        videoNotes: rawNotes.map(sanitizeVideoNote).filter((n) => n !== null),
        settings: {},
    };

    return JSON.stringify(payload, null, 2);
}

export async function resetLocalDatabase(): Promise<void> {
    try {
        db.close();
    } catch {
        // Ignore close error
    }
    await db.delete();
    if (typeof window !== 'undefined') {
        window.location.reload();
    }
}

export function initDbHealth(): () => void {
    if (initialized || typeof window === 'undefined') {
        return () => {};
    }
    initialized = true;

    db.on('blocked', () => {
        setState({
            status: 'blocked',
            errorKind: 'version',
            message: 'Close other StudyNest tabs to finish updating.',
        });
    });

    db.on('versionchange', () => {
        try {
            db.close();
        } catch {
            // Ignore close failures
        }
        setState({
            status: 'versionchange',
            errorKind: 'version',
            message: 'StudyNest updated in another tab. Reload to continue safely.',
        });
    });

    void retryDbOpen();
    void refreshStorageStatus();

    const handleFirstActivity = () => {
        void requestPersistenceOnce();
    };
    window.addEventListener('pointerdown', handleFirstActivity, { once: true, passive: true });
    window.addEventListener('keydown', handleFirstActivity, { once: true, passive: true });

    return () => {
        window.removeEventListener('pointerdown', handleFirstActivity);
        window.removeEventListener('keydown', handleFirstActivity);
    };
}
