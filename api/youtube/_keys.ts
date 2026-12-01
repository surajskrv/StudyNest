const KEY_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes cooldown for failed/quota-exhausted keys
const keyCooldownUntil = new Map<string, number>();

/**
 * Collects all configured YouTube API keys from environment variables.
 * Supports:
 * - YOUTUBE_API_KEYS (comma-separated)
 * - YOUTUBE_API_KEY (single key or comma-separated)
 * - YOUTUBE_API_KEY_1, YOUTUBE_API_KEY_2, ... (numbered keys)
 */
export function getYouTubeApiKeys(
    env: Record<string, string | undefined> = process.env,
): string[] {
    const keys: string[] = [];
    const seen = new Set<string>();

    const addFromValue = (raw: string | undefined) => {
        if (!raw) return;
        for (const part of raw.split(',')) {
            const key = part.trim();
            if (key && !seen.has(key)) {
                seen.add(key);
                keys.push(key);
            }
        }
    };

    addFromValue(env['YOUTUBE_API_KEYS']);
    addFromValue(env['YOUTUBE_API_KEY']);

    const numberedKeys = Object.keys(env)
        .filter((k) => /^YOUTUBE_API_KEY_\d+$/.test(k))
        .sort((a, b) => {
            const numA = parseInt(a.replace('YOUTUBE_API_KEY_', ''), 10);
            const numB = parseInt(b.replace('YOUTUBE_API_KEY_', ''), 10);
            return numA - numB;
        });

    for (const envName of numberedKeys) {
        addFromValue(env[envName]);
    }

    return keys;
}

function shouldRetryWithNextKey(status: number, bodyText: string): boolean {
    if (status === 403 || status === 429 || status >= 500) {
        return true;
    }
    if (status === 400 && /API_KEY_INVALID|keyInvalid/i.test(bodyText)) {
        return true;
    }
    return false;
}

/**
 * Executes a YouTube Data API request, automatically falling back through
 * configured API keys if a key fails, is invalid, or exceeds its quota.
 */
export async function fetchYouTubeWithFallback(
    buildUrl: (apiKey: string) => URL,
    keys: string[],
): Promise<Response> {
    if (keys.length === 0) {
        throw new Error('No YouTube API keys configured');
    }

    const now = Date.now();
    const healthyKeys = keys.filter((k) => (keyCooldownUntil.get(k) ?? 0) <= now);
    const orderedKeys = healthyKeys.length > 0
        ? [...healthyKeys, ...keys.filter((k) => !healthyKeys.includes(k))]
        : keys;

    let lastResponse: Response | null = null;
    let lastError: unknown = null;

    for (const apiKey of orderedKeys) {
        try {
            const url = buildUrl(apiKey);
            const response = await fetch(url.toString());

            if (response.ok) {
                keyCooldownUntil.delete(apiKey);
                return response;
            }

            const cloned = response.clone();
            const bodyText = await cloned.text().catch(() => '');

            if (shouldRetryWithNextKey(response.status, bodyText)) {
                keyCooldownUntil.set(apiKey, Date.now() + KEY_COOLDOWN_MS);
                lastResponse = response;
                continue;
            }

            return response;
        } catch (err) {
            keyCooldownUntil.set(apiKey, Date.now() + KEY_COOLDOWN_MS);
            lastError = err;
        }
    }

    if (lastResponse) {
        return lastResponse;
    }

    throw lastError instanceof Error ? lastError : new Error('All YouTube API keys failed');
}
