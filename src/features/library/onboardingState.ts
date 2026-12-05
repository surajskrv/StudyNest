import { useSyncExternalStore } from 'react';
import { safeGetStorage, safeSetStorage } from '../../utils/storage';

export const ONBOARDING_DONE_KEY = 'studynest_onboarding_done';

// OWNER: replace with a public educational YouTube playlist URL to enable the sample action
export const SAMPLE_PLAYLIST_URL = '';

let isOnboardingVisibleOnScreen = false;
const visibilityListeners = new Set<() => void>();

export function isOnboardingDone(): boolean {
    return safeGetStorage(ONBOARDING_DONE_KEY) === '1';
}

export function markOnboardingDone(): void {
    safeSetStorage(ONBOARDING_DONE_KEY, '1');
}

export function setOnboardingVisibleOnScreen(visible: boolean): void {
    if (isOnboardingVisibleOnScreen === visible) return;
    isOnboardingVisibleOnScreen = visible;
    for (const listener of visibilityListeners) {
        listener();
    }
}

function subscribeVisibility(callback: () => void): () => void {
    visibilityListeners.add(callback);
    return () => {
        visibilityListeners.delete(callback);
    };
}

export function useIsOnboardingVisible(): boolean {
    return useSyncExternalStore(
        subscribeVisibility,
        () => isOnboardingVisibleOnScreen,
        () => false,
    );
}
