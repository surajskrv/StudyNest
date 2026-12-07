import { useState } from 'react';
import { Box, Flex, Heading, Image, Text } from '@chakra-ui/react';
import { History, ListVideo, Play, Video as VideoIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatDuration } from '../../utils/duration';
import { toGridThumbnailUrl } from '../../utils/thumbnail';
import type { ContinueWatchingItem } from './continueWatching';

interface ContinueWatchingSectionProps {
    items: ContinueWatchingItem[];
}

export function ContinueWatchingSection({ items }: ContinueWatchingSectionProps) {
    const navigate = useNavigate();
    const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());

    if (items.length === 0) return null;

    const handleImageError = (url: string) => {
        setFailedUrls((prev) => {
            if (prev.has(url)) return prev;
            const next = new Set(prev);
            next.add(url);
            return next;
        });
    };

    return (
        <Box mb={7}>
            <Flex align="center" justify="space-between" mb={3}>
                <Flex align="center" gap={2}>
                    <History size={16} color="var(--text-secondary)" />
                    <Heading as="h2" size="sm" fontWeight="600" color="var(--text-primary)">
                        Continue Watching
                    </Heading>
                </Flex>
                <Text fontSize="xs" color="var(--text-muted)">
                    {items.length} in progress
                </Text>
            </Flex>

            <Box
                display={{ base: 'flex', md: 'grid' }}
                gridTemplateColumns={{
                    md: 'repeat(2, minmax(0, 1fr))',
                    lg: 'repeat(3, minmax(0, 1fr))',
                }}
                gap={3}
                overflowX={{ base: 'auto', md: 'visible' }}
                pb={{ base: 2, md: 0 }}
                css={{
                    scrollSnapType: 'x mandatory',
                    '&::-webkit-scrollbar': { display: 'none' },
                    scrollbarWidth: 'none',
                }}
            >
                {items.map((item) => {
                    const isVideo = item.kind === 'video';
                    const id = isVideo ? item.video.id : item.playlist.id;
                    const title = isVideo ? item.video.title : item.playlist.title;
                    const thumbnailUrl = isVideo
                        ? item.video.thumbnailUrl
                        : item.playlist.thumbnailUrl;
                    const showFallback = !thumbnailUrl || failedUrls.has(thumbnailUrl);

                    const subtitle = isVideo
                        ? item.video.durationSeconds > 0
                            ? `${formatDuration(item.video.lastPositionSeconds ?? 0)} / ${formatDuration(item.video.durationSeconds)}`
                            : `Paused at ${formatDuration(item.video.lastPositionSeconds ?? 0)}`
                        : `${item.watchedCount} of ${item.videos.length} watched`;

                    const handleClick = () => {
                        navigate(isVideo ? `/watch/${id}` : `/playlist/${id}`);
                    };

                    return (
                        <Flex
                            key={`${item.kind}-${id}`}
                            w={{ base: '88%', sm: '320px', md: 'auto' }}
                            minW={{ base: '88%', sm: '320px', md: '0' }}
                            maxW={{ base: '88%', sm: '320px', md: 'none' }}
                            flexShrink={{ base: 0, md: 1 }}
                            bg="var(--bg-secondary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="lg"
                            p={2.5}
                            gap={3}
                            align="center"
                            cursor="pointer"
                            transition="all 0.18s"
                            css={{ scrollSnapAlign: 'start' }}
                            _hover={{
                                borderColor: 'var(--border-hover)',
                                bg: 'var(--bg-tertiary)',
                                transform: 'translateY(-1px)',
                                '& .cw-badge': {
                                    bg: 'var(--accent)',
                                    color: 'var(--bg-primary)',
                                },
                            }}
                            onClick={handleClick}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleClick();
                                }
                            }}
                            aria-label={`Continue ${title}`}
                        >
                            {/* Thumbnail */}
                            <Box
                                position="relative"
                                w={{ base: '104px', sm: '120px' }}
                                h={{ base: '59px', sm: '68px' }}
                                borderRadius="md"
                                overflow="hidden"
                                bg="var(--bg-tertiary)"
                                flexShrink={0}
                            >
                                {showFallback ? (
                                    <Flex w="100%" h="100%" align="center" justify="center">
                                        {isVideo ? (
                                            <VideoIcon size={20} color="var(--text-muted)" />
                                        ) : (
                                            <ListVideo size={22} color="var(--text-muted)" />
                                        )}
                                    </Flex>
                                ) : (
                                    <Image
                                        src={toGridThumbnailUrl(thumbnailUrl)}
                                        alt={title}
                                        width={120}
                                        height={68}
                                        loading="lazy"
                                        decoding="async"
                                        onError={() => handleImageError(thumbnailUrl)}
                                        w="100%"
                                        h="100%"
                                        objectFit="cover"
                                    />
                                )}

                                {!isVideo && (
                                    <Flex
                                        position="absolute"
                                        top={1}
                                        right={1}
                                        bg="rgba(0, 0, 0, 0.78)"
                                        px={1.5}
                                        py={0.5}
                                        borderRadius="sm"
                                        align="center"
                                        gap={1}
                                    >
                                        <ListVideo size={10} color="white" />
                                        <Text fontSize="2xs" color="white" fontWeight="600">
                                            {item.videos.length}
                                        </Text>
                                    </Flex>
                                )}

                                <Box
                                    position="absolute"
                                    bottom={0}
                                    left={0}
                                    right={0}
                                    h="3px"
                                    bg="blackAlpha.700"
                                >
                                    <Box
                                        h="100%"
                                        bg="var(--accent)"
                                        w={`${item.progressPercent}%`}
                                    />
                                </Box>
                            </Box>

                            {/* Info + Continue action */}
                            <Flex direction="column" flex={1} minW={0} justify="space-between" gap={1.5}>
                                <Box minW={0}>
                                    <Text
                                        fontSize="sm"
                                        fontWeight="600"
                                        color="var(--text-primary)"
                                        lineClamp={1}
                                        overflowWrap="anywhere"
                                    >
                                        {title}
                                    </Text>
                                    <Text
                                        fontSize="xs"
                                        color="var(--text-secondary)"
                                        fontVariantNumeric="tabular-nums"
                                        lineClamp={1}
                                    >
                                        {subtitle} · {item.progressPercent}%
                                    </Text>
                                </Box>

                                <Flex align="center" justify="space-between" gap={2}>
                                    <Box
                                        flex={1}
                                        h="4px"
                                        bg="var(--bg-active)"
                                        borderRadius="full"
                                        overflow="hidden"
                                    >
                                        <Box
                                            h="100%"
                                            bg="var(--accent)"
                                            w={`${item.progressPercent}%`}
                                            transition="width 0.2s"
                                        />
                                    </Box>
                                    <Flex
                                        className="cw-badge"
                                        align="center"
                                        gap={1}
                                        px={2}
                                        py={0.5}
                                        borderRadius="full"
                                        bg="var(--bg-hover)"
                                        color="var(--text-primary)"
                                        fontSize="2xs"
                                        fontWeight="600"
                                        flexShrink={0}
                                        transition="all 0.18s"
                                    >
                                        <Play size={10} fill="currentColor" />
                                        Continue
                                    </Flex>
                                </Flex>
                            </Flex>
                        </Flex>
                    );
                })}
            </Box>
        </Box>
    );
}
