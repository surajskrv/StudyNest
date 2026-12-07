import { useSyncExternalStore } from 'react';
import { safeGetStorage, safeSetStorage, safeRemoveStorage } from '../utils/storage';

export const MAX_MEMORY_ERRORS = 50;
export const MAX_PERSISTED_ERRORS = 20;
export const ERROR_LOG_STORAGE_KEY = 'studynest_error_log_v1';

export interface ErrorLogEntry {
    id: string;
    timestamp: string;
    source: string;
    message: string;
    url: string;
    componentStack?: string;
}

export interface ErrorReportContext {
    source?: string;
    componentStack?: string;
}

const SENSITIVE_PARAM_PATTERN = /(token|key|secret|auth|password|code|session|sig|apikey)/i;

let entries: ErrorLogEntry[] = loadPersistedEntries();
let globalListenersInitialized = false;
const listeners = new Set<() => void>();

function notify(): void {
    for (const listener of listeners) {
        listener();
    }
}

export function sanitizeErrorUrl(rawUrl: string): string {
    if (!rawUrl) return '';
    try {
        const parsed = new URL(rawUrl, 'https://studynest.local');
        const safeParams = new URLSearchParams();
        for (const [k, v] of parsed.searchParams.entries()) {
            if (!SENSITIVE_PARAM_PATTERN.test(k)) {
                safeParams.set(k, v);
            }
        }
        const qs = safeParams.toString();
        const isSyntheticOrigin = parsed.origin === 'https://studynest.local';
        const base = isSyntheticOrigin ? parsed.pathname : `${parsed.origin}${parsed.pathname}`;
        return qs ? `${base}?${qs}` : base;
    } catch {
        return rawUrl.split('#')[0]?.split('?')[0] ?? '';
    }
}

function sanitizeErrorMessage(raw: string): string {
    // Strip URL query strings or bearer tokens that could accidentally appear in messages
    return raw
        .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [redacted]')
        .replace(/([?&](?:access_token|refresh_token|apikey|token|key|code|secret)=)[^&\s]+/gi, '$1[redacted]')
        .slice(0, 500);
}

function loadPersistedEntries(): ErrorLogEntry[] {
    if (typeof window === 'undefined') return [];
    const raw = safeGetStorage(ERROR_LOG_STORAGE_KEY);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return [];
        return parsed
            .filter(
                (item): item is ErrorLogEntry =>
                    typeof item === 'object' &&
                    item !== null &&
                    typeof (item as ErrorLogEntry).id === 'string' &&
                    typeof (item as ErrorLogEntry).timestamp === 'string' &&
                    typeof (item as ErrorLogEntry).source === 'string' &&
                    typeof (item as ErrorLogEntry).message === 'string',
            )
            .slice(0, MAX_PERSISTED_ERRORS);
    } catch {
        return [];
    }
}

function persistEntries(list: ErrorLogEntry[]): void {
    if (typeof window === 'undefined') return;
    safeSetStorage(ERROR_LOG_STORAGE_KEY, JSON.stringify(list.slice(0, MAX_PERSISTED_ERRORS)));
}

function extractMessage(error: unknown): string {
    if (error instanceof Error && error.message) return error.message;
    if (typeof error === 'string' && error) return error;
    if (
        typeof error === 'object' &&
        error !== null &&
        'message' in error &&
        typeof (error as { message: unknown }).message === 'string'
    ) {
        return (error as { message: string }).message;
    }
    return 'Unknown error';
}

export function recordError(error: unknown, context: ErrorReportContext = {}): ErrorLogEntry {
    const entry: ErrorLogEntry = {
        id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
        source: context.source ?? 'runtime',
        message: sanitizeErrorMessage(extractMessage(error)),
        url: typeof window !== 'undefined' ? sanitizeErrorUrl(window.location.href) : '',
        ...(context.componentStack
            ? { componentStack: context.componentStack.trim().slice(0, 600) }
            : {}),
    };

    entries = [entry, ...entries].slice(0, MAX_MEMORY_ERRORS);
    persistEntries(entries);
    notify();

    // Optional external error hook point (e.g., Sentry DSN configured via VITE_SENTRY_DSN)
    // Intentionally local-only unless explicitly wired in the future.
    return entry;
}

/** Unified error reporting hook point (local ring buffer now; extensible for remote telemetry later). */
export function reportError(error: unknown, context: ErrorReportContext = {}): ErrorLogEntry {
    return recordError(error, context);
}

export function getErrorLog(): ErrorLogEntry[] {
    return entries;
}

export function getPersistedErrorLog(): ErrorLogEntry[] {
    return loadPersistedEntries();
}

export function clearErrorLog(): void {
    entries = [];
    if (typeof window !== 'undefined') {
        safeRemoveStorage(ERROR_LOG_STORAGE_KEY);
    }
    notify();
}

export function subscribeErrorLog(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export function useErrorLog(): ErrorLogEntry[] {
    return useSyncExternalStore(subscribeErrorLog, getErrorLog, getErrorLog);
}

export function formatDiagnosticInfo(params: {
    error: Error | null;
    message: string;
    componentStack?: string;
}): string {
    const version =
        typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.1';
    const payload = {
        app: 'StudyNest',
        version,
        timestamp: new Date().toISOString(),
        url: typeof window !== 'undefined' ? sanitizeErrorUrl(window.location.href) : '',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
        error: sanitizeErrorMessage(params.error?.message || params.message),
        componentStack: (params.componentStack ?? '').trim().slice(0, 1000) || undefined,
    };
    return JSON.stringify(payload, null, 2);
}

export function formatErrorLogForCopy(logEntries: ErrorLogEntry[] = entries): string {
    return JSON.stringify(
        {
            app: 'StudyNest',
            version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.1',
            exportedAt: new Date().toISOString(),
            count: logEntries.length,
            entries: logEntries,
        },
        null,
        2,
    );
}

function isIgnorableWindowError(message: string): boolean {
    return (
        message.includes('ResizeObserver loop') ||
        message.includes('Script error.')
    );
}

export function initGlobalErrorCapture(): () => void {
    if (globalListenersInitialized || typeof window === 'undefined') {
        return () => {};
    }
    globalListenersInitialized = true;

    const handleError = (event: ErrorEvent) => {
        const msg = event.message || extractMessage(event.error);
        if (isIgnorableWindowError(msg)) return;
        recordError(event.error ?? msg, { source: 'window.error' });
    };

    const handleRejection = (event: PromiseRejectionEvent) => {
        recordError(event.reason, { source: 'unhandledrejection' });
    };

    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleRejection);

    return () => {
        window.removeEventListener('error', handleError);
        window.removeEventListener('unhandledrejection', handleRejection);
        globalListenersInitialized = false;
    };
}

export function __resetErrorLogForTests(): void {
    entries = [];
    globalListenersInitialized = false;
    listeners.clear();
}
