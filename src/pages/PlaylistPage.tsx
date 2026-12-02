import { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams, useNavigate, Link as RouterLink } from 'react-router-dom';
import { Box, Flex, Text, SimpleGrid } from '@chakra-ui/react';
import { ArrowLeft } from 'lucide-react';
import {
    getPlaylistById,
    getVideosByPlaylist,
    deletePlaylistWithVideos,
    togglePlaylistFavorite,
    togglePlaylistWatched,
    type Playlist,
    type Video,
} from '../db/db';
import { VideoCard } from '../features/library/VideoCard';
import { SkeletonCard } from '../features/library/SkeletonCard';
import { PlaylistHeader } from '../features/library/PlaylistHeader';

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

                <SimpleGrid
                    columns={{ base: 1, sm: 2, md: 3, lg: 4 }}
                    gap={{ base: 3, md: 4 }}
                    role="list"
                    aria-label="Playlist videos"
                >
                    {sortedVideos.map((video) => (
                        <Box key={video.id} role="listitem">
                            <VideoCard video={video} onUpdate={() => void loadData()} />
                        </Box>
                    ))}
                </SimpleGrid>
            </Box>
        </Box>
    );
}
