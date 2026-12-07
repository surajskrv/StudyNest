import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import { Box, Button, Flex, Heading, Text, SimpleGrid } from '@chakra-ui/react';
import { ArrowLeft, CheckCheck, Eye, EyeOff, FolderX, ListVideo, Plus } from 'lucide-react';
import {
    db,
    getPlaylistById,
    getVideosByPlaylist,
    deletePlaylistKeepVideos,
    deletePlaylistWithVideos,
    deleteVideo,
    togglePlaylistFavorite,
    togglePlaylistWatched,
    toggleVideoFavorite,
    toggleVideoWatched,
    updatePlaylistSyncSettings,
    updateVideoTag,
    type Playlist,
    type Video,
    type VideoTag,
} from '../db/db';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { PLAYLIST_SYNCED_EVENT, syncPlaylistById } from '../services/playlistAutoSync';
import {
    getPendingDeleteIds,
    schedulePendingDelete,
    subscribePendingDeletes,
    undoPendingDelete,
} from '../services/pendingDeletes';
import { showErrorToast, showSuccessToast, showUndoToast } from '../utils/toast';
import { VideoCard } from '../features/library/VideoCard';
import { SkeletonCard } from '../features/library/SkeletonCard';
import { PlaylistHeader } from '../features/library/PlaylistHeader';
import { PlaylistDeleteDialog } from '../features/library/PlaylistDeleteDialog';
import { VirtualizedGrid } from '../components/ui/VirtualizedGrid';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { CompactErrorFallback, ErrorBoundary } from '../components/ErrorBoundary';
import { importPlaylist } from '../services/youtube';
import { subscribeCrossTabDbChange } from '../services/crossTab';

