import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    __resetChunkRecoveryForTests,
    attemptChunkRecovery,
    CHUNK_RELOAD_ATTEMPTED_KEY,
    getChunkFailure,
    isChunkLoadError,
} from './chunkRecovery';
import { clearNoteDraft, syncNoteDraft } from './appActivity';

function createMemoryStorage() {
    const map = new Map<string, string>();
    return {
        getItem: (key: string) => map.get(key) ?? null,
        setItem: (key: string, value: string) => {
            map.set(key, value);
        },
        removeItem: (key: string) => {
            map.delete(key);
        },
    };
}

afterEach(() => {
    __resetChunkRecoveryForTests();
    clearNoteDraft('vid-chunk');
});

describe('chunkRecovery', () => {
    it('detects dynamic import and preload failure errors accurately', () => {
        expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: https://app/assets/x.js'))).toBe(true);
        expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
        const chunkErr = new Error('loading chunk 5 failed');
        chunkErr.name = 'ChunkLoadError';
        expect(isChunkLoadError(chunkErr)).toBe(true);
        expect(isChunkLoadError(new Error('Regular application error'))).toBe(false);
    });

    it('reloads once on first chunk failure and falls back to error screen on repeat', () => {
        const session = createMemoryStorage();
        const reload = vi.fn();
        syncNoteDraft('vid-chunk', 'draft before crash');

        const firstOutcome = attemptChunkRecovery(
            new Error('Failed to fetch dynamically imported module'),
            session,
            reload,
        );
        expect(firstOutcome).toBe('reloading');
        expect(reload).toHaveBeenCalledTimes(1);
        expect(session.getItem(CHUNK_RELOAD_ATTEMPTED_KEY)).toBe('1');
        expect(getChunkFailure()).toBeNull();

        const secondOutcome = attemptChunkRecovery(
            new Error('Failed to fetch dynamically imported module'),
            session,
            reload,
        );
        expect(secondOutcome).toBe('failed');
        expect(reload).toHaveBeenCalledTimes(1);
        expect(getChunkFailure()?.message).toContain('Failed to fetch dynamically imported module');
    });
});
