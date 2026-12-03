import { useState } from 'react';
import { Box, Flex, Text, Image, Button } from '@chakra-ui/react';
import { Plus, Check, Play, ListVideo, Video as VideoIcon } from 'lucide-react';
import type { SearchResult } from '../../services/youtube';

interface SearchResultCardProps {
    result: SearchResult;
    isAdded: boolean;
    isAdding: boolean;
    onAdd: (result: SearchResult) => void;
    onOpen: (result: SearchResult) => void;
}

export function SearchResultCard({
    result,
    isAdded,
    isAdding,
    onAdd,
    onOpen,
}: SearchResultCardProps) {
    const isPlaylist = result.type === 'playlist';
    const [imgFailed, setImgFailed] = useState(false);

    return (
        <Box
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="lg"
            overflow="hidden"
            bg="var(--bg-secondary)"
            _hover={{ transform: 'translateY(-2px)', borderColor: 'var(--border-hover)', boxShadow: 'lg' }}
            transition="all 0.2s"
        >
            <Box position="relative" bg="var(--bg-tertiary)" css={{ aspectRatio: '16 / 9' }}>
                {!result.thumbnailUrl || imgFailed ? (
                    <Flex w="100%" h="100%" align="center" justify="center">
                        {isPlaylist ? (
                            <ListVideo size={36} color="var(--text-muted)" />
                        ) : (
                            <VideoIcon size={36} color="var(--text-muted)" />
                        )}
                    </Flex>
                ) : (
                    <Image
                        src={result.thumbnailUrl}
                        alt={result.title}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgFailed(true)}
                        w="100%"
                        h="100%"
                        objectFit="cover"
                        bg="var(--bg-tertiary)"
                    />
                )}
                {isPlaylist && (
                    <Flex
                        position="absolute"
                        bottom={2}
                        right={2}
                        bg="blackAlpha.800"
                        color="white"
                        fontSize="xs"
                        fontWeight="600"
                        px={2}
                        py={0.5}
                        borderRadius="sm"
                        align="center"
                        gap={1}
                    >
                        <ListVideo size={12} />
                        Playlist
                    </Flex>
                )}
            </Box>
            <Box p={3.5}>
                <Text
                    fontWeight="600"
                    fontSize="sm"
                    color="var(--text-primary)"
                    lineClamp={2}
                    minH="2.5em"
                    mb={1}
                    overflowWrap="anywhere"
                >
                    {result.title}
                </Text>
                <Text fontSize="xs" color="var(--text-secondary)" mb={3} lineClamp={1}>
                    {result.channelName}
                </Text>
                {isAdded ? (
                    <Flex gap={2}>
                        <Button
                            size="sm"
                            flex={1}
                            bg="rgba(34, 197, 94, 0.15)"
                            color="var(--green)"
                            borderWidth="1px"
                            borderColor="rgba(34, 197, 94, 0.3)"
                            disabled
                            gap={1.5}
                        >
                            <Check size={15} /> Added
                        </Button>
                        <Button
                            size="sm"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => onOpen(result)}
                            px={3}
                            gap={1}
                        >
                            <Play size={14} /> {isPlaylist ? 'Open' : 'Watch'}
                        </Button>
                    </Flex>
                ) : (
                    <Button
                        size="sm"
                        width="100%"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        onClick={() => onAdd(result)}
                        disabled={isAdding}
                        loading={isAdding}
                        loadingText={isPlaylist ? 'Importing...' : 'Adding...'}
                        gap={1.5}
                    >
                        <Plus size={15} /> {isPlaylist ? 'Import Playlist' : 'Add to Library'}
                    </Button>
                )}
            </Box>
        </Box>
    );
}
