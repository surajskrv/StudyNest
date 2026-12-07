export const DEFAULT_API_TIMEOUT_MS = 10_000;
export const PLAYLIST_IMPORT_TIMEOUT_MS = 20_000;
export const DEFAULT_MAX_RETRIES = 2;

export class ApiHttpError extends Error {
    readonly status: number;
    readonly code: string;

    constructor(message: string, status: number, code = 'API_ERROR') {
        super(message);
        this.name = 'ApiHttpError';
        this.status = status;
        this.code = code;
    }
}

export class OfflineError extends ApiHttpError {
    constructor(message = "You're offline. Connect to the internet and try again.") {
        super(message, 0, 'OFFLINE');
        this.name = 'OfflineError';
    }
}

export class TimeoutError extends ApiHttpError {
    constructor(message = 'Request timed out. Please check your connection and try again.') {
        super(message, 408, 'TIMEOUT');
        this.name = 'TimeoutError';
    }
}

export class QuotaExceededError extends ApiHttpError {
    constructor(message = 'Too many requests right now. Please try again later.') {
        super(message, 429, 'QUOTA_EXCEEDED');
        this.name = 'QuotaExceededError';
    }
}

export class NotFoundError extends ApiHttpError {
    constructor(message = 'The requested item was not found.') {
        super(message, 404, 'NOT_FOUND');
        this.name = 'NotFoundError';
    }
}

export class ServerError extends ApiHttpError {
    constructor(message: string, status = 500) {
        super(message, status, 'SERVER_ERROR');
        this.name = 'ServerError';
    }
}

export function isAbortError(err: unknown): boolean {
    if (err instanceof DOMException && err.name === 'AbortError') return true;
    return err instanceof Error && err.name === 'AbortError';
}

export function shouldRetryRequest(err: unknown): boolean {
    if (err instanceof OfflineError) return false;
    if (err instanceof QuotaExceededError || err instanceof NotFoundError) return false;
    if (err instanceof ApiHttpError) {
        if (err.status >= 400 && err.status < 500 && err.status !== 408) return false;
        return err.status >= 500 || err.status === 0 || err.status === 408;
    }
    if (isAbortError(err)) return false;
    // Network errors (TypeError: Failed to fetch, etc.)
    return true;
}

export function computeRetryDelayMs(attempt: number, randomFn: () => number = Math.random): number {
    const base = 300 * 2 ** Math.max(0, attempt);
    const jitter = Math.round(randomFn() * 150);
    return base + jitter;
}

export function buildNormalizedApiUrl(
    pathname: string,
    params: Record<string, string | undefined>,
): string {
    const entries = Object.entries(params)
        .filter((entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].length > 0)
        .map(([k, v]) => [k, k === 'q' ? v.trim().replace(/\s+/g, ' ').toLowerCase() : v] as const)
        .sort(([a], [b]) => a.localeCompare(b));

    const search = new URLSearchParams();
    for (const [k, v] of entries) {
        search.set(k, v);
    }
    const qs = search.toString();
    return qs ? `${pathname}?${qs}` : pathname;
}

export interface FetchJsonOptions {
    timeoutMs?: number;
    maxRetries?: number;
    signal?: AbortSignal;
    fallbackError?: string;
    fetchImpl?: typeof fetch;
    delayImpl?: (ms: number) => Promise<void>;
}

function defaultDelay(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
        if (signal?.aborted) {
            reject(new DOMException('Aborted', 'AbortError'));
            return;
        }
        const timer = setTimeout(() => {
            signal?.removeEventListener('abort', onAbort);
            resolve();
        }, ms);
        const onAbort = () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'));
        };
        signal?.addEventListener('abort', onAbort, { once: true });
    });
}

function classifyHttpError(status: number, message: string, code?: string): ApiHttpError {
    if (status === 429) return new QuotaExceededError(message);
    if (status === 404) return new NotFoundError(message);
    if (status >= 500) return new ServerError(message, status);
    return new ApiHttpError(message, status, code ?? 'HTTP_ERROR');
}

export async function fetchJson<T>(url: string, options: FetchJsonOptions = {}): Promise<T> {
    const {
        timeoutMs = DEFAULT_API_TIMEOUT_MS,
        maxRetries = DEFAULT_MAX_RETRIES,
        signal,
        fallbackError = 'Request failed',
        fetchImpl = fetch,
        delayImpl,
    } = options;

    if (signal?.aborted) {
        throw new DOMException('Aborted', 'AbortError');
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        throw new OfflineError();
    }

    let lastError: unknown;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
        if (signal?.aborted) {
            throw new DOMException('Aborted', 'AbortError');
        }

        const attemptController = new AbortController();
        let timedOut = false;

        const onCallerAbort = () => {
            attemptController.abort();
        };
        signal?.addEventListener('abort', onCallerAbort, { once: true });

        const timer = setTimeout(() => {
            timedOut = true;
            attemptController.abort();
        }, timeoutMs);

        try {
            const res = await fetchImpl(url, { signal: attemptController.signal });
            const text = await res.text();

            if (!res.ok) {
                let message = `${fallbackError} (${res.status})`;
                let code: string | undefined;
                try {
                    const parsed = JSON.parse(text) as { error?: string; code?: string };
                    if (typeof parsed.error === 'string' && parsed.error) message = parsed.error;
                    if (typeof parsed.code === 'string' && parsed.code) code = parsed.code;
                } catch {
                    if (text.trim()) message = text.trim().slice(0, 200);
                }
                throw classifyHttpError(res.status, message, code);
            }

            try {
                return JSON.parse(text) as T;
            } catch (parseErr) {
                throw new ServerError('Received invalid response from server', 502);
                void parseErr;
            }
        } catch (err) {
            if (signal?.aborted) {
                throw new DOMException('Aborted', 'AbortError');
            }
            const normalizedErr = timedOut ? new TimeoutError() : err;
            lastError = normalizedErr;

            if (attempt < maxRetries && shouldRetryRequest(normalizedErr)) {
                const waitMs = computeRetryDelayMs(attempt);
                if (delayImpl) {
                    await delayImpl(waitMs);
                } else {
                    await defaultDelay(waitMs, signal);
                }
                continue;
            }
            throw normalizedErr;
        } finally {
            clearTimeout(timer);
            signal?.removeEventListener('abort', onCallerAbort);
        }
    }

    throw lastError instanceof Error ? lastError : new Error(fallbackError);
}
