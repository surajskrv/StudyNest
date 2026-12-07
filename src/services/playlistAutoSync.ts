import {
    AUTOSYNC_UPGRADED_TOAST_KEY,
    db,
    getPlaylistById,
    getPlaylists,
    updatePlaylistSyncSettings,
    type Video,
} from '../db/db';
import { safeGetStorage, safeSetStorage } from '../utils/storage';
import { showActionToast, showErrorToast, showSuccessToast } from '../utils/toast';
import { isPlaybackActive } from './appActivity';
import { notifyCrossTabDbChange } from './crossTab';
import { withTabLock } from './tabLock';
import {
    ApiHttpError,
    fetchPlaylistSyncItems,
    fetchVideoMetadata,
} from './youtube';
import {
    computeBackoffDelayMs,
    diffUpstreamPlaylistItems,
    isPlaylistDueForSync,
    QUOTA_COOLDOWN_MS,
} from './playlistAutoSyncLogic';

const QUOTA_COOLDOWN_KEY = 'studynest_yt_quota_cooldown_until';
export const PLAYLIST_SYNCED_EVENT = 'studynest:playlist-synced';

interface FailureState {
    count: number;
    backoffUntilMs: number;
}

const failureMap = new Map<string, FailureState>();
let isSyncBatchRunning = false;
let isInitialized = false;
let navigateHandler: ((path: string) => void) | null = null;

function readQuotaCooldownUntil(): number {
    const raw = safeGetStorage(QUOTA_COOLDOWN_KEY);
    if (!raw) return 0;
    const parsed = Number.parseInt(raw, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
}

function setQuotaCooldown(nowMs: number): void {
    safeSetStorage(QUOTA_COOLDOWN_KEY, String(nowMs + QUOTA_COOLDOWN_MS));
}

function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export interface SyncPlaylistResult {
    ok: boolean;
    addedCount: number;
    quotaExceeded?: boolean;
    unavailable?: boolean;
    error?: string;
}

export async function syncPlaylistById(
    playlistId: string,
    options: { manual?: boolean; onOpenPlaylist?: (id: string) => void } = {},
): Promise<SyncPlaylistResult> {
    const { manual = false, onOpenPlaylist } = options;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        if (manual) {
            showErrorToast('Offline', 'Connect to the internet to sync this playlist.');
        }
        return { ok: false, addedCount: 0, error: 'Offline' };
    }

    const playlist = await getPlaylistById(playlistId);
    if (!playlist) {
        return { ok: false, addedCount: 0, error: 'Playlist not found' };
    }

    const nowMs = Date.now();
    if (!manual && readQuotaCooldownUntil() > nowMs) {
        return { ok: false, addedCount: 0, quotaExceeded: true };
    }

    try {
        const upstream = await fetchPlaylistSyncItems(playlistId);

        const [existingKeys, playlistVideos] = await Promise.all([
            db.videos.toCollection().primaryKeys(),
            db.videos.where('playlistId').equals(playlistId).toArray(),
        ]);

        const existingIds = new Set(
            existingKeys.filter((k): k is string => typeof k === 'string'),
        );
        const removedIds = new Set(playlist.removedVideoIds ?? []);
        const newItems = diffUpstreamPlaylistItems(
            upstream.videos,
            existingIds,
            removedIds,
        );

        let maxSort = playlistVideos.reduce((m, v) => Math.max(m, v.sortOrder), playlist.sortOrder);
        if (newItems.length > 0) {
            const latestVideo = await db.videos.orderBy('sortOrder').reverse().first();
            maxSort = Math.max(maxSort, latestVideo?.sortOrder ?? 0);
        }

        const nowIso = new Date().toISOString();
        const videosToAdd: Video[] = [];

        for (const item of newItems) {
            maxSort += 1;
            let durationSeconds = 0;
            let chapters: Video['chapters'] = undefined;
            try {
                const meta = await fetchVideoMetadata(item.videoId);
                durationSeconds = meta.durationSeconds || 0;
                chapters = meta.chapters ?? [];
            } catch {
                // Keep snippet info and let playback backfill duration if metadata call fails
            }

            videosToAdd.push({
                id: item.videoId,
                title: item.title,
                channelName: item.channelName,
                thumbnailUrl: item.thumbnailUrl,
                durationSeconds,
                chapters,
                addedAt: nowIso,
                sourceType: 'playlist',
                playlistId,
                sortOrder: maxSort,
                tag: null,
                favorite: false,
                watched: false,
                addedBySync: true,
            });
        }

        if (videosToAdd.length > 0) {
            await db.videos.bulkPut(videosToAdd);
            notifyCrossTabDbChange('library');
        }

        await updatePlaylistSyncSettings(playlistId, {
            lastSyncedAt: nowIso,
            unavailable: false,
        });
        failureMap.delete(playlistId);

        window.dispatchEvent(
            new CustomEvent(PLAYLIST_SYNCED_EVENT, {
                detail: { playlistId, addedCount: videosToAdd.length },
            }),
        );

        if (videosToAdd.length > 0) {
            const countLabel =
                videosToAdd.length === 1 ? '1 new video' : `${videosToAdd.length} new videos`;
            const openTarget = onOpenPlaylist ?? ((id: string) => navigateHandler?.(`/playlist/${id}`));
            showActionToast({
                title: `${countLabel} added to ${playlist.title}`,
                actionLabel: 'Open',
                onAction: () => openTarget(playlistId),
            });
        } else if (manual) {
            showSuccessToast('Playlist is up to date', playlist.title);
        }

        return { ok: true, addedCount: videosToAdd.length };
    } catch (err) {
        if (err instanceof ApiHttpError && err.status === 429) {
            setQuotaCooldown(Date.now());
            if (manual) {
                showErrorToast(
                    'YouTube quota reached',
                    'Sync is paused temporarily. Please try again later.',
                );
            }
            return { ok: false, addedCount: 0, quotaExceeded: true, error: err.message };
        }

        if (err instanceof ApiHttpError && err.status === 404) {
            await updatePlaylistSyncSettings(playlistId, {
                autoSync: false,
                unavailable: true,
            });
            if (manual) {
                showErrorToast(
                    'Playlist unavailable',
                    'This playlist appears to be private or deleted on YouTube. Local videos were kept.',
                );
            }
            window.dispatchEvent(
                new CustomEvent(PLAYLIST_SYNCED_EVENT, { detail: { playlistId, addedCount: 0 } }),
            );
            return { ok: false, addedCount: 0, unavailable: true, error: err.message };
        }

        const prevFailures = failureMap.get(playlistId)?.count ?? 0;
        const nextCount = prevFailures + 1;
        failureMap.set(playlistId, {
            count: nextCount,
            backoffUntilMs: Date.now() + computeBackoffDelayMs(nextCount),
        });

        const msg = err instanceof Error ? err.message : 'Failed to sync playlist';
        if (manual) {
            showErrorToast('Sync failed', msg);
        }
        return { ok: false, addedCount: 0, error: msg };
    }
}

