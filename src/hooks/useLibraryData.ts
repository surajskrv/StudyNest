import { useState, useEffect, useCallback } from 'react';
import {
    getVideos,
    getPlaylists,
    getLatestActivityByVideo,
    toggleVideoFavorite,
    toggleVideoWatched,
    updateVideoTag,
    deleteVideo,
    togglePlaylistFavorite,
    togglePlaylistWatched,
    deletePlaylistWithVideos,
    deletePlaylistKeepVideos,
    type Video,
    type VideoTag,
    type Playlist,
} from '../db/db';
import {
    getPendingDeleteIds,
    schedulePendingDelete,
    subscribePendingDeletes,
    undoPendingDelete,
} from '../services/pendingDeletes';
import { PLAYLIST_SYNCED_EVENT } from '../services/playlistAutoSync';
import { subscribeCrossTabDbChange } from '../services/crossTab';
import { showErrorToast, showSuccessToast, showUndoToast } from '../utils/toast';
import { safeSetStorage } from '../utils/storage';

export const KNOWN_LIBRARY_ITEMS_KEY = 'studynest_known_has_items';

export interface LibraryActions {
    toggleVideoFavorite: (videoId: string) => Promise<void>;
    toggleVideoWatched: (videoId: string) => Promise<void>;
    updateVideoTag: (videoId: string, tag: VideoTag) => Promise<void>;
    deleteVideo: (videoId: string, title: string) => Promise<void>;
    togglePlaylistFavorite: (playlistId: string) => Promise<void>;
    togglePlaylistWatched: (playlistId: string) => Promise<void>;
    deletePlaylist: (
        playlistId: string,
        title: string,
        mode?: 'all' | 'keep_videos',
    ) => Promise<void>;
}

