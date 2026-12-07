import type { SupabaseClient } from '@supabase/supabase-js';
import { getCurrentSessionUser, onAuthStateChange } from './auth';
import { getStudySessions, getVideos } from '../db/db';
import { toDateString } from '../utils/date';
import { safeGetStorage, safeRemoveStorage, safeSetStorage } from '../utils/storage';
import { splitSessionByLocalDay } from '../utils/studyStats';
import {
    getSupabaseClient,
    hasStoredSupabaseSession,
    hasSupabaseConfig,
    subscribeSupabaseActivation,
} from './supabaseClient';
import { makeVideoLogKey } from './videoLogMerge';
import {
    clampVideoWatchEntry,
    isValidVideoWatchEntry,
    type VideoWatchEntry,
} from './videoLogTypes';
import { withTabLock } from './tabLock';
import { describeSyncError } from './syncErrors';

type SyncState = 'idle' | 'queued' | 'syncing' | 'error';

interface SyncStatus {
    state: SyncState;
    queuedCount: number;
    lastSyncedAt: string | null;
    lastError: string | null;
}

export interface FlushResult {
    ok: boolean;
    reason: 'synced' | 'noop' | 'no_user' | 'not_configured' | 'offline' | 'auth_expired' | 'error';
    error?: string;
}

const FLUSH_INTERVAL_MS = 300_000;
const RETRY_MIN_MS = 5_000;
const RETRY_MAX_MS = 300_000;
const HISTORY_WINDOW_DAYS = 45;
const SUPABASE_RPC_TIMEOUT_MS = 10_000;
export const VIDEO_LOG_QUEUE_STORAGE_KEY = 'studynest_video_log_queue_v1';

const dirtyMap = new Map<string, VideoWatchEntry>();
const listeners = new Set<(status: SyncStatus) => void>();

let status: SyncStatus = {
    state: 'idle',
    queuedCount: 0,
    lastSyncedAt: null,
    lastError: null,
};
let isInitialized = false;
let isFlushing = false;
let flushIntervalId: number | null = null;
let retryTimerId: number | null = null;
let retryDelayMs = RETRY_MIN_MS;

function hydratePersistedQueue(): void {
    const raw = safeGetStorage(VIDEO_LOG_QUEUE_STORAGE_KEY);
    if (!raw) return;
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return;
        for (const item of parsed) {
            if (typeof item === 'object' && item !== null && isValidVideoWatchEntry(item)) {
                const clamped = clampVideoWatchEntry(item);
                const key = makeVideoLogKey(clamped);
                const existing = dirtyMap.get(key);
                if (!existing || clamped.watched_seconds > existing.watched_seconds) {
                    dirtyMap.set(key, clamped);
                }
            }
        }
        if (dirtyMap.size > 0) {
            status = {
                ...status,
                state: 'queued',
                queuedCount: dirtyMap.size,
            };
        }
    } catch {
        // Ignore corrupt persisted queue
    }
}

function persistDirtyQueue(): void {
    if (dirtyMap.size === 0) {
        safeRemoveStorage(VIDEO_LOG_QUEUE_STORAGE_KEY);
        return;
    }
    safeSetStorage(VIDEO_LOG_QUEUE_STORAGE_KEY, JSON.stringify(Array.from(dirtyMap.values())));
}

hydratePersistedQueue();

function emitStatus(): void {
    const nextStatus: SyncStatus = {
        ...status,
        queuedCount: dirtyMap.size,
    };
    status = nextStatus;
    persistDirtyQueue();
    for (const listener of listeners) {
        listener(nextStatus);
    }
}

function setState(next: SyncState, error?: string): void {
    status = {
        ...status,
        state: next,
        lastError: error ?? (next === 'error' ? status.lastError : null),
    };
    emitStatus();
}

function schedulePeriodicFlush(): void {
    if (flushIntervalId !== null || dirtyMap.size === 0) return;
    flushIntervalId = window.setInterval(() => {
        void flushVideoLogsNow();
    }, FLUSH_INTERVAL_MS);
}

function clearPeriodicFlush(): void {
    if (flushIntervalId === null) return;
    window.clearInterval(flushIntervalId);
    flushIntervalId = null;
}

function clearRetryTimer(): void {
    if (retryTimerId === null) return;
    window.clearTimeout(retryTimerId);
    retryTimerId = null;
}

