import { useSyncExternalStore } from 'react';
import { registerSW } from 'virtual:pwa-register';
import { canAutoApplyAppUpdate, flushUnsavedNoteDrafts } from './appActivity';

export const SW_UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000; // 60 minutes

export interface SwUpdateState {
    needRefresh: boolean;
    dismissed: boolean;
    applying: boolean;
}

let state: SwUpdateState = {
    needRefresh: false,
    dismissed: false,
    applying: false,
};

let updateSwFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let initialized = false;
let cleanupFn: (() => void) | null = null;

const listeners = new Set<() => void>();

function notify(): void {
    for (const listener of listeners) {
        listener();
    }
}

function setState(patch: Partial<SwUpdateState>): void {
    state = { ...state, ...patch };
    notify();
}

export function getSwUpdateState(): SwUpdateState {
    return state;
}

export function subscribeSwUpdate(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function useSwUpdate(): SwUpdateState {
    return useSyncExternalStore(subscribeSwUpdate, getSwUpdateState, getSwUpdateState);
}

export function markSwUpdateAvailable(triggerUpdate?: (reloadPage?: boolean) => Promise<void>): void {
    if (triggerUpdate) {
        updateSwFn = triggerUpdate;
    }
    setState({ needRefresh: true, dismissed: false });
}

export function dismissSwUpdateBanner(): void {
    setState({ dismissed: true });
}

export async function safeCheckForSwUpdate(
    registration: Pick<ServiceWorkerRegistration, 'update'> | undefined,
): Promise<boolean> {
    if (!registration) return false;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
    try {
        await registration.update();
        return true;
    } catch {
        return false;
    }
}

export async function applySwUpdate(): Promise<void> {
    if (!updateSwFn || state.applying) return;
    flushUnsavedNoteDrafts();
    setState({ applying: true });
    try {
        await updateSwFn(true);
    } catch {
        setState({ applying: false });
    }
}

export function maybeApplySwUpdateOnLibraryNavigation(
    prevPathname: string,
    nextPathname: string,
): boolean {
    if (prevPathname === '/' || nextPathname !== '/') return false;
    if (!state.needRefresh || state.applying) return false;
    if (!canAutoApplyAppUpdate()) return false;
    void applySwUpdate();
    return true;
}

export function initSwRegistration(): () => void {
    if (initialized) {
        return cleanupFn ?? (() => {});
    }
    initialized = true;

    if (!import.meta.env.PROD || typeof window === 'undefined' || !('serviceWorker' in navigator)) {
        cleanupFn = () => {};
        return cleanupFn;
    }

    let registrationRef: ServiceWorkerRegistration | undefined;
    let lastCheckAt = Date.now();

    const triggerUpdateCheck = () => {
        const now = Date.now();
        if (now - lastCheckAt < 10_000) return;
        lastCheckAt = now;
        void safeCheckForSwUpdate(registrationRef);
    };

    const handleVisibilityChange = () => {
        if (document.visibilityState === 'visible') {
            triggerUpdateCheck();
        }
    };

    const updateSW = registerSW({
        immediate: true,
        onNeedRefresh() {
            setState({ needRefresh: true, dismissed: false });
        },
        onRegisteredSW(_swUrl, registration) {
            registrationRef = registration;
        },
        onRegisterError() {
            // Registration failures are non-fatal; app still runs cleanly without SW
        },
    });

    updateSwFn = updateSW;

    const intervalId = window.setInterval(() => {
        lastCheckAt = Date.now();
        void safeCheckForSwUpdate(registrationRef);
    }, SW_UPDATE_CHECK_INTERVAL_MS);

    window.addEventListener('focus', triggerUpdateCheck);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    cleanupFn = () => {
        window.clearInterval(intervalId);
        window.removeEventListener('focus', triggerUpdateCheck);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
    return cleanupFn;
}

export function __resetSwUpdateForTests(): void {
    state = { needRefresh: false, dismissed: false, applying: false };
    updateSwFn = null;
    initialized = false;
    cleanupFn?.();
    cleanupFn = null;
    listeners.clear();
}
