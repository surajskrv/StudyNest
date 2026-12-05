import { describe, expect, it } from 'vitest';
import type { VideoChapter } from '../../db/db';
import {
    applySetLoopA,
    applySetLoopB,
    findCurrentChapterIndex,
    getNextChapterTarget,
    getPreviousChapterTarget,
    normalizeLoopRange,
    nudgePlaybackRate,
} from './playbackControlsLogic';

describe('A-B loop normalization and validation', () => {
    it('validates >= 1s difference and swaps when B < A', () => {
        expect(normalizeLoopRange(80, 125)).toEqual({ loopA: 80, loopB: 125 });
        expect(normalizeLoopRange(125, 80)).toEqual({ loopA: 80, loopB: 125 });
        expect(normalizeLoopRange(10, 10.4)).toBeNull();
        expect(normalizeLoopRange(-5, 5)).toEqual({ loopA: 0, loopB: 5 });
    });

    it('swaps A and B when setting B before A, and rejects < 1s span', () => {
        expect(applySetLoopB(100, 40)).toEqual({ loopA: 40, loopB: 100, swapped: true });
        expect(applySetLoopB(40, 40)).toBeNull();
        expect(applySetLoopB(null, 25)).toEqual({ loopA: 0, loopB: 25, swapped: false });
        expect(applySetLoopA(40, 90)).toEqual({ loopA: 40, loopB: 90, swapped: true });
        expect(applySetLoopA(40, 40)).toEqual({ loopA: 40, loopB: null, swapped: false });
    });
});

describe('chapter navigation', () => {
    const chapters: VideoChapter[] = [
        { title: 'Intro', timeSeconds: 0 },
        { title: 'TCP Handshake', timeSeconds: 60 },
        { title: 'TLS Setup', timeSeconds: 180 },
    ];

    it('finds current chapter for time', () => {
        expect(findCurrentChapterIndex([], 10)).toBe(-1);
        expect(findCurrentChapterIndex(chapters, 0)).toBe(0);
        expect(findCurrentChapterIndex(chapters, 58)).toBe(0);
        expect(findCurrentChapterIndex(chapters, 59.5)).toBe(1); // +1s snap
        expect(findCurrentChapterIndex(chapters, 120)).toBe(1);
        expect(findCurrentChapterIndex(chapters, 300)).toBe(2);
    });

    it('restarts current chapter when > 3s in, otherwise goes to previous', () => {
        expect(getPreviousChapterTarget([], 10)).toBeNull();
        expect(getPreviousChapterTarget(chapters, 10)).toBe(0);
        expect(getPreviousChapterTarget(chapters, 62)).toBe(0); // <= 3s into ch 1 -> ch 0
        expect(getPreviousChapterTarget(chapters, 65)).toBe(60); // > 3s into ch 1 -> restart ch 1
        expect(getPreviousChapterTarget(chapters, 182)).toBe(60); // <= 3s into ch 2 -> ch 1
        expect(getPreviousChapterTarget(chapters, 190)).toBe(180); // > 3s into ch 2 -> restart ch 2
    });

    it('finds next chapter target or null at end', () => {
        expect(getNextChapterTarget(chapters, 20)).toBe(60);
        expect(getNextChapterTarget(chapters, 120)).toBe(180);
        expect(getNextChapterTarget(chapters, 200)).toBeNull();
    });

    it('nudges playback speed one step within PLAYBACK_RATES', () => {
        expect(nudgePlaybackRate(1, 1)).toBe(1.25);
        expect(nudgePlaybackRate(1, -1)).toBe(0.75);
        expect(nudgePlaybackRate(2, 1)).toBe(2);
        expect(nudgePlaybackRate(0.5, -1)).toBe(0.5);
    });
});
