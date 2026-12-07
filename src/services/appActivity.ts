import { safeGetStorage, safeRemoveStorage, safeSetStorage } from '../utils/storage';

const DRAFT_KEY_PREFIX = 'studynest_note_draft_';

let playbackActive = false;
const activeDrafts = new Map<string, string>();

export function setPlaybackActive(active: boolean): void {
    playbackActive = active;
}

export function isPlaybackActive(): boolean {
    return playbackActive;
}

export function syncNoteDraft(videoId: string, draft: string): void {
    if (!videoId) return;
    if (draft.trim().length > 0) {
        activeDrafts.set(videoId, draft);
        safeSetStorage(`${DRAFT_KEY_PREFIX}${videoId}`, draft);
    } else {
        activeDrafts.delete(videoId);
        safeRemoveStorage(`${DRAFT_KEY_PREFIX}${videoId}`);
    }
}

export function releaseActiveNoteDraft(videoId: string): void {
    if (!videoId) return;
    activeDrafts.delete(videoId);
}

export function clearNoteDraft(videoId: string): void {
    if (!videoId) return;
    activeDrafts.delete(videoId);
    safeRemoveStorage(`${DRAFT_KEY_PREFIX}${videoId}`);
}

export function getSavedNoteDraft(videoId: string): string {
    if (!videoId) return '';
    return safeGetStorage(`${DRAFT_KEY_PREFIX}${videoId}`) ?? '';
}

export function hasUnsavedNoteDraft(): boolean {
    for (const draft of activeDrafts.values()) {
        if (draft.trim().length > 0) return true;
    }
    return false;
}

export function flushUnsavedNoteDrafts(): number {
    let saved = 0;
    for (const [videoId, draft] of activeDrafts.entries()) {
        if (draft.trim().length > 0) {
            safeSetStorage(`${DRAFT_KEY_PREFIX}${videoId}`, draft);
            saved++;
        }
    }
    return saved;
}

export function canAutoApplyAppUpdate(): boolean {
    return !isPlaybackActive() && !hasUnsavedNoteDraft();
}
