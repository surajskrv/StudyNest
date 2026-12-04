import { useState, useCallback, useMemo } from 'react';
import { Box, Heading, Flex, Text, Input, IconButton } from '@chakra-ui/react';
import { History, Library, Search, X } from 'lucide-react';
import type { VideoTag } from '../db/db';
import {
    LibraryGrid,
    type LibraryFilter,
    type LibraryGridItem,
} from '../features/library/LibraryGrid';
import { AddVideoForm } from '../features/library/AddVideoForm';
import { ClipboardAddDialog } from '../features/library/ClipboardAddDialog';
import { TAG_OPTIONS } from '../features/player/playerConstants';
import { FilterPills } from '../components/ui/FilterPills';
import { useClipboardYouTubeDetection } from '../hooks/useClipboardYouTubeDetection';
import { useLibraryData } from '../hooks/useLibraryData';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { addVideoByUrl, importPlaylist } from '../services/youtube';
import { showErrorToast, showSuccessToast } from '../utils/toast';

type LibrarySort = 'recent' | 'recently_watched' | 'title' | 'progress' | 'duration';
type TagFilter = 'all' | NonNullable<VideoTag>;

function getItemProgressStatus(item: LibraryGridItem): 'in_progress' | 'not_started' | 'completed' {
    if (item.data.watched) return 'completed';
    if (item.type === 'video') {
        return (item.data.lastPositionSeconds ?? 0) > 0 ? 'in_progress' : 'not_started';
    }
    const watchedCount = item.videos.filter((v) => v.watched).length;
    if (item.videos.length > 0 && watchedCount >= item.videos.length) return 'completed';
    const anyProgress = watchedCount > 0 || item.videos.some((v) => (v.lastPositionSeconds ?? 0) > 0);
    return anyProgress ? 'in_progress' : 'not_started';
}

function getItemDuration(item: LibraryGridItem): number {
    if (item.type === 'video') return item.data.durationSeconds || 0;
    return item.videos.reduce((sum, v) => sum + (v.durationSeconds || 0), 0);
}

function getItemActivity(
    item: LibraryGridItem,
    latestActivityByVideo: Record<string, number>,
): number {
    if (item.type === 'video') {
        return latestActivityByVideo[item.data.id] ?? 0;
    }
    let maxTs = 0;
    for (const v of item.videos) {
        const ts = latestActivityByVideo[v.id] ?? 0;
        if (ts > maxTs) maxTs = ts;
    }
    return maxTs;
}

