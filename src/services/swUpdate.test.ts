import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    clearNoteDraft,
    getSavedNoteDraft,
    hasUnsavedNoteDraft,
    releaseActiveNoteDraft,
    setPlaybackActive,
    syncNoteDraft,
} from './appActivity';
import {
    __resetSwUpdateForTests,
    applySwUpdate,
    dismissSwUpdateBanner,
    getSwUpdateState,
    markSwUpdateAvailable,
    maybeApplySwUpdateOnLibraryNavigation,
    safeCheckForSwUpdate,
} from './swUpdate';

afterEach(() => {
    __resetSwUpdateForTests();
    setPlaybackActive(false);
    clearNoteDraft('vid-1');
});

describe('swUpdate coordination', () => {
    it('defers automatic updates while video is playing or a note draft exists', () => {
        const trigger = vi.fn().mockResolvedValue(undefined);
        markSwUpdateAvailable(trigger);

        setPlaybackActive(true);
        expect(maybeApplySwUpdateOnLibraryNavigation('/watch/vid-1', '/')).toBe(false);
        expect(trigger).not.toHaveBeenCalled();

        setPlaybackActive(false);
        syncNoteDraft('vid-1', 'unsaved note');
        expect(hasUnsavedNoteDraft()).toBe(true);
        expect(maybeApplySwUpdateOnLibraryNavigation('/watch/vid-1', '/')).toBe(false);
        expect(trigger).not.toHaveBeenCalled();

        releaseActiveNoteDraft('vid-1');
        expect(maybeApplySwUpdateOnLibraryNavigation('/watch/vid-1', '/')).toBe(true);
        expect(trigger).toHaveBeenCalledWith(true);
    });

    it('never auto-applies when already on library or navigating away from library', () => {
        const trigger = vi.fn().mockResolvedValue(undefined);
        markSwUpdateAvailable(trigger);

        expect(maybeApplySwUpdateOnLibraryNavigation('/', '/analytics')).toBe(false);
        expect(maybeApplySwUpdateOnLibraryNavigation('/', '/')).toBe(false);
        expect(trigger).not.toHaveBeenCalled();
    });

    it('supports manual apply and banner dismissal', async () => {
        const trigger = vi.fn().mockResolvedValue(undefined);
        markSwUpdateAvailable(trigger);
        expect(getSwUpdateState().needRefresh).toBe(true);

        dismissSwUpdateBanner();
        expect(getSwUpdateState().dismissed).toBe(true);

        await applySwUpdate();
        expect(trigger).toHaveBeenCalledWith(true);
    });

    it('preserves unsaved note drafts in storage when applying an update', async () => {
        const store = new Map<string, string>();
        Object.defineProperty(globalThis, 'localStorage', {
            value: {
                getItem: (k: string) => store.get(k) ?? null,
                setItem: (k: string, v: string) => store.set(k, v),
                removeItem: (k: string) => store.delete(k),
            },
            configurable: true,
        });

        const trigger = vi.fn().mockResolvedValue(undefined);
        markSwUpdateAvailable(trigger);
        syncNoteDraft('vid-1', 'important lecture note');
        await applySwUpdate();

        expect(getSavedNoteDraft('vid-1')).toBe('important lecture note');
    });

    it('wraps registration.update() failures safely', async () => {
        const failingReg = {
            update: vi.fn().mockRejectedValue(new Error('network down')),
        };
        await expect(safeCheckForSwUpdate(failingReg)).resolves.toBe(false);

        const okReg = {
            update: vi.fn().mockResolvedValue(undefined),
        };
        await expect(safeCheckForSwUpdate(okReg)).resolves.toBe(true);
    });
});
