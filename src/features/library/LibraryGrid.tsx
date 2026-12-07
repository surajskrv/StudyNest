import { Text, Flex, Button, SimpleGrid } from '@chakra-ui/react';
import { Library, Plus, SearchX } from 'lucide-react';
import type { Video, Playlist } from '../../db/db';
import type { LibraryActions } from '../../hooks/useLibraryData';
import { VideoCard } from './VideoCard';
import { PlaylistCard } from './PlaylistCard';
import { SkeletonCard } from './SkeletonCard';
import { VirtualizedGrid } from '../../components/ui/VirtualizedGrid';
import { CompactErrorFallback, ErrorBoundary } from '../../components/ErrorBoundary';

export type LibraryFilter =
    | 'all'
    | 'unwatched'
    | 'in_progress'
    | 'completed'
    | 'favorites'
    | 'playlists';

export type LibraryGridItem =
    | { type: 'video'; data: Video }
    | { type: 'playlist'; data: Playlist; videos: Video[] };

interface LibraryGridProps {
    items: LibraryGridItem[];
    searchQuery: string;
    isLoading?: boolean;
    activeFilter?: LibraryFilter;
    hasAnyItems?: boolean;
    isOnline?: boolean;
    onResetFilters?: () => void;
    onOpenAdd?: () => void;
    onUpdate: () => void;
    actions?: LibraryActions;
}

function getFilteredEmptySubtext(searchQuery: string, activeFilter: LibraryFilter): string {
    const filterNames: Record<LibraryFilter, string> = {
        all: 'Library',
        unwatched: 'Unwatched',
        in_progress: 'In progress',
        completed: 'Completed',
        favorites: 'Favorites',
        playlists: 'Playlists',
    };

    if (searchQuery) {
        return activeFilter !== 'all'
            ? `Nothing matches "${searchQuery}" in ${filterNames[activeFilter]}.`
            : `No videos or playlists match "${searchQuery}".`;
    }

    switch (activeFilter) {
        case 'unwatched':
            return 'All items in your library are completed.';
        case 'in_progress':
            return 'No videos or playlists are currently in progress.';
        case 'completed':
            return 'No completed videos or playlists yet.';
        case 'favorites':
            return 'No favorites yet. Click the star icon on any video or playlist to pin it here.';
        case 'playlists':
            return 'No playlists in your library yet. Add a YouTube playlist URL to import one.';
        default:
            return 'Try adjusting your search or active filters.';
    }
}

export function LibraryGrid({
    items,
    searchQuery,
    isLoading = false,
    activeFilter = 'all',
    hasAnyItems = false,
    isOnline = true,
    onResetFilters,
    onOpenAdd,
    onUpdate,
    actions,
}: LibraryGridProps) {
    if (isLoading && items.length === 0) {
        return (
            <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} gap={{ base: 3, md: 4 }}>
                {Array.from({ length: 8 }).map((_, i) => (
                    <SkeletonCard key={i} />
                ))}
            </SimpleGrid>
        );
    }

    if (items.length === 0) {
        const isFiltered = hasAnyItems;

        return (
            <Flex
                direction="column"
                align="center"
                justify="center"
                py={{ base: 12, md: 16 }}
                px={6}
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
                    mb={1}
                >
                    {isFiltered ? <SearchX size={22} /> : <Library size={22} />}
                </Flex>

                <Text color="var(--text-primary)" fontSize="md" fontWeight="600">
                    {isFiltered ? 'No videos match these filters' : 'Your library is empty'}
                </Text>

                {isFiltered ? (
                    <>
                        <Text color="var(--text-secondary)" fontSize="sm" maxW="420px">
                            {getFilteredEmptySubtext(searchQuery, activeFilter)}
                        </Text>
                        {onResetFilters && (
                            <Button
                                type="button"
                                size="xs"
                                mt={1}
                                variant="outline"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                _hover={{
                                    bg: 'var(--bg-hover)',
                                    borderColor: 'var(--border-hover)',
                                }}
                                onClick={onResetFilters}
                                px={3.5}
                            >
                                Clear filters
                            </Button>
                        )}
                    </>
                ) : (
                    <>
                        <Text color="var(--text-secondary)" fontSize="sm" maxW="420px">
                            {isOnline
                                ? 'Save YouTube lectures and playlists in a clean, distraction-free study space.'
                                : "You're offline. Connect to the internet to add YouTube videos or playlists; saved items stay available offline."}
                        </Text>
                        {onOpenAdd && (
                            <Button
                                type="button"
                                size="sm"
                                mt={1}
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                disabled={!isOnline}
                                onClick={onOpenAdd}
                                px={4}
                                gap={1.5}
                                fontWeight="600"
                                title={
                                    isOnline
                                        ? 'Add a YouTube video or playlist'
                                        : 'Connect to the internet to add new items'
                                }
                            >
                                <Plus size={15} />
                                Add video or playlist
                            </Button>
                        )}
                    </>
                )}
            </Flex>
        );
    }

    return (
        <VirtualizedGrid
            items={items}
            getItemKey={(item) => `${item.type}-${item.data.id}`}
            ariaLabel="Video library"
            renderItem={(item) => (
                <ErrorBoundary
                    resetKeys={[`${item.type}-${item.data.id}`]}
                    fallback={({ reset }) => (
                        <CompactErrorFallback
                            label="This card couldn't be displayed"
                            onRetry={reset}
                        />
                    )}
                >
                    {item.type === 'video' ? (
                        <VideoCard
                            video={item.data}
                            onUpdate={onUpdate}
                            onToggleFavorite={actions?.toggleVideoFavorite}
                            onToggleWatched={actions?.toggleVideoWatched}
                            onUpdateTag={actions?.updateVideoTag}
                            onDelete={actions?.deleteVideo}
                        />
                    ) : (
                        <PlaylistCard
                            playlist={item.data}
                            videos={item.videos}
                            onUpdate={onUpdate}
                            onToggleFavorite={actions?.togglePlaylistFavorite}
                            onToggleWatched={actions?.togglePlaylistWatched}
                            onDelete={actions?.deletePlaylist}
                        />
                    )}
                </ErrorBoundary>
            )}
        />
    );
}
