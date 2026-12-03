import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import { Box, Flex, Text, SimpleGrid } from '@chakra-ui/react';
import { ArrowLeft } from 'lucide-react';
import {
    getPlaylistById,
    getVideosByPlaylist,
    deletePlaylistWithVideos,
    deleteVideo,
    togglePlaylistFavorite,
    togglePlaylistWatched,
    toggleVideoFavorite,
    toggleVideoWatched,
    type Playlist,
    type Video,
} from '../db/db';
import { showErrorToast, showSuccessToast } from '../utils/toast';
import { VideoCard } from '../features/library/VideoCard';
import { SkeletonCard } from '../features/library/SkeletonCard';
import { PlaylistHeader } from '../features/library/PlaylistHeader';
import { VirtualizedGrid } from '../components/ui/VirtualizedGrid';

export function PlaylistPage() {
    const { playlistId } = useParams<{ playlistId: string }>();
    const navigate = useNavigate();
    const [playlist, setPlaylist] = useState<Playlist | null>(null);
    const [videos, setVideos] = useState<Video[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const loadData = useCallback(async () => {
        if (!playlistId) return;
        const [pl, vids] = await Promise.all([
            getPlaylistById(playlistId),
            getVideosByPlaylist(playlistId),
        ]);
        setPlaylist(pl ?? null);
        setVideos(vids);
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
            setPlaylist(pl ?? null);
            setVideos(vids);
            setIsLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [playlistId]);

    const sortedVideos = useMemo(() => {
        return [...videos].sort((a, b) => {
            if (a.watched !== b.watched) return a.watched ? 1 : -1;
            return a.sortOrder - b.sortOrder;
        });
    }, [videos]);

    const handleDelete = async () => {
        if (!playlistId) return;
        await deletePlaylistWithVideos(playlistId);
        navigate('/');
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

    const handleDeleteVideo = useCallback(async (id: string, title: string) => {
        let deleted: Video | undefined;
        let idx = -1;
        setVideos((prev) => {
            idx = prev.findIndex((v) => v.id === id);
            if (idx === -1) return prev;
            deleted = prev[idx];
            return prev.filter((v) => v.id !== id);
        });
        showSuccessToast('Removed from library', title);
        try {
            await deleteVideo(id);
        } catch {
            if (deleted) {
                const restore = deleted;
                setVideos((prev) => {
                    if (prev.some((v) => v.id === restore.id)) return prev;
                    const next = [...prev];
                    next.splice(Math.min(idx, next.length), 0, restore);
                    return next;
                });
            }
            showErrorToast('Failed to delete video');
        }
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
        return (
            <Box w="100%" py={8} px={{ base: 3, md: 6 }}>
                <Box maxW="1280px" mx="auto">
                    <Text color="var(--text-muted)">Playlist not found.</Text>
                    <RouterLink to="/">
                        <Text color="var(--accent)" mt={2} fontSize="sm">← Back to Library</Text>
                    </RouterLink>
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
                    nextVideoId={sortedVideos[0]?.id}
                    onPlayNext={(id) => navigate(`/watch/${id}`)}
                    onToggleFavorite={() => void handleToggleFavorite()}
                    onToggleWatched={() => void handleToggleWatched()}
                    onDelete={() => void handleDelete()}
                />

                {sortedVideos.length === 0 ? (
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
                        gap={2}
                    >
                        <Text color="var(--text-primary)" fontSize="sm" fontWeight="600">
                            This playlist has no videos
                        </Text>
                        <Text color="var(--text-muted)" fontSize="xs">
                            All videos were removed or none could be imported.
                        </Text>
                    </Flex>
                ) : (
                    <VirtualizedGrid
                        items={sortedVideos}
                        getItemKey={(video) => video.id}
                        ariaLabel="Playlist videos"
                        renderItem={(video) => (
                            <VideoCard
                                video={video}
                                onUpdate={() => void loadData()}
                                onToggleFavorite={handleToggleVideoFavorite}
                                onToggleWatched={handleToggleVideoWatched}
                                onDelete={handleDeleteVideo}
                            />
                        )}
                    />
                )}
            </Box>
        </Box>
    );
}
