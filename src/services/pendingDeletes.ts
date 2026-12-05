export type PendingDeleteKind = 'video' | 'playlist' | 'note';

export interface SchedulePendingDeleteOptions {
    kind: PendingDeleteKind;
    id: string;
    delayMs?: number;
    commit: () => Promise<void> | void;
    onUndo?: () => void;
    onError?: (err: unknown) => void;
}

interface PendingEntry {
    key: string;
    kind: PendingDeleteKind;
    id: string;
    timerId: ReturnType<typeof setTimeout>;
    commit: () => Promise<void> | void;
    onUndo?: () => void;
    onError?: (err: unknown) => void;
}

const DEFAULT_DELAY_MS = 6000;

const pendingMap = new Map<string, PendingEntry>();
const listeners = new Set<() => void>();

function makeKey(kind: PendingDeleteKind, id: string): string {
    return `${kind}:${id}`;
}

function notifyListeners(): void {
    for (const listener of listeners) {
        listener();
    }
}

async function runCommit(entry: PendingEntry): Promise<void> {
    try {
        await entry.commit();
    } catch (err) {
        entry.onUndo?.();
        entry.onError?.(err);
    }
}

/**
 * Flush and commit all currently pending deletes immediately.
 * Called before starting a new delete, on route change, and on pagehide.
 */
export async function flushPendingDeletes(): Promise<void> {
    if (pendingMap.size === 0) return;

    const entries = Array.from(pendingMap.values());
    pendingMap.clear();
    for (const entry of entries) {
        clearTimeout(entry.timerId);
    }
    notifyListeners();

    await Promise.allSettled(entries.map((entry) => runCommit(entry)));
}

/**
 * Schedule a deferred delete. Any existing pending deletes are flushed first
 * so nothing is left half-done. Double-deleting the same key is a no-op.
 */
export function schedulePendingDelete(options: SchedulePendingDeleteOptions): string {
    const key = makeKey(options.kind, options.id);
    if (pendingMap.has(key)) {
        return key;
    }

    // Flush earlier pending deletes before registering the new one
    if (pendingMap.size > 0) {
        void flushPendingDeletes();
    }

    const delayMs = Math.max(0, options.delayMs ?? DEFAULT_DELAY_MS);
    const entry: PendingEntry = {
        key,
        kind: options.kind,
        id: options.id,
        commit: options.commit,
        onUndo: options.onUndo,
        onError: options.onError,
        timerId: setTimeout(() => {
            const current = pendingMap.get(key);
            if (!current) return;
            pendingMap.delete(key);
            notifyListeners();
            void runCommit(current);
        }, delayMs),
    };

    pendingMap.set(key, entry);
    notifyListeners();
    return key;
}

/**
 * Cancel a scheduled delete and invoke its undo callback.
 */
export function undoPendingDelete(key: string): boolean {
    const entry = pendingMap.get(key);
    if (!entry) return false;

    clearTimeout(entry.timerId);
    pendingMap.delete(key);
    notifyListeners();
    entry.onUndo?.();
    return true;
}

export function isPendingDelete(kind: PendingDeleteKind, id: string): boolean {
    return pendingMap.has(makeKey(kind, id));
}

export function getPendingDeleteIds(kind: PendingDeleteKind): Set<string> {
    const ids = new Set<string>();
    for (const entry of pendingMap.values()) {
        if (entry.kind === kind) ids.add(entry.id);
    }
    return ids;
}

export function subscribePendingDeletes(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}
