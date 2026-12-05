import type { User } from '@supabase/supabase-js';

export type SyncErrorAction = 'retry' | 'sign_in' | 'wait' | 'check_connection';

export interface SyncStatusSnapshot {
    state: string;
    queuedCount: number;
    lastSyncedAt: string | null;
    lastError: string | null;
}

export type SyncTone = 'neutral' | 'amber' | 'red' | 'green';

export interface ResolvedSyncView {
    tone: SyncTone;
    label: string;
    shortLabel: string;
    dotColor: string | null;
    isSpinning: boolean;
    isOffline: boolean;
    errorDetail: SyncErrorDescription | null;
}

export interface SyncErrorDescription {
    title: string;
    message: string;
    action: SyncErrorAction;
}

function extractErrorMessage(error: unknown): string {
    if (typeof error === 'string') return error;
    if (error instanceof Error) return error.message;
    if (error && typeof error === 'object') {
        const record = error as Record<string, unknown>;
        const parts = [record.message, record.details, record.hint, record.code]
            .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
        if (parts.length > 0) return parts.join(' ');
    }
    return '';
}

/**
 * Maps raw sync / auth / network errors into calm, plain-language guidance.
 * Never exposes Supabase, RLS, environment variable names, or stack traces.
 */
export function describeSyncError(error: unknown): SyncErrorDescription {
    const raw = extractErrorMessage(error).toLowerCase();

    if (
        raw.includes('jwt') ||
        raw.includes('refresh_token') ||
        raw.includes('session') ||
        raw.includes('unauthorized') ||
        raw.includes('not authenticated') ||
        raw.includes('invalid claim') ||
        raw.includes('401') ||
        raw.includes('403') ||
        raw.includes('pgrst301')
    ) {
        return {
            title: 'Please sign in again',
            message: 'Your sign-in session has expired. Sign in again to back up your study progress.',
            action: 'sign_in',
        };
    }

    if (
        raw.includes('failed to fetch') ||
        raw.includes('networkerror') ||
        raw.includes('load failed') ||
        raw.includes('network') ||
        raw.includes('offline') ||
        raw.includes('err_internet_disconnected') ||
        raw.includes('econnrefused') ||
        raw.includes('enotfound') ||
        raw.includes('fetch')
    ) {
        return {
            title: 'Connection issue',
            message: 'Could not reach the backup service. Check your internet connection and try again.',
            action: 'check_connection',
        };
    }

    if (
        raw.includes('429') ||
        raw.includes('rate limit') ||
        raw.includes('too many requests') ||
        raw.includes('quota')
    ) {
        return {
            title: 'Too many requests',
            message: 'Cloud backup is busy right now. Your progress is safe locally and will retry shortly.',
            action: 'wait',
        };
    }

    if (
        raw.includes('500') ||
        raw.includes('502') ||
        raw.includes('503') ||
        raw.includes('504') ||
        raw.includes('internal server error') ||
        raw.includes('bad gateway') ||
        raw.includes('service unavailable') ||
        raw.includes('timed out') ||
        raw.includes('timeout')
    ) {
        return {
            title: 'Backup service unavailable',
            message: 'The backup service is having temporary trouble. Your progress is safe on this device.',
            action: 'retry',
        };
    }

    return {
        title: "Couldn't sync progress",
        message: 'Something went wrong while backing up your study history. Please try again in a moment.',
        action: 'retry',
    };
}

/**
 * Formats an ISO timestamp as a short human-readable relative label (e.g. "2 min ago").
 */
export function formatSyncRelativeTime(iso: string | null, nowMs: number = Date.now()): string {
    if (!iso) return 'Synced';
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return 'Synced';
    const diffSeconds = Math.max(0, Math.floor((nowMs - ts) / 1000));
    if (diffSeconds < 60) return 'Synced just now';
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) return `Synced ${diffMinutes} min ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `Synced ${diffHours} hr ago`;
    const diffDays = Math.floor(diffHours / 24);
    return `Synced ${diffDays}d ago`;
}

export function resolveSyncView(
    {
        isConfigured,
        isOnline,
        user,
        isSyncing,
        syncStatus,
    }: {
        isConfigured: boolean;
        isOnline: boolean;
        user: User | null;
        isSyncing: boolean;
        syncStatus: SyncStatusSnapshot;
    },
    nowMs: number,
): ResolvedSyncView {
    if (!isConfigured) {
        return {
            tone: 'neutral',
            label: "Cloud backup isn't available in this version",
            shortLabel: '',
            dotColor: null,
            isSpinning: false,
            isOffline: false,
            errorDetail: null,
        };
    }

    if (!isOnline) {
        const waitingText =
            syncStatus.queuedCount > 0
                ? `Offline, ${syncStatus.queuedCount} ${syncStatus.queuedCount === 1 ? 'change' : 'changes'} waiting`
                : 'Offline';
        return {
            tone: 'amber',
            label: waitingText,
            shortLabel: waitingText,
            dotColor: '#f59e0b',
            isSpinning: false,
            isOffline: true,
            errorDetail: null,
        };
    }

    if (!user) {
        return {
            tone: 'neutral',
            label: 'Back up your progress, sign in',
            shortLabel: 'Back up your progress, sign in',
            dotColor: null,
            isSpinning: false,
            isOffline: false,
            errorDetail: null,
        };
    }

    if (isSyncing || syncStatus.state === 'syncing') {
        return {
            tone: 'amber',
            label: 'Syncing…',
            shortLabel: 'Syncing…',
            dotColor: '#f59e0b',
            isSpinning: true,
            isOffline: false,
            errorDetail: null,
        };
    }

    if (syncStatus.state === 'error') {
        return {
            tone: 'red',
            label: "Couldn't sync. Retry",
            shortLabel: "Couldn't sync. Retry",
            dotColor: '#ef4444',
            isSpinning: false,
            isOffline: false,
            errorDetail: describeSyncError(syncStatus.lastError),
        };
    }

    if (syncStatus.state === 'queued' || syncStatus.queuedCount > 0) {
        const count = Math.max(1, syncStatus.queuedCount);
        const text = `${count} ${count === 1 ? 'change' : 'changes'} waiting`;
        return {
            tone: 'amber',
            label: text,
            shortLabel: text,
            dotColor: '#f59e0b',
            isSpinning: false,
            isOffline: false,
            errorDetail: null,
        };
    }

    const relative = formatSyncRelativeTime(syncStatus.lastSyncedAt, nowMs);
    return {
        tone: 'green',
        label: relative,
        shortLabel: relative,
        dotColor: null,
        isSpinning: false,
        isOffline: false,
        errorDetail: null,
    };
}
