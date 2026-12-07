export const CROSS_TAB_CHANNEL_NAME = 'studynest_db_sync';
export const CROSS_TAB_STORAGE_KEY = 'studynest_db_sync_ping';

export type DbSyncTopic = 'library' | 'sessions' | 'backup';

let channel: BroadcastChannel | null = null;
const tabId =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);

function getChannel(): BroadcastChannel | null {
    if (channel) return channel;
    if (typeof BroadcastChannel === 'undefined') return null;
    try {
        channel = new BroadcastChannel(CROSS_TAB_CHANNEL_NAME);
        return channel;
    } catch {
        return null;
    }
}

export function notifyCrossTabDbChange(topic: DbSyncTopic = 'library'): void {
    const payload = { topic, tabId, ts: Date.now() };
    const ch = getChannel();
    if (ch) {
        try {
            ch.postMessage(payload);
            return;
        } catch {
            // Fallback to storage event
        }
    }
    if (typeof localStorage !== 'undefined') {
        try {
            localStorage.setItem(CROSS_TAB_STORAGE_KEY, JSON.stringify(payload));
        } catch {
            // Ignore storage errors
        }
    }
}

export function subscribeCrossTabDbChange(
    onUpdate: (topic: DbSyncTopic) => void,
    debounceMs = 300,
): () => void {
    let timerId: number | null = null;

    const scheduleCallback = (topic: DbSyncTopic) => {
        if (typeof window === 'undefined') {
            onUpdate(topic);
            return;
        }
        if (timerId !== null) window.clearTimeout(timerId);
        timerId = window.setTimeout(() => {
            timerId = null;
            onUpdate(topic);
        }, debounceMs);
    };

    const handleRawPayload = (raw: unknown) => {
        if (typeof raw !== 'object' || raw === null) return;
        const msg = raw as { topic?: DbSyncTopic; tabId?: string };
        if (msg.tabId === tabId) return;
        if (msg.topic === 'library' || msg.topic === 'sessions' || msg.topic === 'backup') {
            scheduleCallback(msg.topic);
        }
    };

    const ch = getChannel();
    const onMessage = (event: MessageEvent) => handleRawPayload(event.data);
    ch?.addEventListener('message', onMessage);

    const onStorage = (event: StorageEvent) => {
        if (event.key !== CROSS_TAB_STORAGE_KEY || !event.newValue) return;
        try {
            handleRawPayload(JSON.parse(event.newValue));
        } catch {
            // Ignore malformed message
        }
    };

    if (typeof window !== 'undefined') {
        window.addEventListener('storage', onStorage);
    }

    return () => {
        if (timerId !== null && typeof window !== 'undefined') {
            window.clearTimeout(timerId);
        }
        ch?.removeEventListener('message', onMessage);
        if (typeof window !== 'undefined') {
            window.removeEventListener('storage', onStorage);
        }
    };
}
