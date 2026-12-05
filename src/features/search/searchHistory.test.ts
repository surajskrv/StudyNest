import { describe, expect, it } from 'vitest';
import { addRecentSearch, MAX_RECENT_SEARCHES, removeRecentSearch } from './searchHistory';

describe('searchHistory', () => {
    it('ignores empty and 1-character queries', () => {
        expect(addRecentSearch([], '')).toEqual([]);
        expect(addRecentSearch([], ' ')).toEqual([]);
        expect(addRecentSearch([], 'a')).toEqual([]);
    });

    it('prepends most recent query, dedupes case-insensitively, and caps at 8', () => {
        let list: string[] = [];
        for (let i = 1; i <= 10; i++) {
            list = addRecentSearch(list, `Topic ${i}`);
        }
        expect(list).toHaveLength(MAX_RECENT_SEARCHES);
        expect(list[0]).toBe('Topic 10');

        // Re-searching an older item in different case moves it to front
        list = addRecentSearch(list, 'topic 5');
        expect(list).toHaveLength(MAX_RECENT_SEARCHES);
        expect(list[0]).toBe('topic 5');
        expect(list.filter((q) => q.toLowerCase() === 'topic 5')).toHaveLength(1);
    });

    it('removes a single query case-insensitively', () => {
        const list = ['Physics', 'Calculus', 'History'];
        expect(removeRecentSearch(list, 'calculus')).toEqual(['Physics', 'History']);
    });
});
