import { Text, Flex, Button, SimpleGrid } from '@chakra-ui/react';
import { Library, SearchX } from 'lucide-react';
import type { Video, Playlist } from '../../db/db';
import type { LibraryActions } from '../../hooks/useLibraryData';
import { VideoCard } from './VideoCard';
import { PlaylistCard } from './PlaylistCard';
import { SkeletonCard } from './SkeletonCard';
import { VirtualizedGrid } from '../../components/ui/VirtualizedGrid';

export type LibraryFilter =
    | 'continue_watching'
    | 'all'
    | 'not_started'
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
    onResetFilters?: () => void;
    onUpdate: () => void;
    actions?: LibraryActions;
}

function getFilteredEmptySubtext(searchQuery: string, activeFilter: LibraryFilter): string {
    const filterNames: Record<LibraryFilter, string> = {
        continue_watching: 'Continue Watching',
        all: 'Library',
        not_started: 'Not Started',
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
        case 'continue_watching':
            return 'No videos or playlists are currently in progress.';
        case 'not_started':
            return 'No unstarted items — everything here has been started or completed.';
        case 'completed':
            return 'No completed videos or playlists yet.';
        case 'favorites':
            return 'No favorites yet. Click the star icon on any video or playlist to pin it here.';
        case 'playlists':
            return 'No playlists in your library yet. Paste a YouTube playlist URL above to import one.';
        default:
            return 'Try adjusting your search or active filter.';
    }
}

export function LibraryGrid({
    items,
    searchQuery,
    isLoading = false,
    activeFilter = 'all',
    hasAnyItems = false,
    onResetFilters,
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
                    color="var(--text-muted)"
                    mb={1}
                >
                    {isFiltered ? <SearchX size={22} /> : <Library size={22} />}
                </Flex>

                <Text color="var(--text-primary)" fontSize="md" fontWeight="600">
                    {isFiltered ? 'No matching items' : 'Your library is empty'}
                </Text>

                {isFiltered ? (
                    <>
                        <Text color="var(--text-secondary)" fontSize="sm" maxW="420px">
                            {getFilteredEmptySubtext(searchQuery, activeFilter)}
                        </Text>
                        {onResetFilters && (searchQuery || activeFilter !== 'all') && (
                            <Button
                                type="button"
                                size="xs"
                                mt={1}
                                variant="outline"
                                borderColor="var(--border-color)"
                                color="var(--text-secondary)"
                                _hover={{
                                    bg: 'var(--bg-hover)',
                                    color: 'var(--text-primary)',
                                    borderColor: 'var(--border-hover)',
                                }}
                                onClick={onResetFilters}
                                px={3.5}
                            >
                                {!searchQuery && activeFilter === 'continue_watching'
                                    ? 'View all items'
                                    : 'Clear filters'}
                            </Button>
                        )}
                    </>
                ) : (
                    <>
                        <Text color="var(--text-secondary)" fontSize="sm" maxW="420px">
                            Save YouTube lectures and playlists in a clean, distraction-free study space.
                        </Text>
                        <Text color="var(--text-muted)" fontSize="xs" maxW="420px">
                            Paste a YouTube playlist or video URL above to get started.
                        </Text>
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
            renderItem={(item) =>
                item.type === 'video' ? (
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
                )
            }
        />
    );
}
