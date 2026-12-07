import { safeGetStorage, safeRemoveStorage, safeSetStorage } from '../utils/storage';
import { addVideoByUrl, importPlaylist, parseYouTubeUrl } from './youtube';

const OFFLINE_ADD_QUEUE_KEY = 'studynest_offline_add_queue_v1';
const MAX_QUEUED_LINKS = 20;

export interface QueuedOfflineLink {
    url: string;
    type: 'video' | 'playlist';
    queuedAt: string;
}

export function getQueuedOfflineLinks(): QueuedOfflineLink[] {
    const raw = safeGetStorage(OFFLINE_ADD_QUEUE_KEY);
    if (!raw) return [];
    try {
        const parsed = JSON.parse(raw) as unknown;
        if (!Array.isArray(parsed)) return [];
        return parsed.filter(
            (item): item is QueuedOfflineLink =>
                typeof item === 'object' &&
                item !== null &&
                typeof (item as QueuedOfflineLink).url === 'string' &&
                ((item as QueuedOfflineLink).type === 'video' ||
                    (item as QueuedOfflineLink).type === 'playlist'),
        );
    } catch {
        return [];
    }
}

export function enqueueOfflineLink(url: string): QueuedOfflineLink | null {
    const trimmed = url.trim();
    const parsed = parseYouTubeUrl(trimmed);
    if (!parsed) return null;

    const current = getQueuedOfflineLinks();
    if (current.some((item) => item.url === trimmed)) {
        return current.find((item) => item.url === trimmed) ?? null;
    }

    const entry: QueuedOfflineLink = {
        url: trimmed,
        type: parsed.type,
        queuedAt: new Date().toISOString(),
    };
    const next = [...current, entry].slice(-MAX_QUEUED_LINKS);
    safeSetStorage(OFFLINE_ADD_QUEUE_KEY, JSON.stringify(next));
    return entry;
}

export async function flushQueuedOfflineLinks(): Promise<{ added: number; remaining: number }> {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { added: 0, remaining: getQueuedOfflineLinks().length };
    }

    const queue = getQueuedOfflineLinks();
    if (queue.length === 0) return { added: 0, remaining: 0 };

    const remaining: QueuedOfflineLink[] = [];
    let added = 0;

    for (const item of queue) {
        try {
            if (item.type === 'playlist') {
                await importPlaylist(item.url);
            } else {
                await addVideoByUrl(item.url);
            }
            added++;
        } catch {
            remaining.push(item);
        }
    }

    if (remaining.length === 0) {
        safeRemoveStorage(OFFLINE_ADD_QUEUE_KEY);
    } else {
        safeSetStorage(OFFLINE_ADD_QUEUE_KEY, JSON.stringify(remaining));
    }
    return { added, remaining: remaining.length };
}
