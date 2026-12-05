import { Link as RouterLink } from 'react-router-dom';
import { Box, Flex, Heading, Text } from '@chakra-ui/react';
import { ListVideo } from 'lucide-react';
import { formatDurationHuman } from '../../utils/duration';
import type { PlaylistCompletionItem } from './analyticsSelectors';

interface PlaylistCompletionCardProps {
    items: PlaylistCompletionItem[];
}

export function PlaylistCompletionCard({ items }: PlaylistCompletionCardProps) {
    if (items.length === 0) return null;

    return (
        <Box
            mb={6}
            p={{ base: 4, md: 5 }}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="xl"
        >
            <Flex align="center" gap={2} mb={4}>
                <ListVideo size={16} color="var(--text-secondary)" />
                <Heading size="sm" color="var(--text-primary)">
                    Playlist Completion
                </Heading>
            </Flex>

            <Flex direction="column" gap={3.5}>
                {items.map((item) => (
                    <RouterLink key={item.id} to={`/playlist/${item.id}`}>
                        <Box
                            p={3}
                            borderRadius="lg"
                            bg="var(--bg-tertiary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            _hover={{ borderColor: 'var(--border-hover)' }}
                            transition="border-color 0.15s"
                        >
                            <Flex
                                justify="space-between"
                                align={{ base: 'flex-start', sm: 'center' }}
                                direction={{ base: 'column', sm: 'row' }}
                                gap={1}
                                mb={2}
                            >
                                <Text fontSize="sm" fontWeight="600" color="var(--text-primary)" lineClamp={1}>
                                    {item.title}
                                </Text>
                                <Text fontSize="xs" color="var(--text-secondary)" fontVariantNumeric="tabular-nums" flexShrink={0}>
                                    {item.watchedCount} / {item.totalCount} watched · {item.percent}%
                                </Text>
                            </Flex>

                            <Box w="100%" h="6px" bg="var(--bg-active)" borderRadius="full" overflow="hidden" mb={2}>
                                <Box
                                    h="100%"
                                    w={`${item.percent}%`}
                                    bg={item.percent === 100 ? 'var(--green)' : 'var(--accent)'}
                                    borderRadius="full"
                                    transition="width 0.3s ease"
                                />
                            </Box>

                            <Flex justify="space-between" align="center" wrap="wrap" gap={2}>
                                <Text fontSize="xs" color="var(--text-secondary)" fontVariantNumeric="tabular-nums">
                                    {item.remainingSeconds > 0
                                        ? `${formatDurationHuman(item.remainingSeconds)} remaining`
                                        : item.watchedCount >= item.totalCount && item.totalCount > 0
                                          ? 'All videos completed'
                                          : 'Duration pending'}
                                </Text>
                                <Text fontSize="xs" color="var(--text-secondary)" fontWeight="500">
                                    {item.estimatedFinishLabel}
                                </Text>
                            </Flex>
                        </Box>
                    </RouterLink>
                ))}
            </Flex>
        </Box>
    );
}
