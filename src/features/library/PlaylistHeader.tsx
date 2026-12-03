import { Box, Flex, Heading, Text, Image, Button, IconButton } from '@chakra-ui/react';
import { Star, CheckCircle, Trash2, ListVideo, Play } from 'lucide-react';
import type { Playlist, Video } from '../../db/db';
import { formatDurationHuman } from '../../utils/duration';

interface PlaylistHeaderProps {
    playlist: Playlist;
    videos: Video[];
    nextVideoId?: string;
    onPlayNext: (videoId: string) => void;
    onToggleFavorite: () => void;
    onToggleWatched: () => void;
    onDelete: () => void;
}

export function PlaylistHeader({
    playlist,
    videos,
    nextVideoId,
    onPlayNext,
    onToggleFavorite,
    onToggleWatched,
    onDelete,
}: PlaylistHeaderProps) {
    const watchedCount = videos.filter((v) => v.watched).length;
    const progressPercent = videos.length > 0 ? Math.round((watchedCount / videos.length) * 100) : 0;
    const totalDurationSeconds = videos.reduce((sum, v) => sum + (v.durationSeconds || 0), 0);
    const remainingDurationSeconds = videos.reduce(
        (sum, v) => (v.watched ? sum : sum + (v.durationSeconds || 0)),
        0,
    );
    const hasProgress =
        watchedCount > 0 || videos.some((v) => (v.lastPositionSeconds ?? 0) > 0);

    return (
        <Flex
            direction={{ base: 'column', md: 'row' }}
            align="flex-start"
            gap={{ base: 4, md: 5 }}
            mb={6}
            p={{ base: 3, md: 4 }}
            bg="var(--bg-secondary)"
            borderRadius="xl"
            borderWidth="1px"
            borderColor="var(--border-color)"
        >
            {playlist.thumbnailUrl ? (
                <Image
                    src={playlist.thumbnailUrl}
                    alt={playlist.title}
                    w={{ base: '100%', sm: '200px', md: '240px' }}
                    h={{ base: 'auto', sm: '112px', md: '135px' }}
                    maxH={{ base: '180px', sm: 'none' }}
                    objectFit="cover"
                    borderRadius="lg"
                    flexShrink={0}
                    css={{ aspectRatio: '16 / 9' }}
                />
            ) : (
                <Flex
                    w={{ base: '100%', sm: '200px', md: '240px' }}
                    h={{ base: '160px', sm: '112px', md: '135px' }}
                    bg="var(--bg-tertiary)"
                    align="center"
                    justify="center"
                    borderRadius="lg"
                    flexShrink={0}
                >
                    <ListVideo size={48} color="var(--text-muted)" />
                </Flex>
            )}

            <Flex
                direction="column"
                justify="space-between"
                flex={1}
                minW={0}
                w="100%"
                minH={{ base: 'auto', md: '135px' }}
                gap={3}
            >
                <Box>
                    <Heading size={{ base: 'md', md: 'lg' }} color="var(--text-primary)" mb={1} lineClamp={2}>
                        {playlist.title}
                    </Heading>
                    <Text color="var(--text-secondary)" fontSize="sm" mb={2} lineClamp={1}>
                        {playlist.channelName}
                    </Text>
                    <Flex align="center" gap={3} wrap="wrap">
                        <Flex align="center" gap={1.5} color="var(--text-muted)">
                            <ListVideo size={14} />
                            <Text fontSize="xs" fontWeight="500">{videos.length} videos</Text>
                        </Flex>
                        {videos.length > 0 && (
                            <Text
                                fontSize="xs"
                                color="var(--text-secondary)"
                                fontVariantNumeric="tabular-nums"
                            >
                                {watchedCount} of {videos.length} watched · {progressPercent}%
                            </Text>
                        )}
                        {totalDurationSeconds > 0 && (
                            <Text fontSize="xs" color="var(--text-muted)" fontVariantNumeric="tabular-nums">
                                {remainingDurationSeconds > 0
                                    ? `${formatDurationHuman(remainingDurationSeconds)} left`
                                    : `${formatDurationHuman(totalDurationSeconds)} total`}
                            </Text>
                        )}
                    </Flex>
                    {videos.length > 0 && (
                        <Box w="100%" maxW="420px" h="7px" bg="var(--bg-active)" borderRadius="full" overflow="hidden" mt={2.5}>
                            <Box
                                h="100%"
                                bg={watchedCount === videos.length ? 'var(--green)' : 'var(--accent)'}
                                w={`${progressPercent}%`}
                                borderRadius="full"
                                transition="width 0.3s ease"
                            />
                        </Box>
                    )}
                </Box>

                <Flex gap={2} wrap="wrap" align="center">
                    {nextVideoId && (
                        <Button
                            size="sm"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => onPlayNext(nextVideoId)}
                            px={4}
                            gap={1.5}
                            fontWeight="600"
                        >
                            <Play size={14} fill="currentColor" />
                            {hasProgress ? 'Resume Playlist' : 'Start Playlist'}
                        </Button>
                    )}
                    <IconButton
                        aria-label={playlist.favorite ? 'Unpin from favorites' : 'Pin to favorites'}
                        size="sm"
                        variant="outline"
                        borderColor={playlist.favorite ? '#facc15' : 'var(--border-color)'}
                        color={playlist.favorite ? '#facc15' : 'var(--text-muted)'}
                        _hover={{ bg: 'rgba(250,204,21,0.15)', color: '#facc15', borderColor: '#facc15' }}
                        onClick={onToggleFavorite}
                    >
                        <Star size={16} fill={playlist.favorite ? '#facc15' : 'none'} />
                    </IconButton>
                    <IconButton
                        aria-label={playlist.watched ? 'Mark as unwatched' : 'Mark as watched'}
                        size="sm"
                        variant="outline"
                        borderColor={playlist.watched ? '#22c55e' : 'var(--border-color)'}
                        color={playlist.watched ? '#22c55e' : 'var(--text-muted)'}
                        _hover={{ bg: 'rgba(34,197,94,0.15)', color: '#22c55e', borderColor: '#22c55e' }}
                        onClick={onToggleWatched}
                    >
                        <CheckCircle size={16} fill={playlist.watched ? '#22c55e' : 'none'} stroke={playlist.watched ? 'var(--bg-secondary)' : 'currentColor'} />
                    </IconButton>
                    <IconButton
                        aria-label="Delete playlist"
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-muted)"
                        _hover={{ bg: 'rgba(239,68,68,0.15)', color: '#ef4444', borderColor: '#ef4444' }}
                        onClick={onDelete}
                    >
                        <Trash2 size={16} />
                    </IconButton>
                </Flex>
            </Flex>
        </Flex>
    );
}
