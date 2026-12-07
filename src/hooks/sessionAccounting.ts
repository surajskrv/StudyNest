import { saveStudySession, type StudySession } from '../db/db';
import { reportError } from '../services/errorLog';
import { safeGetStorage, safeRemoveStorage, safeSetStorage } from '../utils/storage';

export const MAX_TICK_DELTA_SECONDS = 5;
export const MAX_SESSION_DURATION_SECONDS = 12 * 60 * 60; // 12 hours
export const STALE_SESSION_IDLE_MS = 10 * 60 * 1000; // 10 minutes
export const ACTIVE_SESSION_CHECKPOINT_KEY = 'studynest_active_session_checkpoint_v1';

export interface ActiveSessionCheckpoint {
    sessionId: string;
    videoId: string;
    startTime: string;
    lastSavedAtMs: number;
    focusedDurationSeconds: number;
    playbackRate: number;
}

/**
 * Computes elapsed study seconds between ticks using wall-clock / monotonic timestamps,
 * rejecting negative deltas and capping any single gap (e.g., sleep or tab throttle) to `maxDeltaSeconds`.
 */
export function computeElapsedDeltaSeconds(
    previousMs: number,
    nowMs: number,
    maxDeltaSeconds: number = MAX_TICK_DELTA_SECONDS,
): number {
    if (!Number.isFinite(previousMs) || !Number.isFinite(nowMs)) return 0;
    const rawDelta = (nowMs - previousMs) / 1000;
    if (rawDelta <= 0) return 0;
    return Math.min(maxDeltaSeconds, rawDelta);
}

/**
 * Validates and clamps a study session before persistence:
 * rejects negative durations, fixes endTime before startTime, and caps > 12h sessions.
 */
export function enforceSessionSanity(
    input: StudySession,
): { session: StudySession; clamped: boolean } | null {
    if (!input.id || !input.videoId) return null;

    const startMs = Date.parse(input.startTime);
    if (Number.isNaN(startMs)) return null;

    const rawFocused = Number.isFinite(input.focusedDurationSeconds)
        ? input.focusedDurationSeconds
        : 0;
    if (rawFocused < 0) return null;

    let clamped = false;
    let focusedDurationSeconds = Math.round(rawFocused);
    if (focusedDurationSeconds > MAX_SESSION_DURATION_SECONDS) {
        focusedDurationSeconds = MAX_SESSION_DURATION_SECONDS;
        clamped = true;
    }

    const rawEndMs = Date.parse(input.endTime);
    const safeEndMs =
        Number.isNaN(rawEndMs) || rawEndMs < startMs
            ? startMs + focusedDurationSeconds * 1000
            : rawEndMs;

    const playbackRate =
        Number.isFinite(input.playbackRate) && input.playbackRate >= 0.25 && input.playbackRate <= 4
            ? input.playbackRate
            : 1;

    if (clamped) {
        reportError(
            new Error(
                `Clamped oversized study session (${Math.round(rawFocused)}s -> ${MAX_SESSION_DURATION_SECONDS}s)`,
            ),
            { source: 'session-sanity' },
        );
    }

    return {
        session: {
            id: input.id,
            videoId: input.videoId,
            startTime: new Date(startMs).toISOString(),
            endTime: new Date(safeEndMs).toISOString(),
            focusedDurationSeconds,
            playbackRate,
        },
        clamped,
    };
}

export function writeSessionCheckpoint(checkpoint: ActiveSessionCheckpoint): void {
    safeSetStorage(ACTIVE_SESSION_CHECKPOINT_KEY, JSON.stringify(checkpoint));
}

export function clearSessionCheckpoint(sessionId?: string): void {
    if (!sessionId) {
        safeRemoveStorage(ACTIVE_SESSION_CHECKPOINT_KEY);
        return;
    }
    const existing = readSessionCheckpoint();
    if (!existing || existing.sessionId === sessionId) {
        safeRemoveStorage(ACTIVE_SESSION_CHECKPOINT_KEY);
    }
}

export function readSessionCheckpoint(): ActiveSessionCheckpoint | null {
    const raw = safeGetStorage(ACTIVE_SESSION_CHECKPOINT_KEY);
    if (!raw) return null;
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (typeof parsed !== 'object' || parsed === null) return null;
        const c = parsed as Partial<ActiveSessionCheckpoint>;
        if (
            typeof c.sessionId !== 'string' ||
            typeof c.videoId !== 'string' ||
            typeof c.startTime !== 'string' ||
            typeof c.lastSavedAtMs !== 'number' ||
            typeof c.focusedDurationSeconds !== 'number'
        ) {
            return null;
        }
        return {
            sessionId: c.sessionId,
            videoId: c.videoId,
            startTime: c.startTime,
            lastSavedAtMs: c.lastSavedAtMs,
            focusedDurationSeconds: c.focusedDurationSeconds,
            playbackRate: typeof c.playbackRate === 'number' ? c.playbackRate : 1,
        };
    } catch {
        return null;
    }
}

export function isStaleCheckpoint(
    checkpoint: ActiveSessionCheckpoint,
    nowMs: number = Date.now(),
    maxIdleMs: number = STALE_SESSION_IDLE_MS,
): boolean {
    return nowMs - checkpoint.lastSavedAtMs > maxIdleMs || checkpoint.focusedDurationSeconds >= 1;
}

/**
 * Closes any leftover active session checkpoint from an earlier crashed/killed tab on startup
 * by finalizing it with its last saved duration and removing the checkpoint marker.
 */
export async function recoverStaleOpenSession(
    nowMs: number = Date.now(),
    persistFn: (session: StudySession) => Promise<void> = (s) => saveStudySession(s, []),
): Promise<boolean> {
    const checkpoint = readSessionCheckpoint();
    if (!checkpoint) return false;

    clearSessionCheckpoint();

    if (checkpoint.focusedDurationSeconds < 1) {
        return false;
    }

    const endMs =
        nowMs - checkpoint.lastSavedAtMs > STALE_SESSION_IDLE_MS
            ? checkpoint.lastSavedAtMs
            : checkpoint.lastSavedAtMs;

    const checked = enforceSessionSanity({
        id: checkpoint.sessionId,
        videoId: checkpoint.videoId,
        startTime: checkpoint.startTime,
        endTime: new Date(endMs).toISOString(),
        focusedDurationSeconds: checkpoint.focusedDurationSeconds,
        playbackRate: checkpoint.playbackRate,
    });

    if (!checked) return false;
    await persistFn(checked.session);
    return true;
}