export function useLibraryData() {
    const [videos, setVideos] = useState<Video[]>([]);
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [latestActivityByVideo, setLatestActivityByVideo] = useState<Record<string, number>>({});
    const [isLoading, setIsLoading] = useState(true);

    const loadData = useCallback(async () => {
        try {
            const [allVideos, allPlaylists, latestActivity] = await Promise.all([
                getVideos(),
                getPlaylists(),
                getLatestActivityByVideo(),
            ]);
            const pendingVideos = getPendingDeleteIds('video');
            const pendingPlaylists = getPendingDeleteIds('playlist');
            const filteredVideos = allVideos.filter((v) => !pendingVideos.has(v.id));
            const filteredPlaylists = allPlaylists.filter((p) => !pendingPlaylists.has(p.id));
            setVideos(filteredVideos);
            setPlaylists(filteredPlaylists);
            setLatestActivityByVideo(latestActivity);
            safeSetStorage(
                KNOWN_LIBRARY_ITEMS_KEY,
                filteredVideos.length > 0 || filteredPlaylists.length > 0 ? '1' : '0',
            );
            setIsLoading(false);
        } catch (err) {
            console.error('Failed to load library data:', err);
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        void Promise.all([getVideos(), getPlaylists(), getLatestActivityByVideo()])
            .then(([allVideos, allPlaylists, latestActivity]) => {
                if (cancelled) return;
                const pendingVideos = getPendingDeleteIds('video');
                const pendingPlaylists = getPendingDeleteIds('playlist');
                const filteredVideos = allVideos.filter((v) => !pendingVideos.has(v.id));
                const filteredPlaylists = allPlaylists.filter((p) => !pendingPlaylists.has(p.id));
                setVideos(filteredVideos);
                setPlaylists(filteredPlaylists);
                setLatestActivityByVideo(latestActivity);
                safeSetStorage(
                    KNOWN_LIBRARY_ITEMS_KEY,
                    filteredVideos.length > 0 || filteredPlaylists.length > 0 ? '1' : '0',
                );
                setIsLoading(false);
            })
            .catch((err) => {
                console.error('Failed to load library data:', err);
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const handlePlaylistSynced = () => {
            void loadData();
        };
        window.addEventListener(PLAYLIST_SYNCED_EVENT, handlePlaylistSynced);
        return () => window.removeEventListener(PLAYLIST_SYNCED_EVENT, handlePlaylistSynced);
    }, [loadData]);

    useEffect(() => {
        return subscribeCrossTabDbChange(() => {
            void loadData();
        });
    }, [loadData]);

    useEffect(() => {
        return subscribePendingDeletes(() => {
            const pendingVideos = getPendingDeleteIds('video');
            const pendingPlaylists = getPendingDeleteIds('playlist');
            if (pendingVideos.size > 0) {
                setVideos((prev) => prev.filter((v) => !pendingVideos.has(v.id)));
            }
            if (pendingPlaylists.size > 0) {
                setPlaylists((prev) => prev.filter((p) => !pendingPlaylists.has(p.id)));
            }
        });
    }, []);

    const handleToggleVideoFavorite = useCallback(async (videoId: string) => {
        let previousValue: boolean | undefined;
        setVideos((prev) =>
            prev.map((v) => {
                if (v.id !== videoId) return v;
                previousValue = v.favorite;
                return { ...v, favorite: !v.favorite };
            }),
        );
        try {
            await toggleVideoFavorite(videoId);
        } catch (err) {
            if (previousValue !== undefined) {
                const rollback = previousValue;
                setVideos((prev) =>
                    prev.map((v) => (v.id === videoId ? { ...v, favorite: rollback } : v)),
                );
            }
            showErrorToast(
                'Could not update favorite',
                err instanceof Error ? err.message : 'Please try again.',
            );
        }
    }, []);

    const handleToggleVideoWatched = useCallback(async (videoId: string) => {
        let previousValue: boolean | undefined;
        setVideos((prev) =>
            prev.map((v) => {
                if (v.id !== videoId) return v;
                previousValue = v.watched;
                return { ...v, watched: !v.watched };
            }),
        );
        try {
            await toggleVideoWatched(videoId);
        } catch (err) {
            if (previousValue !== undefined) {
                const rollback = previousValue;
                setVideos((prev) =>
                    prev.map((v) => (v.id === videoId ? { ...v, watched: rollback } : v)),
                );
            }
            showErrorToast(
                'Could not update watched status',
                err instanceof Error ? err.message : 'Please try again.',
            );
        }
    }, []);

    const handleUpdateVideoTag = useCallback(async (videoId: string, tag: VideoTag) => {
        let previousTag: VideoTag | undefined;
        setVideos((prev) =>
            prev.map((v) => {
                if (v.id !== videoId) return v;
                previousTag = v.tag;
                return { ...v, tag };
            }),
        );
        try {
            await updateVideoTag(videoId, tag);
        } catch (err) {
            if (previousTag !== undefined) {
                const rollback = previousTag;
                setVideos((prev) =>
                    prev.map((v) => (v.id === videoId ? { ...v, tag: rollback } : v)),
                );
            }
            showErrorToast(
                'Could not update subject tag',
                err instanceof Error ? err.message : 'Please try again.',
            );
        }
    }, []);

    const handleDeleteVideo = useCallback(async (videoId: string, title: string) => {
        let deletedVideo: Video | undefined;
        let deletedIndex = -1;
        setVideos((prev) => {
            deletedIndex = prev.findIndex((v) => v.id === videoId);
            if (deletedIndex === -1) return prev;
            deletedVideo = prev[deletedIndex];
            return prev.filter((v) => v.id !== videoId);
        });

        const restoreVideo = () => {
            if (!deletedVideo) return;
            const restore = deletedVideo;
            const idx = deletedIndex;
            setVideos((prev) => {
                if (prev.some((v) => v.id === restore.id)) return prev;
                const next = [...prev];
                next.splice(Math.min(Math.max(0, idx), next.length), 0, restore);
                return next;
            });
        };

        const key = schedulePendingDelete({
            kind: 'video',
            id: videoId,
            delayMs: 6000,
            commit: () => deleteVideo(videoId),
            onUndo: restoreVideo,
            onError: (err) => {
                showErrorToast(
                    'Failed to delete video',
                    err instanceof Error ? err.message : 'Please try again.',
                );
            },
        });

        showUndoToast({
            title: `Removed "${title}"`,
            durationMs: 6000,
            onUndo: () => {
                undoPendingDelete(key);
            },
        });
    }, []);

    const handleTogglePlaylistFavorite = useCallback(async (playlistId: string) => {
        let previousValue: boolean | undefined;
        setPlaylists((prev) =>
            prev.map((p) => {
                if (p.id !== playlistId) return p;
                previousValue = p.favorite;
                return { ...p, favorite: !p.favorite };
            }),
        );
        try {
            await togglePlaylistFavorite(playlistId);
        } catch (err) {
            if (previousValue !== undefined) {
                const rollback = previousValue;
                setPlaylists((prev) =>
                    prev.map((p) => (p.id === playlistId ? { ...p, favorite: rollback } : p)),
                );
            }
            showErrorToast(
                'Could not update favorite',
                err instanceof Error ? err.message : 'Please try again.',
            );
        }
    }, []);

    const handleTogglePlaylistWatched = useCallback(async (playlistId: string) => {
        let previousValue: boolean | undefined;
        setPlaylists((prev) =>
            prev.map((p) => {
                if (p.id !== playlistId) return p;
                previousValue = p.watched;
                return { ...p, watched: !p.watched };
            }),
        );
        try {
            await togglePlaylistWatched(playlistId);
        } catch (err) {
            if (previousValue !== undefined) {
                const rollback = previousValue;
                setPlaylists((prev) =>
                    prev.map((p) => (p.id === playlistId ? { ...p, watched: rollback } : p)),
                );
            }
            showErrorToast(
                'Could not update watched status',
                err instanceof Error ? err.message : 'Please try again.',
            );
        }
    }, []);

    const handleDeletePlaylist = useCallback(
        async (
            playlistId: string,
            title: string,
            mode: 'all' | 'keep_videos' = 'all',
        ) => {
            let deletedPlaylist: Playlist | undefined;
            let deletedIndex = -1;
            let deletedVideos: Video[] = [];

            if (mode === 'keep_videos') {
                setPlaylists((prev) => {
                    deletedIndex = prev.findIndex((p) => p.id === playlistId);
                    if (deletedIndex === -1) return prev;
                    deletedPlaylist = prev[deletedIndex];
                    return prev.filter((p) => p.id !== playlistId);
                });
                setVideos((prev) =>
                    prev.map((v) =>
                        v.playlistId === playlistId
                            ? { ...v, sourceType: 'manual', playlistId: null }
                            : v,
                    ),
                );
                try {
                    await deletePlaylistKeepVideos(playlistId);
                    showSuccessToast('Removed playlist', `Kept videos from "${title}" as standalone`);
                } catch (err) {
                    void loadData();
                    showErrorToast(
                        'Failed to update playlist',
                        err instanceof Error ? err.message : 'Please try again.',
                    );
                }
                return;
            }

            setPlaylists((prev) => {
                deletedIndex = prev.findIndex((p) => p.id === playlistId);
                if (deletedIndex === -1) return prev;
                deletedPlaylist = prev[deletedIndex];
                return prev.filter((p) => p.id !== playlistId);
            });
            setVideos((prev) => {
                deletedVideos = prev.filter((v) => v.playlistId === playlistId);
                return prev.filter((v) => v.playlistId !== playlistId);
            });

            const restorePlaylist = () => {
                if (deletedPlaylist) {
                    const restore = deletedPlaylist;
                    const idx = deletedIndex;
                    setPlaylists((prev) => {
                        if (prev.some((p) => p.id === restore.id)) return prev;
                        const next = [...prev];
                        next.splice(Math.min(Math.max(0, idx), next.length), 0, restore);
                        return next;
                    });
                }
                if (deletedVideos.length > 0) {
                    const restoreVideos = deletedVideos;
                    setVideos((prev) => {
                        const existingIds = new Set(prev.map((v) => v.id));
                        const missing = restoreVideos.filter((v) => !existingIds.has(v.id));
                        return missing.length > 0 ? [...prev, ...missing] : prev;
                    });
                }
            };

            const key = schedulePendingDelete({
                kind: 'playlist',
                id: playlistId,
                delayMs: 10000,
                commit: () => deletePlaylistWithVideos(playlistId),
                onUndo: restorePlaylist,
                onError: (err) => {
                    showErrorToast(
                        'Failed to delete playlist',
                        err instanceof Error ? err.message : 'Please try again.',
                    );
                },
            });

            showUndoToast({
                title: `Removed "${title}"`,
                durationMs: 10000,
                onUndo: () => {
                    undoPendingDelete(key);
                },
            });
        },
        [loadData],
    );

    const actions: LibraryActions = {
        toggleVideoFavorite: handleToggleVideoFavorite,
        toggleVideoWatched: handleToggleVideoWatched,
        updateVideoTag: handleUpdateVideoTag,
        deleteVideo: handleDeleteVideo,
        togglePlaylistFavorite: handleTogglePlaylistFavorite,
        togglePlaylistWatched: handleTogglePlaylistWatched,
        deletePlaylist: handleDeletePlaylist,
    };

    return {
        videos,
        playlists,
        latestActivityByVideo,
        isLoading,
        loadData,
        actions,
    };
}
