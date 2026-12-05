import type { VideoChapter } from '../../db/db';
import { PLAYBACK_RATES } from './playerConstants';

export interface LoopRange {
    loopA: number;
    loopB: number;
}

/**
 * Normalize and validate an A-B loop range.
 * Swaps A and B if B < A, and requires at least 1 second between them.
 */
export function normalizeLoopRange(rawA: number, rawB: number): LoopRange | null {
    if (!Number.isFinite(rawA) || !Number.isFinite(rawB)) return null;
    const a = Math.max(0, Math.floor(rawA));
    const b = Math.max(0, Math.floor(rawB));
    const start = Math.min(a, b);
    const end = Math.max(a, b);
    if (end - start < 1) return null;
    return { loopA: start, loopB: end };
}

/**
 * Compute next loop state when setting A at `timeSeconds`.
 * If B is already set and >= 1s away from A, keeps both (swapping if needed).
 * Otherwise sets A and clears B.
 */
export function applySetLoopA(
    currentB: number | null,
    timeSeconds: number,
): { loopA: number; loopB: number | null; swapped: boolean } {
    const t = Math.max(0, Math.floor(timeSeconds));
    if (currentB !== null) {
        const normalized = normalizeLoopRange(t, currentB);
        if (normalized) {
            return {
                loopA: normalized.loopA,
                loopB: normalized.loopB,
                swapped: t > currentB,
            };
        }
    }
    return { loopA: t, loopB: null, swapped: false };
}

/**
 * Compute next loop state when setting B at `timeSeconds`.
 * If A is null, defaults A to 0. If B < A, swaps them.
 * Returns null if A and B would be less than 1 second apart.
 */
export function applySetLoopB(
    currentA: number | null,
    timeSeconds: number,
): { loopA: number; loopB: number; swapped: boolean } | null {
    const t = Math.max(0, Math.floor(timeSeconds));
    const baseA = currentA ?? 0;
    const normalized = normalizeLoopRange(baseA, t);
    if (!normalized) return null;
    return {
        loopA: normalized.loopA,
        loopB: normalized.loopB,
        swapped: t < baseA,
    };
}

/**
 * Find the index of the active chapter for `currentTimeSeconds`.
 * Returns -1 if there are no chapters or time is before the first chapter.
 */
export function findCurrentChapterIndex(
    chapters: VideoChapter[],
    currentTimeSeconds: number,
): number {
    if (chapters.length === 0) return -1;
    let activeIdx = -1;
    for (let i = 0; i < chapters.length; i++) {
        const ch = chapters[i];
        if (ch && ch.timeSeconds <= currentTimeSeconds + 1) {
            activeIdx = i;
        } else {
            break;
        }
    }
    return activeIdx;
}

/**
 * Standard music-player "previous chapter" rule:
 * - If more than 3 seconds into the current chapter, restart current chapter.
 * - Otherwise jump to the previous chapter (clamped to the first chapter).
 */
export function getPreviousChapterTarget(
    chapters: VideoChapter[],
    currentTimeSeconds: number,
): number | null {
    if (chapters.length === 0) return null;
    const idx = findCurrentChapterIndex(chapters, currentTimeSeconds);
    if (idx <= 0) {
        return chapters[0]?.timeSeconds ?? null;
    }
    const currentChapter = chapters[idx];
    if (!currentChapter) return null;
    if (currentTimeSeconds - currentChapter.timeSeconds > 3) {
        return currentChapter.timeSeconds;
    }
    return chapters[idx - 1]?.timeSeconds ?? currentChapter.timeSeconds;
}

/**
 * Return the start time of the next chapter after `currentTimeSeconds`,
 * or null if already on the last chapter or no chapters exist.
 */
export function getNextChapterTarget(
    chapters: VideoChapter[],
    currentTimeSeconds: number,
): number | null {
    if (chapters.length === 0) return null;
    const idx = findCurrentChapterIndex(chapters, currentTimeSeconds);
    const nextIdx = idx + 1;
    if (nextIdx >= chapters.length) return null;
    return chapters[nextIdx]?.timeSeconds ?? null;
}

/**
 * Step playback rate one notch up or down within PLAYBACK_RATES.
 */
export function nudgePlaybackRate(currentRate: number, direction: -1 | 1): number {
    const idx = PLAYBACK_RATES.indexOf(currentRate);
    if (idx === -1) {
        // Pick nearest rate in the requested direction
        if (direction > 0) {
            return PLAYBACK_RATES.find((r) => r > currentRate) ?? PLAYBACK_RATES[PLAYBACK_RATES.length - 1] ?? 1;
        }
        const lower = [...PLAYBACK_RATES].reverse().find((r) => r < currentRate);
        return lower ?? PLAYBACK_RATES[0] ?? 1;
    }
    const nextIdx = Math.max(0, Math.min(PLAYBACK_RATES.length - 1, idx + direction));
    return PLAYBACK_RATES[nextIdx] ?? 1;
}