export function LibraryPage() {
    const { videos, playlists, latestActivityByVideo, isLoading, loadData, actions } =
        useLibraryData();
    const isOnline = useOnlineStatus();
    const [searchQuery, setSearchQuery] = useState('');
    const debouncedSearchQuery = useDebouncedValue(searchQuery, 300);
    const [selectedFilter, setSelectedFilter] = useState<LibraryFilter | null>(null);
    const [sortBy, setSortBy] = useState<LibrarySort>('recent');
    const [tagFilter, setTagFilter] = useState<TagFilter>('all');
    const [isAddingFromClipboard, setIsAddingFromClipboard] = useState(false);
    const [clipboardAddError, setClipboardAddError] = useState<string | null>(null);

    const {
        detectedContent,
        isLoading: isClipboardLoading,
        error: clipboardError,
        dismiss: dismissClipboard,
    } = useClipboardYouTubeDetection();

    const handleClipboardDismiss = useCallback(() => {
        setClipboardAddError(null);
        dismissClipboard();
    }, [dismissClipboard]);

    const handleClipboardAdd = useCallback(async () => {
        if (!detectedContent) return;
        if (!isOnline) {
            const msg =
                "You're offline. Connect to the internet to add new YouTube videos or playlists.";
            setClipboardAddError(msg);
            showErrorToast('Offline', msg);
            return;
        }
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
    }, [detectedContent, dismissClipboard, loadData, isOnline]);

    const query = (searchQuery === '' ? '' : debouncedSearchQuery).toLowerCase().trim();

    const videosByPlaylist = useMemo(() => {
        const map = new Map<string, typeof videos>();
        for (const v of videos) {
            if (!v.playlistId) continue;
            const list = map.get(v.playlistId);
            if (list) list.push(v);
            else map.set(v.playlistId, [v]);
        }
        return map;
    }, [videos]);

    const hasAnyLibraryItems = useMemo(
        () =>
            playlists.length > 0 ||
            videos.some((v) => v.sourceType === 'manual' || !v.playlistId),
        [videos, playlists],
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
                      (videosByPlaylist.get(p.id) ?? []).some(
                          (v) =>
                              v.title.toLowerCase().includes(query) ||
                              v.channelName.toLowerCase().includes(query),
                      ),
              )
            : playlists;

        const items: LibraryGridItem[] = [
            ...filteredVideos.map((data): LibraryGridItem => ({ type: 'video', data })),
            ...filteredPlaylists.map(
                (data): LibraryGridItem => ({
                    type: 'playlist',
                    data,
                    videos: videosByPlaylist.get(data.id) ?? [],
                }),
            ),
        ];

        const tagFiltered =
            tagFilter === 'all'
                ? items
                : items.filter((item) =>
                      item.type === 'video'
                          ? item.data.tag === tagFilter
                          : item.videos.some((v) => v.tag === tagFilter),
                  );

        tagFiltered.sort((a, b) => {
            if (sortBy === 'title') {
                return a.data.title.localeCompare(b.data.title);
            }
            if (sortBy === 'recently_watched') {
                const diff =
                    getItemActivity(b, latestActivityByVideo) -
                    getItemActivity(a, latestActivityByVideo);
                return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
            }
            if (sortBy === 'progress') {
                const rank = { in_progress: 2, not_started: 1, completed: 0 };
                const diff = rank[getItemProgressStatus(b)] - rank[getItemProgressStatus(a)];
                return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
            }
            if (sortBy === 'duration') {
                const diff = getItemDuration(b) - getItemDuration(a);
                return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
            }
            const tier = (item: LibraryGridItem) =>
                item.data.watched ? 0 : item.data.favorite ? 2 : 1;
            const diff = tier(b) - tier(a);
            return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
        });

        return tagFiltered;
    }, [videos, playlists, videosByPlaylist, query, tagFilter, sortBy, latestActivityByVideo]);

    const continueWatchingCount = useMemo(
        () => allSortedItems.filter((i) => getItemProgressStatus(i) === 'in_progress').length,
        [allSortedItems],
    );

    const activeFilter: LibraryFilter =
        selectedFilter ?? (continueWatchingCount > 0 ? 'continue_watching' : 'all');

    const filterOptions = useMemo(
        () => [
            {
                value: 'continue_watching' as const,
                label: 'Continue Watching',
                count: continueWatchingCount,
                icon: <History size={13} />,
            },
            { value: 'all' as const, label: 'All', count: allSortedItems.length },
            {
                value: 'not_started' as const,
                label: 'Not Started',
                count: allSortedItems.filter((i) => getItemProgressStatus(i) === 'not_started')
                    .length,
            },
            {
                value: 'completed' as const,
                label: 'Completed',
                count: allSortedItems.filter((i) => getItemProgressStatus(i) === 'completed')
                    .length,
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
        [allSortedItems, continueWatchingCount],
    );

    const orderedItems = useMemo(() => {
        if (activeFilter === 'continue_watching') {
            const inProgress = allSortedItems.filter(
                (i) => getItemProgressStatus(i) === 'in_progress',
            );
            if (sortBy === 'recent') {
                return [...inProgress].sort((a, b) => {
                    const diff =
                        getItemActivity(b, latestActivityByVideo) -
                        getItemActivity(a, latestActivityByVideo);
                    return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
                });
            }
            return inProgress;
        }
        if (activeFilter === 'not_started') {
            return allSortedItems.filter((i) => getItemProgressStatus(i) === 'not_started');
        }
        if (activeFilter === 'completed') {
            return allSortedItems.filter((i) => getItemProgressStatus(i) === 'completed');
        }
        if (activeFilter === 'favorites') return allSortedItems.filter((i) => i.data.favorite);
        if (activeFilter === 'playlists') return allSortedItems.filter((i) => i.type === 'playlist');
        return allSortedItems;
    }, [allSortedItems, activeFilter, sortBy, latestActivityByVideo]);

    const handleResetFilters = useCallback(() => {
        setSearchQuery('');
        setSelectedFilter('all');
        setTagFilter('all');
    }, []);

    return (
        <Box w="100%" py={{ base: 6, md: 8 }} px={{ base: 3, md: 6 }}>
            <Box maxW="1280px" mx="auto">
                {/* Header & Controls */}
                <Flex direction="column" align="center" mb={{ base: 6, md: 7 }}>
                    <Flex align="center" gap={2.5} mb={2}>
                        <Library size={24} color="var(--text-primary)" />
                        <Heading size="lg" color="var(--text-primary)">
                            Library
                        </Heading>
                    </Flex>

                    <Text color="var(--text-secondary)" fontSize="sm" mb={5} textAlign="center">
                        Add YouTube videos or playlists to study without distractions.
                    </Text>

                    <Flex
                        direction={{ base: 'column', md: 'row' }}
                        align={{ base: 'stretch', md: 'flex-start' }}
                        gap={3}
                        w="100%"
                        maxW="980px"
                    >
                        {/* Elevated Add Form */}
                        <Box
                            flex={{ md: 3 }}
                            bg="var(--bg-secondary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="xl"
                            p={2}
                            boxShadow="0 4px 20px rgba(0, 0, 0, 0.25)"
                        >
                            <AddVideoForm onAdded={() => void loadData()} />
                        </Box>

                        {/* Search input */}
                        <Box
                            flex={{ md: 2 }}
                            bg="var(--bg-secondary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="xl"
                            p={2}
                        >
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
                                    placeholder="Search your library..."
                                    pl={10}
                                    pr={searchQuery ? 9 : 3}
                                    size="md"
                                    bg="var(--bg-primary)"
                                    borderColor="var(--border-color)"
                                    color="var(--text-primary)"
                                    _placeholder={{ color: 'var(--text-muted)' }}
                                    _focus={{
                                        borderColor: 'var(--text-secondary)',
                                        boxShadow: '0 0 0 1px var(--text-secondary)',
                                    }}
                                    _hover={{ borderColor: 'var(--border-hover)' }}
                                    borderRadius="md"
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
                        </Box>
                    </Flex>
                </Flex>

                {/* Filter Pills & Sort Controls */}
                <Flex
                    mb={5}
                    direction={{ base: 'column', lg: 'row' }}
                    align={{ base: 'stretch', lg: 'center' }}
                    justify="space-between"
                    gap={3}
                >
                    <Box flex={1} minW={0}>
                        <FilterPills
                            options={filterOptions}
                            value={activeFilter}
                            onChange={setSelectedFilter}
                            justify="flex-start"
                        />
                    </Box>

                    <Flex gap={2} flexShrink={0} justify={{ base: 'flex-start', sm: 'flex-end' }}>
                        <select
                            aria-label="Filter by subject tag"
                            value={tagFilter}
                            onChange={(e) => setTagFilter(e.target.value as TagFilter)}
                            style={{
                                backgroundColor: 'var(--bg-secondary)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--border-color)',
                                borderRadius: '8px',
                                padding: '6px 10px',
                                fontSize: '12px',
                                cursor: 'pointer',
                                outline: 'none',
                            }}
                        >
                            <option value="all">All Subjects</option>
                            {TAG_OPTIONS.map((t) => (
                                <option key={t.value} value={t.value}>
                                    {t.label}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Sort library"
                            value={sortBy}
                            onChange={(e) => setSortBy(e.target.value as LibrarySort)}
                            style={{
                                backgroundColor: 'var(--bg-secondary)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--border-color)',
                                borderRadius: '8px',
                                padding: '6px 10px',
                                fontSize: '12px',
                                cursor: 'pointer',
                                outline: 'none',
                            }}
                        >
                            <option value="recent">Sort: Recently Added</option>
                            <option value="recently_watched">Sort: Recently Watched</option>
                            <option value="progress">Sort: Progress</option>
                            <option value="title">Sort: Title (A–Z)</option>
                            <option value="duration">Sort: Duration</option>
                        </select>
                    </Flex>
                </Flex>

                {/* Section Divider */}
                <Flex align="center" gap={3} mb={5}>
                    <Box flex={1} h="1px" bg="var(--border-color)" />
                    <Text
                        fontSize="xs"
                        fontWeight="600"
                        color="var(--text-muted)"
                        textTransform="uppercase"
                        letterSpacing="0.08em"
                        flexShrink={0}
                    >
                        Your Library
                    </Text>
                    <Box flex={1} h="1px" bg="var(--border-color)" />
                </Flex>

                {/* Main Library Grid */}
                <LibraryGrid
                    items={orderedItems}
                    searchQuery={query}
                    isLoading={isLoading}
                    activeFilter={activeFilter}
                    hasAnyItems={hasAnyLibraryItems}
                    onResetFilters={handleResetFilters}
                    onUpdate={() => void loadData()}
                    actions={actions}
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
