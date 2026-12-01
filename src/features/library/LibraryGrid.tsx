import { SimpleGrid, Box, Text, Flex } from '@chakra-ui/react';
import { Library } from 'lucide-react';
import type { Video, Playlist } from '../../db/db';
import { VideoCard } from './VideoCard';
import { PlaylistCard } from './PlaylistCard';

export type LibraryGridItem =
    | { type: 'video'; data: Video }
    | { type: 'playlist'; data: Playlist; videos: Video[] };

interface LibraryGridProps {
    items: LibraryGridItem[];
    searchQuery: string;
    onUpdate: () => void;
}

export function LibraryGrid({ items, searchQuery, onUpdate }: LibraryGridProps) {
    if (items.length === 0) {
        return (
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
                <Library size={24} color="var(--text-muted)" />
                <Text color="var(--text-primary)" fontSize="sm" fontWeight="500">
                    {searchQuery
                        ? `No videos or playlists match "${searchQuery}".`
                        : 'No videos or playlists yet.'}
                </Text>
                {!searchQuery && (
                    <Text color="var(--text-muted)" fontSize="xs">
                        Paste a YouTube link above or use Study Search to add your first lecture.
                    </Text>
                )}
            </Flex>
        );
    }

    return (
        <SimpleGrid
            columns={{ base: 1, sm: 2, md: 3, lg: 4 }}
            gap={{ base: 3, md: 4 }}
            role="list"
            aria-label="Video library"
        >
            {items.map((item) => (
                <Box key={`${item.type}-${item.data.id}`} role="listitem">
                    {item.type === 'video' ? (
                        <VideoCard video={item.data} onUpdate={onUpdate} />
                    ) : (
                        <PlaylistCard
                            playlist={item.data}
                            videos={item.videos}
                            onUpdate={onUpdate}
                        />
                    )}
                </Box>
            ))}
        </SimpleGrid>
    );
}
