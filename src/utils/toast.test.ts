import { afterEach, describe, expect, it } from 'vitest';
import { __resetToastDedupeForTests, shouldShowDeduplicatedToast } from './toast';

afterEach(() => {
    __resetToastDedupeForTests();
});

describe('toast deduplication', () => {
    it('suppresses identical messages within 30 seconds and allows them afterwards', () => {
        expect(shouldShowDeduplicatedToast('Sync failed::Network error', 1_000)).toBe(true);
        expect(shouldShowDeduplicatedToast('Sync failed::Network error', 15_000)).toBe(false);
        expect(shouldShowDeduplicatedToast('Sync failed::Network error', 30_999)).toBe(false);
        expect(shouldShowDeduplicatedToast('Different error::Other', 15_000)).toBe(true);
        expect(shouldShowDeduplicatedToast('Sync failed::Network error', 31_000)).toBe(true);
    });
});