export async function runDuePlaylistSyncs(): Promise<void> {
    if (isSyncBatchRunning) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const nowMs = Date.now();
    if (readQuotaCooldownUntil() > nowMs) return;

    isSyncBatchRunning = true;
    try {
        await withTabLock('playlist-auto-sync', async () => {
            const playlists = await getPlaylists();
            const due = playlists.filter((p) => {
                const backoffUntil = failureMap.get(p.id)?.backoffUntilMs ?? 0;
                return isPlaylistDueForSync(p, Date.now(), backoffUntil);
            });

            for (let i = 0; i < due.length; i++) {
                const pl = due[i];
                if (!pl) continue;
                if (typeof navigator !== 'undefined' && navigator.onLine === false) break;

                const result = await syncPlaylistById(pl.id, { manual: false });
                if (result.quotaExceeded) break;

                if (i < due.length - 1) {
                    await sleep(400);
                }
            }
        });
    } finally {
        isSyncBatchRunning = false;
    }
}

export function initializePlaylistAutoSync(navigate?: (path: string) => void): () => void {
    if (navigate) navigateHandler = navigate;
    if (isInitialized) return () => undefined;
    isInitialized = true;

    // Show one-time toast if v10 upgrade enabled auto-sync on existing playlists
    if (safeGetStorage(AUTOSYNC_UPGRADED_TOAST_KEY) === 'pending') {
        safeSetStorage(AUTOSYNC_UPGRADED_TOAST_KEY, 'shown');
        showSuccessToast(
            'Auto-sync is now on for your playlists',
            'You can turn it off per playlist.',
        );
    }

    const triggerIfVisible = () => {
        if (document.visibilityState === 'visible') {
            void runDuePlaylistSyncs();
        }
    };
    const onOnline = () => {
        void runDuePlaylistSyncs();
    };

    document.addEventListener('visibilitychange', triggerIfVisible);
    window.addEventListener('online', onOnline);

    // Run initial due check after first paint on idle; skip during active player startup
    const runStartupSync = () => {
        if (isPlaybackActive() || window.location.pathname.startsWith('/watch/')) return;
        void runDuePlaylistSyncs();
    };
    let startupIdleId: number | null = null;
    let startupTimer: number | null = null;
    if (typeof window.requestIdleCallback === 'function') {
        startupIdleId = window.requestIdleCallback(runStartupSync, { timeout: 4000 });
    } else {
        startupTimer = window.setTimeout(runStartupSync, 2500);
    }

    return () => {
        if (startupIdleId !== null && typeof window.cancelIdleCallback === 'function') {
            window.cancelIdleCallback(startupIdleId);
        }
        if (startupTimer !== null) {
            window.clearTimeout(startupTimer);
        }
        document.removeEventListener('visibilitychange', triggerIfVisible);
        window.removeEventListener('online', onOnline);
        isInitialized = false;
    };
}