export function PlaylistPage() {
    const { playlistId } = useParams<{ playlistId: string }>();
    const navigate = useNavigate();
    const [playlist, setPlaylist] = useState<Playlist | null>(null);
    const [videos, setVideos] = useState<Video[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [hideWatched, setHideWatched] = useState(false);
    const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
    const [bulkUpdating, setBulkUpdating] = useState(false);
    const [isDeletePlaylistOpen, setIsDeletePlaylistOpen] = useState(false);
    const [isDeletingPlaylist, setIsDeletingPlaylist] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isImportingMissing, setIsImportingMissing] = useState(false);
    const isOnline = useOnlineStatus();

    const loadData = useCallback(async () => {
        if (!playlistId) return;
        const [pl, vids] = await Promise.all([
            getPlaylistById(playlistId),
            getVideosByPlaylist(playlistId),
        ]);
        const pendingVideos = getPendingDeleteIds('video');
        setPlaylist(pl ?? null);
        setVideos(vids.filter((v) => !pendingVideos.has(v.id)));
        setIsLoading(false);
    }, [playlistId]);

    useEffect(() => {
        if (!playlistId) return;
        let cancelled = false;
        void Promise.all([
            getPlaylistById(playlistId),
            getVideosByPlaylist(playlistId),
        ]).then(([pl, vids]) => {
            if (cancelled) return;
            const pendingVideos = getPendingDeleteIds('video');
            setPlaylist(pl ?? null);
            setVideos(vids.filter((v) => !pendingVideos.has(v.id)));
            setIsLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [playlistId]);

    useEffect(() => {
        return subscribePendingDeletes(() => {
            const pendingVideos = getPendingDeleteIds('video');
            if (pendingVideos.size > 0) {
                setVideos((prev) => prev.filter((v) => !pendingVideos.has(v.id)));
            }
        });
    }, []);

    useEffect(() => {
        const handleSynced = (e: Event) => {
            const detail = (e as CustomEvent<{ playlistId?: string }>).detail;
            if (!detail?.playlistId || detail.playlistId === playlistId) {
                void loadData();
            }
        };
        window.addEventListener(PLAYLIST_SYNCED_EVENT, handleSynced);
        return () => window.removeEventListener(PLAYLIST_SYNCED_EVENT, handleSynced);
    }, [playlistId, loadData]);

    useEffect(() => {
        return subscribeCrossTabDbChange(() => {
            void loadData();
        });
    }, [loadData]);

    const sortedVideos = useMemo(() => {
        return [...videos].sort((a, b) => a.sortOrder - b.sortOrder);
    }, [videos]);

    const resumeVideoId = useMemo(() => {
        const byOrder = [...videos].sort((a, b) => a.sortOrder - b.sortOrder);
        return (
            byOrder.find((v) => !v.watched && (v.lastPositionSeconds ?? 0) > 0)?.id ??
            byOrder.find((v) => !v.watched)?.id ??
            byOrder[0]?.id
        );
    }, [videos]);

    const visibleVideos = useMemo(
        () => (hideWatched ? sortedVideos.filter((v) => !v.watched) : sortedVideos),
        [sortedVideos, hideWatched],
    );

    const watchedCount = useMemo(() => videos.filter((v) => v.watched).length, [videos]);

    const handleSyncNow = async () => {
        if (!playlistId || isSyncing || !isOnline) return;
        setIsSyncing(true);
        try {
            await syncPlaylistById(playlistId, {
                manual: true,
                onOpenPlaylist: (id) => navigate(`/playlist/${id}`),
            });
            await loadData();
        } finally {
            setIsSyncing(false);
        }
    };

    const handleUpdateAutoSync = async (autoSync: boolean, syncIntervalMinutes: number) => {
        if (!playlistId) return;
        setPlaylist((prev) =>
            prev ? { ...prev, autoSync, syncIntervalMinutes } : prev,
        );
        await updatePlaylistSyncSettings(playlistId, { autoSync, syncIntervalMinutes });
    };

    const handleDeleteAll = async () => {
        if (!playlistId || !playlist) return;
        setIsDeletingPlaylist(true);
        try {
            await deletePlaylistWithVideos(playlistId);
            setIsDeletePlaylistOpen(false);
            showSuccessToast('Removed from library', playlist.title);
            navigate('/');
        } catch {
            showErrorToast('Failed to delete playlist');
        } finally {
            setIsDeletingPlaylist(false);
        }
    };

    const handleDeleteKeepVideos = async () => {
        if (!playlistId || !playlist) return;
        setIsDeletingPlaylist(true);
        try {
            await deletePlaylistKeepVideos(playlistId);
            setIsDeletePlaylistOpen(false);
            showSuccessToast('Removed playlist', `Kept videos from "${playlist.title}" as standalone`);
            navigate('/');
        } catch {
            showErrorToast('Failed to remove playlist');
        } finally {
            setIsDeletingPlaylist(false);
        }
    };

    const handleToggleFavorite = async () => {
        if (!playlistId) return;
        await togglePlaylistFavorite(playlistId);
        void loadData();
    };

    const handleToggleWatched = async () => {
        if (!playlistId) return;
        await togglePlaylistWatched(playlistId);
        void loadData();
    };

    const handleToggleVideoFavorite = useCallback(async (id: string) => {
        let prevVal: boolean | undefined;
        setVideos((prev) =>
            prev.map((v) => {
                if (v.id !== id) return v;
                prevVal = v.favorite;
                return { ...v, favorite: !v.favorite };
            }),
        );
        try {
            await toggleVideoFavorite(id);
        } catch {
            if (prevVal !== undefined) {
                const rollback = prevVal;
                setVideos((prev) =>
                    prev.map((v) => (v.id === id ? { ...v, favorite: rollback } : v)),
                );
            }
            showErrorToast('Could not update favorite');
        }
    }, []);

    const handleToggleVideoWatched = useCallback(async (id: string) => {
        let prevVal: boolean | undefined;
        setVideos((prev) =>
            prev.map((v) => {
                if (v.id !== id) return v;
                prevVal = v.watched;
                return { ...v, watched: !v.watched };
            }),
        );
        try {
            await toggleVideoWatched(id);
        } catch {
            if (prevVal !== undefined) {
                const rollback = prevVal;
                setVideos((prev) =>
                    prev.map((v) => (v.id === id ? { ...v, watched: rollback } : v)),
                );
            }
            showErrorToast('Could not update watched status');
        }
    }, []);

    const handleUpdateVideoTag = useCallback(async (id: string, tag: VideoTag) => {
        let prevTag: VideoTag | undefined;
        setVideos((prev) =>
            prev.map((v) => {
                if (v.id !== id) return v;
                prevTag = v.tag;
                return { ...v, tag };
            }),
        );
        try {
            await updateVideoTag(id, tag);
        } catch {
            if (prevTag !== undefined) {
                const rollback = prevTag;
                setVideos((prev) =>
                    prev.map((v) => (v.id === id ? { ...v, tag: rollback } : v)),
                );
            }
            showErrorToast('Could not update subject tag');
        }
    }, []);

    const handleMarkAllWatched = useCallback(async () => {
        if (!playlistId) return;
        setBulkUpdating(true);
        try {
            await db.videos.where('playlistId').equals(playlistId).modify({ watched: true });
            setVideos((prev) => prev.map((v) => ({ ...v, watched: true })));
            setConfirmBulkOpen(false);
            showSuccessToast('All videos marked as watched');
        } catch {
            showErrorToast('Failed to mark all videos watched');
        } finally {
            setBulkUpdating(false);
        }
    }, [playlistId]);

    const handleDeleteVideo = useCallback(async (id: string, title: string) => {
        let deleted: Video | undefined;
        let idx = -1;
        setVideos((prev) => {
            idx = prev.findIndex((v) => v.id === id);
            if (idx === -1) return prev;
            deleted = prev[idx];
            return prev.filter((v) => v.id !== id);
        });

        const restore = () => {
            if (!deleted) return;
            const restoreVideo = deleted;
            setVideos((prev) => {
                if (prev.some((v) => v.id === restoreVideo.id)) return prev;
                const next = [...prev];
                next.splice(Math.min(Math.max(0, idx), next.length), 0, restoreVideo);
                return next;
            });
        };

        const key = schedulePendingDelete({
            kind: 'video',
            id,
            delayMs: 6000,
            commit: () => deleteVideo(id),
            onUndo: restore,
            onError: () => {
                showErrorToast('Failed to delete video');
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

    if (isLoading) {
        return (
            <Box w="100%" py={{ base: 4, md: 6 }} px={{ base: 3, md: 6 }}>
                <Box maxW="1280px" mx="auto">
                    <Box mb={3}>
                        <Flex align="center" gap={1} color="var(--text-muted)">
                            <ArrowLeft size={16} />
                            <Text fontSize="sm">Library</Text>
                        </Flex>
                    </Box>
                    <Box
                        h={{ base: '220px', md: '168px' }}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="xl"
                        mb={6}
                        opacity={0.6}
                    />
                    <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} gap={{ base: 3, md: 4 }}>
                        {Array.from({ length: 8 }).map((_, i) => (
                            <SkeletonCard key={i} />
                        ))}
                    </SimpleGrid>
                </Box>
            </Box>
        );
    }

    if (!playlist) {
        const canImportPlaylist = Boolean(
            playlistId && /^(PL|OL|UU|FL)[a-zA-Z0-9_-]{10,}$/.test(playlistId),
        );
        const handleImportMissing = async () => {
            if (!playlistId || !isOnline || isImportingMissing) return;
            setIsImportingMissing(true);
            try {
                await importPlaylist(`https://www.youtube.com/playlist?list=${playlistId}`);
                await loadData();
                showSuccessToast('Playlist added to library');
            } catch (err) {
                showErrorToast(
                    'Could not import playlist',
                    err instanceof Error ? err.message : undefined,
                );
            } finally {
                setIsImportingMissing(false);
            }
        };

        return (
            <Box w="100%" py={10} px={{ base: 3, md: 6 }}>
                <Box
                    maxW="460px"
                    mx="auto"
                    p={6}
                    bg="var(--bg-secondary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    borderRadius="xl"
                    textAlign="center"
                >
                    <Flex
                        w="48px"
                        h="48px"
                        mx="auto"
                        mb={4}
                        borderRadius="full"
                        bg="var(--bg-tertiary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        align="center"
                        justify="center"
                        color="var(--text-secondary)"
                    >
                        <FolderX size={22} aria-hidden="true" />
                    </Flex>
                    <Heading size="md" color="var(--text-primary)" mb={2}>
                        This playlist isn&apos;t in your library
                    </Heading>
                    <Text fontSize="sm" color="var(--text-secondary)" mb={5}>
                        It may have been removed or not yet imported to this device.
                    </Text>
                    <Flex gap={2.5} justify="center" wrap="wrap">
                        {canImportPlaylist && (
                            <Button
                                size="sm"
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                disabled={!isOnline || isImportingMissing}
                                loading={isImportingMissing}
                                title={
                                    isOnline
                                        ? 'Import this playlist from YouTube'
                                        : 'Connect to the internet to import this playlist'
                                }
                                onClick={() => void handleImportMissing()}
                                px={4}
                                gap={1.5}
                            >
                                <Plus size={14} />
                                Add to library
                            </Button>
                        )}
                        <RouterLink to="/">
                            <Button
                                size="sm"
                                variant={canImportPlaylist ? 'outline' : 'solid'}
                                bg={canImportPlaylist ? undefined : 'var(--accent)'}
                                color={canImportPlaylist ? 'var(--text-primary)' : 'var(--bg-primary)'}
                                borderColor="var(--border-color)"
                                _hover={{ bg: canImportPlaylist ? 'var(--bg-hover)' : 'var(--accent-hover)' }}
                                px={4}
                            >
                                Go to Library
                            </Button>
                        </RouterLink>
                        <Button
                            size="sm"
                            variant="ghost"
                            color="var(--text-secondary)"
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            onClick={() => navigate(-1)}
                            px={3}
                        >
                            Go back
                        </Button>
                    </Flex>
                </Box>
            </Box>
        );
    }

    return (
        <Box w="100%" py={{ base: 4, md: 6 }} px={{ base: 3, md: 6 }}>
            <Box maxW="1280px" mx="auto">
                <Box mb={3}>
                    <RouterLink to="/">
                        <Flex
                            align="center"
                            gap={1}
                            color="var(--text-secondary)"
                            _hover={{ color: 'var(--text-primary)' }}
                            w="fit-content"
                        >
                            <ArrowLeft size={16} />
                            <Text fontSize="sm">Library</Text>
                        </Flex>
                    </RouterLink>
                </Box>

                <PlaylistHeader
                    playlist={playlist}
                    videos={videos}
                    nextVideoId={resumeVideoId}
                    isOnline={isOnline}
                    isSyncing={isSyncing}
                    onPlayNext={(id) => navigate(`/watch/${id}`)}
                    onToggleFavorite={() => void handleToggleFavorite()}
                    onToggleWatched={() => void handleToggleWatched()}
                    onDelete={() => setIsDeletePlaylistOpen(true)}
                    onSyncNow={() => void handleSyncNow()}
                    onUpdateAutoSync={(auto, mins) => void handleUpdateAutoSync(auto, mins)}
                />

                {videos.length > 0 && (
                    <Flex align="center" justify="space-between" mb={4} gap={2} wrap="wrap">
                        <Text fontSize="xs" color="var(--text-muted)">
                            Showing {visibleVideos.length} of {videos.length} lectures
                        </Text>
                        <Flex gap={2}>
                            {watchedCount > 0 && (
                                <Button
                                    size="xs"
                                    variant="outline"
                                    bg="var(--bg-secondary)"
                                    borderColor="var(--border-color)"
                                    color="var(--text-secondary)"
                                    _hover={{
                                        bg: 'var(--bg-hover)',
                                        color: 'var(--text-primary)',
                                    }}
                                    onClick={() => setHideWatched((prev) => !prev)}
                                    px={3}
                                    gap={1.5}
                                >
                                    {hideWatched ? <Eye size={13} /> : <EyeOff size={13} />}
                                    {hideWatched ? `Show watched (${watchedCount})` : 'Hide watched'}
                                </Button>
                            )}
                            {watchedCount < videos.length && (
                                <Button
                                    size="xs"
                                    variant="outline"
                                    bg="var(--bg-secondary)"
                                    borderColor="var(--border-color)"
                                    color="var(--text-secondary)"
                                    _hover={{
                                        bg: 'var(--bg-hover)',
                                        color: 'var(--text-primary)',
                                    }}
                                    onClick={() => setConfirmBulkOpen(true)}
                                    px={3}
                                    gap={1.5}
                                >
                                    <CheckCheck size={13} />
                                    Mark all watched
                                </Button>
                            )}
                        </Flex>
                    </Flex>
                )}

                {visibleVideos.length === 0 ? (
                    <Flex
                        direction="column"
                        align="center"
                        justify="center"
                        py={12}
                        px={4}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="xl"
                        textAlign="center"
                        gap={3}
                    >
                        <Flex
                            align="center"
                            justify="center"
                            w={12}
                            h={12}
                            borderRadius="full"
                            bg="var(--bg-tertiary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            color="var(--text-secondary)"
                        >
                            <ListVideo size={22} />
                        </Flex>
                        <Text color="var(--text-primary)" fontSize="md" fontWeight="600">
                            {videos.length > 0 && hideWatched
                                ? 'All lectures in this playlist are watched'
                                : 'This playlist has no videos'}
                        </Text>
                        <Text color="var(--text-secondary)" fontSize="sm" maxW="400px">
                            {videos.length > 0 && hideWatched
                                ? 'Show watched lectures to review or rewatch completed videos.'
                                : 'All videos were removed or none could be imported.'}
                        </Text>
                        {videos.length > 0 && hideWatched ? (
                            <Button
                                type="button"
                                size="xs"
                                variant="outline"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                                onClick={() => setHideWatched(false)}
                                px={3.5}
                                gap={1.5}
                            >
                                <Eye size={13} />
                                Show watched ({watchedCount})
                            </Button>
                        ) : (
                            <RouterLink to="/">
                                <Button
                                    type="button"
                                    size="xs"
                                    bg="var(--accent)"
                                    color="var(--bg-primary)"
                                    _hover={{ bg: 'var(--accent-hover)' }}
                                    px={4}
                                >
                                    Back to Library
                                </Button>
                            </RouterLink>
                        )}
                    </Flex>
                ) : (
                    <VirtualizedGrid
                        items={visibleVideos}
                        getItemKey={(video) => video.id}
                        ariaLabel="Playlist videos"
                        renderItem={(video) => (
                            <ErrorBoundary
                                resetKeys={[video.id]}
                                fallback={({ reset }) => (
                                    <CompactErrorFallback
                                        label="This card couldn't be displayed"
                                        onRetry={reset}
                                    />
                                )}
                            >
                                <VideoCard
                                    video={video}
                                    onUpdate={() => void loadData()}
                                    onToggleFavorite={handleToggleVideoFavorite}
                                    onToggleWatched={handleToggleVideoWatched}
                                    onUpdateTag={handleUpdateVideoTag}
                                    onDelete={handleDeleteVideo}
                                />
                            </ErrorBoundary>
                        )}
                    />
                )}
            </Box>

            <PlaylistDeleteDialog
                open={isDeletePlaylistOpen}
                playlistId={playlist.id}
                playlistTitle={playlist.title}
                isLoading={isDeletingPlaylist}
                onDeleteAll={handleDeleteAll}
                onKeepVideos={handleDeleteKeepVideos}
                onCancel={() => setIsDeletePlaylistOpen(false)}
            />

            <ConfirmDialog
                open={confirmBulkOpen}
                title="Mark all lectures watched?"
                description={`This will mark all ${videos.length} lectures in "${playlist.title}" as watched.`}
                confirmLabel="Mark all watched"
                isLoading={bulkUpdating}
                onConfirm={handleMarkAllWatched}
                onCancel={() => setConfirmBulkOpen(false)}
            />
        </Box>
    );
}
