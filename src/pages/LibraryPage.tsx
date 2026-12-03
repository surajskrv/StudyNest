import { useState, useEffect, useCallback, useMemo } from 'react';
import { Box, Heading, Flex, Text, Input, IconButton } from '@chakra-ui/react';
import { Library, Search, X } from 'lucide-react';
import {
    getVideos,
    getPlaylists,
    getLatestActivityByVideo,
    type Video,
    type Playlist,
} from '../db/db';
import {
    LibraryGrid,
    type LibraryFilter,
    type LibraryGridItem,
} from '../features/library/LibraryGrid';
import { AddVideoForm } from '../features/library/AddVideoForm';
import { ClipboardAddDialog } from '../features/library/ClipboardAddDialog';
import { ContinueWatchingSection } from '../features/library/ContinueWatchingSection';
import { computeContinueWatchingItems } from '../features/library/continueWatching';
import { FilterPills } from '../components/ui/FilterPills';
import { useClipboardYouTubeDetection } from '../hooks/useClipboardYouTubeDetection';
import { addVideoByUrl, importPlaylist } from '../services/youtube';
import { showErrorToast, showSuccessToast } from '../utils/toast';

export function LibraryPage() {
    const [videos, setVideos] = useState<Video[]>([]);
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [latestActivityByVideo, setLatestActivityByVideo] = useState<Record<string, number>>({});
    const [searchQuery, setSearchQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState<LibraryFilter>('all');
    const [isAddingFromClipboard, setIsAddingFromClipboard] = useState(false);
    const [clipboardAddError, setClipboardAddError] = useState<string | null>(null);

    const {
        detectedContent,
        isLoading: isClipboardLoading,
        error: clipboardError,
        dismiss: dismissClipboard,
    } = useClipboardYouTubeDetection();

    const loadData = useCallback(async () => {
        try {
            const [allVideos, allPlaylists, latestActivity] = await Promise.all([
                getVideos(),
                getPlaylists(),
                getLatestActivityByVideo(),
            ]);
            setVideos(allVideos);
            setPlaylists(allPlaylists);
            setLatestActivityByVideo(latestActivity);
        } catch (err) {
            console.error('Failed to load library data:', err);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        void Promise.all([getVideos(), getPlaylists(), getLatestActivityByVideo()])
            .then(([allVideos, allPlaylists, latestActivity]) => {
                if (cancelled) return;
                setVideos(allVideos);
                setPlaylists(allPlaylists);
                setLatestActivityByVideo(latestActivity);
            })
            .catch((err) => {
                console.error('Failed to load library data:', err);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const handleClipboardDismiss = useCallback(() => {
        setClipboardAddError(null);
        dismissClipboard();
    }, [dismissClipboard]);

    const handleClipboardAdd = useCallback(async () => {
        if (!detectedContent) return;
        setIsAddingFromClipboard(true);
        setClipboardAddError(null);
        try {
            const added =
                detectedContent.type === 'video'
                    ? await addVideoByUrl(detectedContent.url)
                    : await importPlaylist(detectedContent.url);
            dismissClipboard();
            showSuccessToast('Added to library', added.title);
            void loadData();
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to add from clipboard';
            setClipboardAddError(msg);
            showErrorToast('Could not add to library', msg);
        } finally {
            setIsAddingFromClipboard(false);
        }
    }, [detectedContent, dismissClipboard, loadData]);

    const query = searchQuery.toLowerCase().trim();

    const hasAnyLibraryItems = useMemo(
        () =>
            playlists.length > 0 ||
            videos.some((v) => v.sourceType === 'manual' || !v.playlistId),
        [videos, playlists],
    );

    const continueWatchingItems = useMemo(
        () => computeContinueWatchingItems(videos, playlists, latestActivityByVideo, 6),
        [videos, playlists, latestActivityByVideo],
    );

    const allSortedItems = useMemo(() => {
        const standalone = videos.filter((v) => v.sourceType === 'manual' || !v.playlistId);
        const filteredVideos = query
            ? standalone.filter(
                  (v) =>
                      v.title.toLowerCase().includes(query) ||
                      v.channelName.toLowerCase().includes(query),
              )
            : standalone;

        const filteredPlaylists = query
            ? playlists.filter(
                  (p) =>
                      p.title.toLowerCase().includes(query) ||
                      p.channelName.toLowerCase().includes(query) ||
                      videos.some(
                          (v) =>
                              v.playlistId === p.id &&
                              (v.title.toLowerCase().includes(query) ||
                                  v.channelName.toLowerCase().includes(query)),
                      ),
              )
            : playlists;

        const items: LibraryGridItem[] = [
            ...filteredVideos.map((data): LibraryGridItem => ({ type: 'video', data })),
            ...filteredPlaylists.map(
                (data): LibraryGridItem => ({
                    type: 'playlist',
                    data,
                    videos: videos.filter((v) => v.playlistId === data.id),
                }),
            ),
        ];

        const tier = (item: LibraryGridItem) => (item.data.watched ? 0 : item.data.favorite ? 2 : 1);
        items.sort((a, b) => {
            const diff = tier(b) - tier(a);
            return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
        });

        return items;
    }, [videos, playlists, query]);

    const filterOptions = useMemo(
        () => [
            { value: 'all' as const, label: 'All', count: allSortedItems.length },
            {
                value: 'unwatched' as const,
                label: 'Unwatched',
                count: allSortedItems.filter((i) => !i.data.watched).length,
            },
            {
                value: 'favorites' as const,
                label: 'Favorites',
                count: allSortedItems.filter((i) => i.data.favorite).length,
            },
            {
                value: 'playlists' as const,
                label: 'Playlists',
                count: allSortedItems.filter((i) => i.type === 'playlist').length,
            },
        ],
        [allSortedItems],
    );

    const orderedItems = useMemo(() => {
        if (activeFilter === 'unwatched') return allSortedItems.filter((i) => !i.data.watched);
        if (activeFilter === 'favorites') return allSortedItems.filter((i) => i.data.favorite);
        if (activeFilter === 'playlists') return allSortedItems.filter((i) => i.type === 'playlist');
        return allSortedItems;
    }, [allSortedItems, activeFilter]);

    const handleResetFilters = useCallback(() => {
        setSearchQuery('');
        setActiveFilter('all');
    }, []);

    return (
        <Box w="100%" py={{ base: 6, md: 8 }} px={{ base: 3, md: 6 }}>
            <Box maxW="1280px" mx="auto">
                {/* Header & Controls */}
                <Flex direction="column" align="center" mb={{ base: 6, md: 8 }}>
                    <Flex align="center" gap={2.5} mb={2}>
                        <Library size={24} color="var(--text-primary)" />
                        <Heading size="lg" color="var(--text-primary)">
                            Library
                        </Heading>
                    </Flex>

                    <Text color="var(--text-secondary)" fontSize="sm" mb={6} textAlign="center">
                        Add YouTube videos or playlists to study without distractions.
                    </Text>

                    <Flex direction="column" gap={3.5} w="100%" maxW="660px">
                        {/* Elevated Add Form */}
                        <Box
                            bg="var(--bg-secondary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="xl"
                            p={{ base: 3, sm: 3.5 }}
                            boxShadow="0 4px 20px rgba(0, 0, 0, 0.25)"
                        >
                            <AddVideoForm onAdded={() => void loadData()} />
                        </Box>

                        {/* Search input */}
                        <Box position="relative" w="100%">
                            <Box
                                position="absolute"
                                left={3}
                                top="50%"
                                transform="translateY(-50%)"
                                zIndex={1}
                                pointerEvents="none"
                            >
                                <Search size={16} color="var(--text-muted)" />
                            </Box>
                            <Input
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Filter your library by title or channel..."
                                pl={10}
                                pr={searchQuery ? 9 : 3}
                                size="md"
                                bg="var(--bg-secondary)"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                _placeholder={{ color: 'var(--text-muted)' }}
                                _focus={{
                                    borderColor: 'var(--text-secondary)',
                                    boxShadow: '0 0 0 1px var(--text-secondary)',
                                }}
                                _hover={{ borderColor: 'var(--border-hover)' }}
                                borderRadius="lg"
                            />
                            {searchQuery && (
                                <IconButton
                                    aria-label="Clear search"
                                    size="xs"
                                    variant="ghost"
                                    position="absolute"
                                    right={2}
                                    top="50%"
                                    transform="translateY(-50%)"
                                    color="var(--text-muted)"
                                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                    onClick={() => setSearchQuery('')}
                                >
                                    <X size={14} />
                                </IconButton>
                            )}
                        </Box>
                    </Flex>
                </Flex>

                {/* Continue Watching Section */}
                <ContinueWatchingSection items={continueWatchingItems} />

                {/* Filter Pills */}
                <Box mb={5}>
                    <FilterPills
                        options={filterOptions}
                        value={activeFilter}
                        onChange={setActiveFilter}
                        justify="center"
                    />
                </Box>

                {/* Main Library Grid */}
                <LibraryGrid
                    items={orderedItems}
                    searchQuery={query}
                    activeFilter={activeFilter}
                    hasAnyItems={hasAnyLibraryItems}
                    onResetFilters={handleResetFilters}
                    onUpdate={() => void loadData()}
                />
            </Box>

            <ClipboardAddDialog
                content={detectedContent}
                isLoading={isClipboardLoading}
                error={clipboardAddError ?? clipboardError}
                onConfirm={handleClipboardAdd}
                onDismiss={handleClipboardDismiss}
                isAdding={isAddingFromClipboard}
            />
        </Box>
    );
}
