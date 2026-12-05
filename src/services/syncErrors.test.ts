import { describe, expect, it } from 'vitest';
import { describeSyncError, formatSyncRelativeTime } from './syncErrors';

const FORBIDDEN_TERMS = ['supabase', 'env', 'environment variable', 'rls', 'stack'];

function assertPlainLanguage(text: string) {
    const lower = text.toLowerCase();
    for (const term of FORBIDDEN_TERMS) {
        expect(lower).not.toContain(term);
    }
}

describe('describeSyncError', () => {
    it('maps network errors to check_connection', () => {
        const res = describeSyncError(new TypeError('Failed to fetch from xyz.supabase.co'));
        expect(res.action).toBe('check_connection');
        assertPlainLanguage(res.title);
        assertPlainLanguage(res.message);
    });

    it('maps expired or missing auth session errors to sign_in', () => {
        const res = describeSyncError({ message: 'JWT expired (RLS policy failed)', code: '401' });
        expect(res.action).toBe('sign_in');
        expect(res.message.toLowerCase()).toContain('sign in');
        assertPlainLanguage(res.title);
        assertPlainLanguage(res.message);
    });

    it('maps rate-limit errors to wait', () => {
        const res = describeSyncError(new Error('HTTP 429 Too Many Requests'));
        expect(res.action).toBe('wait');
        assertPlainLanguage(res.title);
        assertPlainLanguage(res.message);
    });

    it('maps server 5xx errors to retry', () => {
        const res = describeSyncError(new Error('503 Service Unavailable'));
        expect(res.action).toBe('retry');
        assertPlainLanguage(res.title);
        assertPlainLanguage(res.message);
    });

    it('maps unknown errors safely without leaking technical jargon', () => {
        const res = describeSyncError(new Error('Supabase RLS env variable missing at stack line 42'));
        assertPlainLanguage(res.title);
        assertPlainLanguage(res.message);
    });
});

describe('formatSyncRelativeTime', () => {
    it('formats recent sync timestamps cleanly', () => {
        const now = Date.UTC(2026, 11, 6, 12, 0, 0);
        expect(formatSyncRelativeTime(new Date(now - 20_000).toISOString(), now)).toBe('Synced just now');
        expect(formatSyncRelativeTime(new Date(now - 2 * 60_000).toISOString(), now)).toBe('Synced 2 min ago');
        expect(formatSyncRelativeTime(new Date(now - 2 * 3600_000).toISOString(), now)).toBe('Synced 2 hr ago');
        expect(formatSyncRelativeTime(null, now)).toBe('Synced');
    });
});
