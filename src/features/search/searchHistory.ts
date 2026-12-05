import { safeGetStorage, safeSetStorage } from '../../utils/storage';

export const RECENT_SEARCHES_KEY = 'studynest_recent_searches';
export const MAX_RECENT_SEARCHES = 8;

export function addRecentSearch(existing: string[], rawQuery: string): string[] {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) return existing;

    const lower = trimmed.toLowerCase();
    const deduped = existing.filter((item) => item.trim().toLowerCase() !== lower);
    return [trimmed, ...deduped].slice(0, MAX_RECENT_SEARCHES);
}

export function removeRecentSearch(existing: string[], targetQuery: string): string[] {
    const lower = targetQuery.trim().toLowerCase();
    return existing.filter((item) => item.trim().toLowerCase() !== lower);
}

export function loadRecentSearches(): string[] {
    const raw = safeGetStorage(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return [];
        const result: string[] = [];
        for (const entry of parsed) {
            if (typeof entry === 'string') {
                const trimmed = entry.trim();
                if (
                    trimmed.length >= 2 &&
                    !result.some((r) => r.toLowerCase() === trimmed.toLowerCase())
                ) {
                    result.push(trimmed);
                }
            }
            if (result.length >= MAX_RECENT_SEARCHES) break;
        }
        return result;
    } catch {
        return [];
    }
}

export function saveRecentSearches(queries: string[]): void {
    safeSetStorage(
        RECENT_SEARCHES_KEY,
        JSON.stringify(queries.slice(0, MAX_RECENT_SEARCHES)),
    );
}
