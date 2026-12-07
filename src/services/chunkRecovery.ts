import { useSyncExternalStore } from 'react';
import { flushUnsavedNoteDrafts } from './appActivity';

export const CHUNK_RELOAD_ATTEMPTED_KEY = 'studynest_chunk_reload_attempted';

const CHUNK_ERROR_PATTERNS = [
    /ChunkLoadError/i,
    /Loading chunk [\w-]+ failed/i,
    /Failed to fetch dynamically imported module/i,
    /Importing a module script failed/i,
    /error loading dynamically imported module/i,
    /Unable to preload CSS/i,
];

let chunkFailure: Error | null = null;
let initialized = false;
const listeners = new Set<() => void>();

function notify(): void {
    for (const listener of listeners) {
        listener();
    }
}

export function getChunkFailure(): Error | null {
    return chunkFailure;
}

export function subscribeChunkFailure(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function useChunkFailure(): Error | null {
    return useSyncExternalStore(subscribeChunkFailure, getChunkFailure, getChunkFailure);
}

export function extractChunkErrorMessage(reason: unknown): string {
    if (reason instanceof Error && reason.message) return reason.message;
    if (typeof reason === 'string' && reason) return reason;
    if (
        typeof reason === 'object' &&
        reason !== null &&
        'message' in reason &&
        typeof (reason as { message: unknown }).message === 'string'
    ) {
        return (reason as { message: string }).message;
    }
    return 'Failed to load part of the application.';
}

export function isChunkLoadError(reason: unknown): boolean {
    if (!reason) return false;
    if (reason instanceof Error && reason.name === 'ChunkLoadError') {
        return true;
    }
    const msg = extractChunkErrorMessage(reason);
    return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(msg));
}

function isLocalAppAssetErrorEvent(event: Event): boolean {
    const target = event.target;
    if (typeof HTMLScriptElement !== 'undefined' && target instanceof HTMLScriptElement) {
        return target.src.includes('/assets/');
    }
    if (typeof HTMLLinkElement !== 'undefined' && target instanceof HTMLLinkElement) {
        return target.rel === 'stylesheet' && target.href.includes('/assets/');
    }
    return false;
}

export type ChunkRecoveryOutcome = 'reloading' | 'failed';

function readReloadAttempted(storage: Pick<Storage, 'getItem'> | null): boolean {
    try {
        return storage?.getItem(CHUNK_RELOAD_ATTEMPTED_KEY) === '1';
    } catch {
        return false;
    }
}

export function attemptChunkRecovery(
    reason: unknown,
    storage: Pick<Storage, 'getItem' | 'setItem'> | null =
        typeof window !== 'undefined' ? window.sessionStorage : null,
    reload: () => void = () => {
        if (typeof window !== 'undefined') {
            window.location.reload();
        }
    },
): ChunkRecoveryOutcome {
    if (!readReloadAttempted(storage)) {
        flushUnsavedNoteDrafts();
        try {
            storage?.setItem(CHUNK_RELOAD_ATTEMPTED_KEY, '1');
        } catch {
            // If sessionStorage is unavailable, avoid triggering an infinite reload loop
            chunkFailure =
                reason instanceof Error ? reason : new Error(extractChunkErrorMessage(reason));
            notify();
            return 'failed';
        }
        reload();
        return 'reloading';
    }

    chunkFailure = reason instanceof Error ? reason : new Error(extractChunkErrorMessage(reason));
    notify();
    return 'failed';
}

export function clearChunkFailureAndRetry(reloadNow = false): void {
    chunkFailure = null;
    try {
        window.sessionStorage.removeItem(CHUNK_RELOAD_ATTEMPTED_KEY);
    } catch {
        // Ignore
    }
    notify();
    if (reloadNow && typeof window !== 'undefined') {
        window.location.reload();
    }
}

export function initChunkLoadRecovery(): () => void {
    if (initialized || typeof window === 'undefined') {
        return () => {};
    }
    initialized = true;

    const handlePreloadError = (event: Event) => {
        event.preventDefault();
        const detail = (event as CustomEvent<unknown>).detail ?? new Error('Failed to preload application bundle.');
        attemptChunkRecovery(detail);
    };

    const handleError = (event: Event) => {
        if (event instanceof ErrorEvent) {
            const candidate = event.error ?? event.message;
            if (isChunkLoadError(candidate)) {
                event.preventDefault();
                attemptChunkRecovery(candidate);
            }
            return;
        }
        if (isLocalAppAssetErrorEvent(event)) {
            attemptChunkRecovery(new Error('Failed to load updated application assets.'));
        }
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
        if (isChunkLoadError(event.reason)) {
            event.preventDefault();
            attemptChunkRecovery(event.reason);
        }
    };

    window.addEventListener('vite:preloadError', handlePreloadError);
    window.addEventListener('error', handleError, true);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
        window.removeEventListener('vite:preloadError', handlePreloadError);
        window.removeEventListener('error', handleError, true);
        window.removeEventListener('unhandledrejection', handleRejection);
        initialized = false;
    };
}

export function __resetChunkRecoveryForTests(): void {
    chunkFailure = null;
    initialized = false;
    listeners.clear();
}
