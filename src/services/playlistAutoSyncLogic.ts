import type { Playlist, Video } from '../db/db';
import type { PlaylistSyncItem } from './youtube';

export const DEFAULT_SYNC_INTERVAL_MINUTES = 360; // 6 hours
export const QUOTA_COOLDOWN_MS = 3 * 60 * 60 * 1000; // 3 hours
export const MAX_BACKOFF_MS = 60 * 60 * 1000; // 1 hour
export const NEW_SYNC_VIDEO_WINDOW_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const UNAVAILABLE_TITLES = new Set(['Deleted video', 'Private video']);

/**
 * Exponential backoff for repeated playlist sync failures:
 * 1st failure -> 5m, 2nd -> 15m, 3rd+ -> 60m (capped at 1 hour).
 */
export function computeBackoffDelayMs(failureCount: number): number {
    if (failureCount <= 0) return 0;
    const baseMs = 5 * 60 * 1000;
    const delay = baseMs * Math.pow(3, failureCount - 1);
    return Math.min(MAX_BACKOFF_MS, delay);
}

/**
 * Determines whether a playlist is due for background auto-sync.
 */
export function isPlaylistDueForSync(
    playlist: Pick<Playlist, 'autoSync' | 'syncIntervalMinutes' | 'lastSyncedAt' | 'unavailable'>,
    nowMs: number,
    backoffUntilMs = 0,
): boolean {
    if (!playlist.autoSync || playlist.unavailable) return false;
    if (playlist.syncIntervalMinutes <= 0) return false;
    if (backoffUntilMs > nowMs) return false;

    const lastMs = Date.parse(playlist.lastSyncedAt);
    if (Number.isNaN(lastMs)) return true;

    const intervalMs = playlist.syncIntervalMinutes * 60 * 1000;
    return nowMs - lastMs >= intervalMs;
}

/**
 * Returns only genuinely new upstream items that are not already stored locally
 * and were not previously deleted by the user (removedVideoIds).
 *
 * Cross-playlist duplicate policy: since Video.id is the YouTube video ID primary key,
 * videos already stored in db.videos (standalone or in another playlist) are skipped
 * so existing progress, notes, and ownership are never overwritten.
 */
export function diffUpstreamPlaylistItems(
    upstreamItems: PlaylistSyncItem[],
    existingVideoIds: ReadonlySet<string>,
    removedVideoIds: ReadonlySet<string>,
): PlaylistSyncItem[] {
    const seen = new Set<string>();
    const newItems: PlaylistSyncItem[] = [];

    for (const item of upstreamItems) {
        const id = item.videoId?.trim();
        if (!id) continue;
        if (UNAVAILABLE_TITLES.has(item.title)) continue;
        if (seen.has(id)) continue;
        if (existingVideoIds.has(id)) continue;
        if (removedVideoIds.has(id)) continue;

        seen.add(id);
        newItems.push(item);
    }

    return newItems;
}

/**
 * Returns true for unwatched videos added via playlist auto-sync within the last 7 days.
 */
export function isVideoNewFromSync(
    video: Pick<Video, 'addedBySync' | 'watched' | 'addedAt'>,
    nowMs: number = Date.now(),
): boolean {
    if (!video.addedBySync || video.watched) return false;
    const addedMs = Date.parse(video.addedAt);
    if (Number.isNaN(addedMs)) return false;
    return nowMs - addedMs <= NEW_SYNC_VIDEO_WINDOW_MS;
}

export function formatRelativeSyncLabel(iso: string | null | undefined, nowMs: number = Date.now()): string {
    if (!iso) return 'Never synced';
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return 'Never synced';
    const diffSec = Math.max(0, Math.floor((nowMs - ts) / 1000));
    if (diffSec < 60) return 'Last synced just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `Last synced ${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `Last synced ${diffHr}h ago`;
    const diffDays = Math.floor(diffHr / 24);
    return `Last synced ${diffDays}d ago`;
}
