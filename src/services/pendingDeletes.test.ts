import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    flushPendingDeletes,
    getPendingDeleteIds,
    isPendingDelete,
    schedulePendingDelete,
    undoPendingDelete,
} from './pendingDeletes';

describe('pendingDeletes', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(async () => {
        await flushPendingDeletes();
        vi.useRealTimers();
    });

    it('restores item on undo before timer expires without committing', () => {
        const commit = vi.fn();
        const onUndo = vi.fn();

        const key = schedulePendingDelete({
            kind: 'video',
            id: 'vid-1',
            delayMs: 6000,
            commit,
            onUndo,
        });

        expect(isPendingDelete('video', 'vid-1')).toBe(true);
        expect(getPendingDeleteIds('video').has('vid-1')).toBe(true);

        const undone = undoPendingDelete(key);
        expect(undone).toBe(true);
        expect(onUndo).toHaveBeenCalledTimes(1);
        expect(isPendingDelete('video', 'vid-1')).toBe(false);

        vi.advanceTimersByTime(10000);
        expect(commit).not.toHaveBeenCalled();
    });

    it('commits automatically when delay expires', async () => {
        const commit = vi.fn().mockResolvedValue(undefined);
        schedulePendingDelete({
            kind: 'video',
            id: 'vid-2',
            delayMs: 6000,
            commit,
        });

        vi.advanceTimersByTime(5999);
        expect(commit).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        await Promise.resolve();
        expect(commit).toHaveBeenCalledTimes(1);
        expect(isPendingDelete('video', 'vid-2')).toBe(false);
    });

    it('flushes all pending deletes immediately when requested', async () => {
        const commit = vi.fn().mockResolvedValue(undefined);
        schedulePendingDelete({
            kind: 'note',
            id: 'note-1',
            delayMs: 6000,
            commit,
        });

        await flushPendingDeletes();
        expect(commit).toHaveBeenCalledTimes(1);
        expect(isPendingDelete('note', 'note-1')).toBe(false);

        vi.advanceTimersByTime(10000);
        expect(commit).toHaveBeenCalledTimes(1);
    });

    it('handles double delete safely without scheduling twice and flushes prior deletes on new delete', () => {
        const commitA = vi.fn();
        const commitB = vi.fn();

        schedulePendingDelete({
            kind: 'video',
            id: 'vid-a',
            delayMs: 6000,
            commit: commitA,
        });
        // Double delete same item: no-op
        schedulePendingDelete({
            kind: 'video',
            id: 'vid-a',
            delayMs: 6000,
            commit: commitA,
        });
        expect(commitA).not.toHaveBeenCalled();

        // Deleting a second item flushes the first one immediately
        schedulePendingDelete({
            kind: 'video',
            id: 'vid-b',
            delayMs: 6000,
            commit: commitB,
        });

        expect(commitA).toHaveBeenCalledTimes(1);
        expect(commitB).not.toHaveBeenCalled();
        expect(isPendingDelete('video', 'vid-a')).toBe(false);
        expect(isPendingDelete('video', 'vid-b')).toBe(true);
    });
});