function scheduleRetry(): void {
    if (retryTimerId !== null || dirtyMap.size === 0) return;
    retryTimerId = window.setTimeout(() => {
        retryTimerId = null;
        void flushVideoLogsNow();
    }, retryDelayMs);
    retryDelayMs = Math.min(retryDelayMs * 2, RETRY_MAX_MS);
}

function removeFlushedEntries(flushed: VideoWatchEntry[]): void {
    for (const sent of flushed) {
        const key = makeVideoLogKey(sent);
        const current = dirtyMap.get(key);
        if (!current) continue;
        if (current.watched_seconds <= sent.watched_seconds) {
            dirtyMap.delete(key);
        }
    }
}

function getHistoryCutoffDate(): string {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (HISTORY_WINDOW_DAYS - 1));
    return toDateString(d);
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
    let timerId: ReturnType<typeof setTimeout> | undefined;
    return Promise.race([
        promise,
        new Promise<never>((_, reject) => {
            timerId = setTimeout(() => reject(new Error(message)), timeoutMs);
        }),
    ]).finally(() => {
        if (timerId !== undefined) clearTimeout(timerId);
    });
}

function isAuthExpiryError(error: unknown): boolean {
    return describeSyncError(error).action === 'sign_in';
}

export function initializeVideoLogSync(): () => void {
    if (isInitialized) {
        return () => undefined;
    }
    isInitialized = true;

    let unsubAuth: (() => void) | null = null;
    const attachAuthResume = () => {
        if (unsubAuth || !hasSupabaseConfig()) return;
        unsubAuth = onAuthStateChange((user) => {
            if (user && dirtyMap.size > 0) {
                clearRetryTimer();
                retryDelayMs = RETRY_MIN_MS;
                void flushVideoLogsNow();
            }
        });
    };

    if (hasSupabaseConfig() && hasStoredSupabaseSession()) {
        attachAuthResume();
    }
    const unsubActivation = subscribeSupabaseActivation(attachAuthResume);

    const onVisibilityChange = () => {
        if (document.visibilityState === 'hidden') {
            void flushVideoLogsNow();
        }
    };
    const onBeforeUnload = () => {
        void flushVideoLogsNow();
    };
    const onOnline = () => {
        if (dirtyMap.size > 0 || status.state === 'error') {
            clearRetryTimer();
            retryDelayMs = RETRY_MIN_MS;
            void flushVideoLogsNow();
        }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('online', onOnline);

    return () => {
        unsubActivation();
        unsubAuth?.();
        document.removeEventListener('visibilitychange', onVisibilityChange);
        window.removeEventListener('beforeunload', onBeforeUnload);
        window.removeEventListener('online', onOnline);
        clearPeriodicFlush();
        clearRetryTimer();
        isInitialized = false;
    };
}

export function queueVideoWatchEntry(entry: VideoWatchEntry): void {
    if (!isValidVideoWatchEntry(entry)) return;

    const normalized = clampVideoWatchEntry(entry);
    const key = makeVideoLogKey(normalized);
    const current = dirtyMap.get(key);
    let changed: boolean;

    if (!current) {
        dirtyMap.set(key, normalized);
        changed = true;
    } else {
        const merged: VideoWatchEntry = {
            ...current,
            video_name: normalized.video_name || current.video_name,
            subject: normalized.subject,
            watched_seconds: Math.max(current.watched_seconds, normalized.watched_seconds),
        };

        changed =
            merged.video_name !== current.video_name ||
            merged.subject !== current.subject ||
            merged.watched_seconds !== current.watched_seconds;

        if (changed) {
            dirtyMap.set(key, merged);
        }
    }

    if (!changed) return;

    setState('queued');
    schedulePeriodicFlush();
}

export async function queueVideoLogsFromStudyHistory(): Promise<number> {
    const [sessions, videos] = await Promise.all([getStudySessions(), getVideos()]);
    const cutoff = getHistoryCutoffDate();

    const videoMap = new Map(videos.map((video) => [video.id, video] as const));
    const aggregate = new Map<string, VideoWatchEntry>();

    for (const session of sessions) {
        const video = videoMap.get(session.videoId);
        if (!video || !video.tag) continue;
        if (video.tag !== 'physics' && video.tag !== 'chemistry' && video.tag !== 'maths') continue;

        for (const slice of splitSessionByLocalDay(session)) {
            const watchedDate = slice.date;
            if (watchedDate < cutoff) continue;

            const key = `${session.videoId}::${watchedDate}`;
            const current = aggregate.get(key);
            if (!current) {
                aggregate.set(key, {
                    video_id: session.videoId,
                    video_name: video.title,
                    subject: video.tag,
                    watched_seconds: Math.max(0, Math.floor(slice.seconds)),
                    watched_date: watchedDate,
                });
                continue;
            }

            current.watched_seconds = Math.max(
                0,
                Math.floor(current.watched_seconds + slice.seconds),
            );
            current.video_name = video.title || current.video_name;
        }
    }

    for (const entry of aggregate.values()) {
        queueVideoWatchEntry(entry);
    }

    return aggregate.size;
}

export function getVideoLogSyncStatus(): SyncStatus {
    return {
        ...status,
        queuedCount: dirtyMap.size,
    };
}

export function subscribeVideoLogSyncStatus(listener: (status: SyncStatus) => void): () => void {
    listeners.add(listener);
    listener(getVideoLogSyncStatus());
    return () => {
        listeners.delete(listener);
    };
}

export interface FlushDeps {
    getClient?: () => Promise<SupabaseClient | null>;
    getUser?: () => Promise<{ id: string } | null>;
    timeoutMs?: number;
}

export async function flushVideoLogsNow(deps: FlushDeps = {}): Promise<FlushResult> {
    if (isFlushing) {
        return { ok: false, reason: 'error' };
    }

    if (dirtyMap.size === 0) {
        setState('idle');
        clearPeriodicFlush();
        clearRetryTimer();
        return { ok: true, reason: 'noop' };
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (dirtyMap.size > 0 && status.state !== 'queued') {
            setState('queued');
            schedulePeriodicFlush();
        }
        return { ok: false, reason: 'offline' };
    }

    const {
        getClient = getSupabaseClient,
        getUser = getCurrentSessionUser,
        timeoutMs = SUPABASE_RPC_TIMEOUT_MS,
    } = deps;

    isFlushing = true;
    setState('syncing');

    const pendingEntries = Array.from(dirtyMap.values());

    try {
        const client = await withTimeout(getClient(), timeoutMs, 'Cloud client initialization timed out');
        if (!client) {
            setState('queued');
            return { ok: false, reason: 'not_configured' };
        }

        const user = await withTimeout(getUser(), timeoutMs, 'Authentication check timed out');
        if (!user) {
            setState('queued');
            schedulePeriodicFlush();
            return { ok: false, reason: 'no_user' };
        }

        const lockOutcome = await withTabLock<FlushResult>('video-log-sync', async () => {
            const rpcRes = (await withTimeout(
                Promise.resolve(
                    client.rpc('merge_video_logs', {
                        new_logs: pendingEntries,
                    }),
                ),
                timeoutMs,
                'Cloud sync request timed out',
            )) as { error?: unknown };

            if (rpcRes?.error) throw rpcRes.error;

            removeFlushedEntries(pendingEntries);

            status = {
                ...status,
                state: dirtyMap.size > 0 ? 'queued' : 'idle',
                lastSyncedAt: new Date().toISOString(),
                lastError: null,
            };
            emitStatus();

            clearRetryTimer();
            retryDelayMs = RETRY_MIN_MS;

            if (dirtyMap.size === 0) {
                clearPeriodicFlush();
            } else {
                schedulePeriodicFlush();
            }

            return { ok: true, reason: 'synced' };
        });

        if (!lockOutcome.acquired) {
            setState(dirtyMap.size > 0 ? 'queued' : 'idle');
            return { ok: false, reason: 'error' };
        }
        return lockOutcome.result ?? { ok: true, reason: 'synced' };
    } catch (error) {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            setState('queued');
            schedulePeriodicFlush();
            return { ok: false, reason: 'offline' };
        }

        if (isAuthExpiryError(error)) {
            setState('error', 'Please sign in again');
            clearRetryTimer();
            return { ok: false, reason: 'auth_expired', error: 'Please sign in again' };
        }

        const message = error instanceof Error ? error.message : 'Unknown sync error';
        setState('error', message);
        schedulePeriodicFlush();
        scheduleRetry();
        return { ok: false, reason: 'error', error: message };
    } finally {
        isFlushing = false;
    }
}

export function __resetVideoLogSyncForTests(): void {
    dirtyMap.clear();
    clearPeriodicFlush();
    clearRetryTimer();
    isFlushing = false;
    isInitialized = false;
    retryDelayMs = RETRY_MIN_MS;
    status = {
        state: 'idle',
        queuedCount: 0,
        lastSyncedAt: null,
        lastError: null,
    };
    safeRemoveStorage(VIDEO_LOG_QUEUE_STORAGE_KEY);
}
