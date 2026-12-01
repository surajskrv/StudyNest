import { useState, useEffect, useCallback, useMemo } from 'react';
import { Box, Heading, Flex, Text, Input, Button } from '@chakra-ui/react';
import { Library, Search } from 'lucide-react';
import { getVideos, getPlaylists, type Video, type Playlist } from '../db/db';
import { LibraryGrid, type LibraryGridItem } from '../features/library/LibraryGrid';
import { AddVideoForm } from '../features/library/AddVideoForm';
import { ClipboardAddDialog } from '../features/library/ClipboardAddDialog';
import { useClipboardYouTubeDetection } from '../hooks/useClipboardYouTubeDetection';
import { addVideoByUrl, importPlaylist } from '../services/youtube';

type LibraryFilter = 'all' | 'unwatched' | 'favorites' | 'playlists';

const FILTER_OPTIONS: { value: LibraryFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'unwatched', label: 'Unwatched' },
    { value: 'favorites', label: 'Favorites' },
    { value: 'playlists', label: 'Playlists' },
];

export function LibraryPage() {
    const [videos, setVideos] = useState<Video[]>([]);
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState<LibraryFilter>('all');
    const [isAddingFromClipboard, setIsAddingFromClipboard] = useState(false);

    // Clipboard detection hook
    const {
        detectedContent,
        isLoading: isClipboardLoading,
        error: clipboardError,
        dismiss: dismissClipboard,
    } = useClipboardYouTubeDetection();

    const loadData = useCallback(async () => {
        const [allVideos, allPlaylists] = await Promise.all([
            getVideos(),
            getPlaylists(),
        ]);
        setVideos(allVideos);
        setPlaylists(allPlaylists);
    }, []);

    useEffect(() => {
        void loadData();
    }, [loadData]);

    // Handle adding content from clipboard
    const handleClipboardAdd = useCallback(async () => {
        if (!detectedContent) return;

        setIsAddingFromClipboard(true);
        try {
            if (detectedContent.type === 'video') {
                await addVideoByUrl(detectedContent.url);
            } else {
                await importPlaylist(detectedContent.url);
            }
            dismissClipboard();
            void loadData();
        } catch (err) {
            console.error('Failed to add from clipboard:', err);
        } finally {
            setIsAddingFromClipboard(false);
        }
    }, [detectedContent, dismissClipboard, loadData]);

    const query = searchQuery.toLowerCase().trim();

    // Standalone videos (not in any playlist)
    const standaloneVideos = useMemo(
        () => videos.filter((v) => v.sourceType === 'manual' || !v.playlistId),
        [videos],
    );

    // Filter standalone videos by search
    const filteredStandalone = useMemo(
        () =>
            query
                ? standaloneVideos.filter(
                    (v) =>
                        v.title.toLowerCase().includes(query) ||
                        v.channelName.toLowerCase().includes(query),
                )
                : standaloneVideos,
        [standaloneVideos, query],
    );

    // Filter playlists by search (match playlist title/channel or any video inside)
    const filteredPlaylists = useMemo(
        () =>
            query
                ? playlists.filter((p) => {
                    if (p.title.toLowerCase().includes(query)) return true;
                    if (p.channelName.toLowerCase().includes(query)) return true;
                    // Also include playlist if any of its videos match
                    const hasMatchingVideo = videos.some(
                        (v) =>
                            v.playlistId === p.id &&
                            (v.title.toLowerCase().includes(query) ||
                                v.channelName.toLowerCase().includes(query)),
                    );
                    return hasMatchingVideo;
                })
                : playlists,
        [playlists, videos, query],
    );

    // Base sorted items before filter pills
    const allSortedItems = useMemo(() => {
        const items: LibraryGridItem[] = [];
        for (const v of filteredStandalone) {
            items.push({ type: 'video', data: v });
        }
        for (const p of filteredPlaylists) {
            items.push({
                type: 'playlist',
                data: p,
                videos: videos.filter((v) => v.playlistId === p.id)
            });
        }
        items.sort((a, b) => {
            // Tier: 0 = watched (bottom), 1 = normal, 2 = favorite (top)
            const tier = (item: LibraryGridItem) => {
                if (item.data.watched) return 0;
                if (item.data.favorite) return 2;
                return 1;
            };
            const aTier = tier(a);
            const bTier = tier(b);
            if (aTier !== bTier) return bTier - aTier;
            // Within same tier, newest first (higher sortOrder = newer)
            return b.data.sortOrder - a.data.sortOrder;
        });
        return items;
    }, [filteredStandalone, filteredPlaylists, videos]);

    const filterCounts = useMemo(() => ({
        all: allSortedItems.length,
        unwatched: allSortedItems.filter((item) => !item.data.watched).length,
        favorites: allSortedItems.filter((item) => item.data.favorite).length,
        playlists: allSortedItems.filter((item) => item.type === 'playlist').length,
    }), [allSortedItems]);

    const orderedItems = useMemo(() => {
        if (activeFilter === 'unwatched') {
            return allSortedItems.filter((item) => !item.data.watched);
        }
        if (activeFilter === 'favorites') {
            return allSortedItems.filter((item) => item.data.favorite);
        }
        if (activeFilter === 'playlists') {
            return allSortedItems.filter((item) => item.type === 'playlist');
        }
        return allSortedItems;
    }, [allSortedItems, activeFilter]);

    return (
        <Box w="100%" py={{ base: 5, md: 7 }} px={{ base: 3, md: 6 }}>
            <Box maxW="1280px" mx="auto">
                {/* Header section */}
                <Flex direction="column" align="center" mb={6}>
                    <Flex align="center" gap={2} mb={2}>
                        <Library size={24} color="var(--text-primary)" />
                        <Heading size="lg" color="var(--text-primary)">Library</Heading>
                    </Flex>

                    <Text color="var(--text-secondary)" fontSize="sm" mb={5} textAlign="center">
                        Add YouTube videos or playlists to study without distractions.
                    </Text>

                    {/* Add URL & Search toolbar */}
                    <Flex direction="column" gap={3} w="100%" maxW="640px">
                        <AddVideoForm onAdded={() => void loadData()} />

                        <Box position="relative" w="100%">
                            <Box position="absolute" left={3} top="50%" transform="translateY(-50%)" zIndex={1}>
                                <Search size={16} color="var(--text-muted)" />
                            </Box>
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter your library by title or channel..."
                                pl={10}
                                size="md"
                                bg="var(--bg-secondary)"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                _placeholder={{ color: 'var(--text-muted)' }}
                                _focus={{ borderColor: 'var(--text-secondary)', boxShadow: '0 0 0 1px var(--text-secondary)' }}
                                _hover={{ borderColor: 'var(--border-hover)' }}
                                borderRadius="md"
                            />
                        </Box>
                    </Flex>

                    {/* Filter pills */}
                    <Flex gap={2} mt={4} wrap="wrap" justify="center">
                        {FILTER_OPTIONS.map((opt) => {
                            const isActive = activeFilter === opt.value;
                            const count = filterCounts[opt.value];
                            return (
                                <Button
                                    key={opt.value}
                                    size="xs"
                                    borderRadius="full"
                                    px={3.5}
                                    bg={isActive ? 'var(--accent)' : 'var(--bg-secondary)'}
                                    color={isActive ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                    borderWidth="1px"
                                    borderColor={isActive ? 'var(--accent)' : 'var(--border-color)'}
                                    _hover={{
                                        bg: isActive ? 'var(--accent-hover)' : 'var(--bg-hover)',
                                        color: isActive ? 'var(--bg-primary)' : 'var(--text-primary)',
                                    }}
                                    onClick={() => setActiveFilter(opt.value)}
                                    gap={1.5}
                                >
                                    <Text>{opt.label}</Text>
                                    <Text fontSize="2xs" opacity={0.75} fontFamily="mono">
                                        {count}
                                    </Text>
                                </Button>
                            );
                        })}
                    </Flex>
                </Flex>

                {/* Grid layout */}
                <LibraryGrid
                    items={orderedItems}
                    searchQuery={query}
                    onUpdate={() => void loadData()}
                />
            </Box>

            {/* Clipboard detection dialog */}
            <ClipboardAddDialog
                content={detectedContent}
                isLoading={isClipboardLoading}
                error={clipboardError}
                onConfirm={handleClipboardAdd}
                onDismiss={dismissClipboard}
                isAdding={isAddingFromClipboard}
            />
        </Box>
    );
}
