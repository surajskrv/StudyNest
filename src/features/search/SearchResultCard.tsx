import { memo, useState } from 'react';
import { Box, Flex, Text, Image, Button } from '@chakra-ui/react';
import { Plus, Check, ExternalLink, Eye, ListVideo, Video as VideoIcon } from 'lucide-react';
import type { SearchResult } from '../../services/youtube';
import { toGridThumbnailUrl } from '../../utils/thumbnail';

interface SearchResultCardProps {
    result: SearchResult;
    isAdded: boolean;
    isAdding: boolean;
    isOnline?: boolean;
    onAdd: (result: SearchResult) => void;
    onPreview: (result: SearchResult) => void;
    onOpen: (result: SearchResult) => void;
}

export const SearchResultCard = memo(function SearchResultCard({
    result,
    isAdded,
    isAdding,
    isOnline = true,
    onAdd,
    onPreview,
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
            display="flex"
            flexDirection="column"
        >
            <Box position="relative" bg="var(--bg-tertiary)" css={{ aspectRatio: '16 / 9' }}>
                {!result.thumbnailUrl || imgFailed ? (
                    <Flex w="100%" h="100%" align="center" justify="center">
                        {isPlaylist ? (
                            <ListVideo size={36} color="var(--text-secondary)" />
                        ) : (
                            <VideoIcon size={36} color="var(--text-secondary)" />
                        )}
                    </Flex>
                ) : (
                    <Image
                        src={toGridThumbnailUrl(result.thumbnailUrl)}
                        alt={result.title}
                        width={320}
                        height={180}
                        loading="lazy"
                        decoding="async"
                        onError={() => setImgFailed(true)}
                        w="100%"
                        h="100%"
                        objectFit="cover"
                        bg="var(--bg-tertiary)"
                    />
                )}
                {isAdded && (
                    <Flex
                        position="absolute"
                        top={2}
                        left={2}
                        bg="rgba(10, 10, 10, 0.85)"
                        borderWidth="1px"
                        borderColor="rgba(34, 197, 94, 0.5)"
                        color="#4ade80"
                        fontSize="2xs"
                        fontWeight="600"
                        px={2}
                        py={0.5}
                        borderRadius="full"
                        align="center"
                        gap={1}
                    >
                        <Check size={11} />
                        In your library
                    </Flex>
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

            <Flex p={3.5} direction="column" flex={1} justify="space-between">
                <Box mb={3}>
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
                    <Text fontSize="xs" color="var(--text-secondary)" lineClamp={1}>
                        {result.channelName}
                    </Text>
                </Box>

                <Flex gap={2}>
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        onClick={() => onPreview(result)}
                        px={3}
                        gap={1.5}
                        aria-label={`Preview ${result.title}`}
                    >
                        <Eye size={14} />
                        Preview
                    </Button>

                    {isAdded ? (
                        <Button
                            type="button"
                            size="sm"
                            flex={1}
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => onOpen(result)}
                            gap={1.5}
                            fontWeight="600"
                        >
                            <ExternalLink size={14} />
                            Open
                        </Button>
                    ) : (
                        <Button
                            type="button"
                            size="sm"
                            flex={1}
                            variant="outline"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                            onClick={() => onAdd(result)}
                            disabled={!isOnline || isAdding}
                            title={!isOnline ? 'Connect to the internet to add to library' : undefined}
                            loading={isAdding}
                            loadingText={isPlaylist ? 'Importing...' : 'Adding...'}
                            gap={1.5}
                        >
                            <Plus size={14} />
                            {isPlaylist ? 'Import' : 'Add'}
                        </Button>
                    )}
                </Flex>
            </Flex>
        </Box>
    );
});
