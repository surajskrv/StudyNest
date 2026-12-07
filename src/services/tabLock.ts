const LOCK_KEY_PREFIX = 'studynest_lock_';
const DEFAULT_TTL_MS = 60_000;

function generateOwnerId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return crypto.randomUUID();
    }
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Acquires a best-effort non-blocking cross-tab lock using `navigator.locks` when
 * available, falling back to a lease entry in `localStorage`.
 */
export async function withTabLock<T>(
    lockName: string,
    fn: () => Promise<T>,
    options: { fallbackResult?: T; ttlMs?: number } = {},
): Promise<{ acquired: boolean; result: T | undefined }> {
    const { fallbackResult, ttlMs = DEFAULT_TTL_MS } = options;

    if (typeof navigator !== 'undefined' && navigator.locks?.request) {
        let acquired = false;
        let result: T | undefined = fallbackResult;
        try {
            await navigator.locks.request(
                `studynest:${lockName}`,
                { ifAvailable: true },
                async (lock) => {
                    if (!lock) return;
                    acquired = true;
                    result = await fn();
                },
            );
            return { acquired, result };
        } catch {
            // Fall through to localStorage lease lock if Web Locks throws in restricted contexts
        }
    }

    if (typeof localStorage === 'undefined') {
        const result = await fn();
        return { acquired: true, result };
    }

    const key = `${LOCK_KEY_PREFIX}${lockName}`;
    const owner = generateOwnerId();
    const now = Date.now();

    try {
        const raw = localStorage.getItem(key);
        if (raw) {
            const parsed = JSON.parse(raw) as { owner?: string; expiresAt?: number };
            if (typeof parsed.expiresAt === 'number' && parsed.expiresAt > now) {
                return { acquired: false, result: fallbackResult };
            }
        }
        localStorage.setItem(key, JSON.stringify({ owner, expiresAt: now + ttlMs }));
        const verifyRaw = localStorage.getItem(key);
        const verified = verifyRaw ? (JSON.parse(verifyRaw) as { owner?: string }) : null;
        if (verified?.owner !== owner) {
            return { acquired: false, result: fallbackResult };
        }
    } catch {
        const result = await fn();
        return { acquired: true, result };
    }

    try {
        const result = await fn();
        return { acquired: true, result };
    } finally {
        try {
            const currentRaw = localStorage.getItem(key);
            const current = currentRaw ? (JSON.parse(currentRaw) as { owner?: string }) : null;
            if (current?.owner === owner) {
                localStorage.removeItem(key);
            }
        } catch {
            // Ignore cleanup errors
        }
    }
}
