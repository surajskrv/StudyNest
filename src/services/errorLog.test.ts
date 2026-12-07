import { afterEach, describe, expect, it } from 'vitest';
import {
    __resetErrorLogForTests,
    clearErrorLog,
    getErrorLog,
    getPersistedErrorLog,
    MAX_MEMORY_ERRORS,
    MAX_PERSISTED_ERRORS,
    recordError,
    sanitizeErrorUrl,
} from './errorLog';

function installMockLocalStorage() {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'window', {
        value: {
            location: { href: 'https://studynest.app/watch/abc?token=secret123&view=1' },
        },
        configurable: true,
    });
    Object.defineProperty(globalThis, 'localStorage', {
        value: {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => store.set(k, v),
            removeItem: (k: string) => store.delete(k),
        },
        configurable: true,
    });
}

afterEach(() => {
    __resetErrorLogForTests();
    clearErrorLog();
});

describe('errorLog ring buffer & redaction', () => {
    it('enforces 50 in-memory and 20 persisted ring buffer caps', () => {
        installMockLocalStorage();

        for (let i = 0; i < 65; i++) {
            recordError(new Error(`err-${i}`), { source: 'test' });
        }

        const mem = getErrorLog();
        const persisted = getPersistedErrorLog();

        expect(mem).toHaveLength(MAX_MEMORY_ERRORS);
        expect(persisted).toHaveLength(MAX_PERSISTED_ERRORS);
        expect(mem[0]?.message).toBe('err-64');
        expect(mem[49]?.message).toBe('err-15');
        expect(persisted[0]?.message).toBe('err-64');
        expect(persisted[19]?.message).toBe('err-45');
    });

    it('redacts sensitive query parameters and bearer tokens from URLs and messages', () => {
        installMockLocalStorage();

        expect(
            sanitizeErrorUrl('https://studynest.app/auth?access_token=xyz&apikey=123&tab=library#secret'),
        ).toBe('https://studynest.app/auth?tab=library');

        const entry = recordError(new Error('Failed with Bearer secretTokenValue.123 and ?token=abc'));
        expect(entry.message).not.toContain('secretTokenValue');
        expect(entry.message).not.toContain('=abc');
        expect(entry.url).not.toContain('secret123');
    });
});
