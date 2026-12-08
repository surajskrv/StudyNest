import { beforeEach, describe, expect, it } from 'vitest';
import {
    createCustomSubjectTag,
    CUSTOM_TAGS_STORAGE_KEY,
    deleteCustomSubjectTag,
    getAllSubjectTags,
    getSubjectTagMeta,
    normalizeCustomTagLabel,
    sanitizeStoredVideoTag,
    toCustomTagValue,
} from './subjectTags';

describe('subjectTags registry and helpers', () => {
    beforeEach(() => {
        if (typeof localStorage !== 'undefined') {
            localStorage.removeItem(CUSTOM_TAGS_STORAGE_KEY);
        }
    });

    it('normalizes and slugifies custom tag labels safely', () => {
        expect(normalizeCustomTagLabel('   Operating   Systems  ')).toBe('Operating Systems');
        expect(toCustomTagValue('Operating Systems')).toBe('operating-systems');
        expect(sanitizeStoredVideoTag('  algorithms  ')).toBe('algorithms');
        expect(sanitizeStoredVideoTag('__proto__')).toBeNull();
        expect(sanitizeStoredVideoTag('')).toBeNull();
    });

    it('creates, deduplicates, resolves, and deletes custom subject tags', () => {
        if (typeof localStorage === 'undefined') return;

        const created = createCustomSubjectTag('Computer Networks');
        expect(created).not.toBeNull();
        expect(created?.value).toBe('computer-networks');
        expect(created?.label).toBe('Computer Networks');

        // Re-creating matching label returns existing tag without duplicate
        const duplicate = createCustomSubjectTag('computer networks');
        expect(duplicate?.value).toBe('computer-networks');
        expect(getAllSubjectTags().filter((t) => t.value === 'computer-networks')).toHaveLength(1);

        expect(getSubjectTagMeta('computer-networks').label).toBe('Computer Networks');

        deleteCustomSubjectTag('computer-networks');
        expect(getAllSubjectTags().some((t) => t.value === 'computer-networks')).toBe(false);
    });

    it('includes active assigned tags from videos even before local registry entry', () => {
        const list = getAllSubjectTags(['custom', 'biology-101']);
        expect(list.some((t) => t.value === 'custom' && t.label === 'Custom')).toBe(true);
        expect(list.some((t) => t.value === 'biology-101' && t.label === 'Biology 101')).toBe(true);
    });
});
