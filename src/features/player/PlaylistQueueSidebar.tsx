import { Box, Flex, Text } from '@chakra-ui/react';
import { ListVideo, CheckCircle2 } from 'lucide-react';
import type { Video } from '../../db/db';

interface PlaylistQueueSidebarProps {
    videos: Video[];
    currentVideoId: string;
    fullWidth?: boolean;
    onSelectVideo: (videoId: string) => void;
}

export function PlaylistQueueSidebar({
    videos,
    currentVideoId,
    fullWidth = false,
    onSelectVideo,
}: PlaylistQueueSidebarProps) {
    return (
        <Box
            w={{ base: '100%', lg: fullWidth ? '100%' : '340px' }}
            flexShrink={0}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="xl"
            overflow="hidden"
        >
            <Flex
                align="center"
                justify="space-between"
                px={4}
                py={3}
                borderBottomWidth="1px"
                borderColor="var(--border-color)"
                bg="var(--bg-tertiary)"
            >
                <Flex align="center" gap={2}>
                    <ListVideo size={16} color="var(--text-primary)" />
                    <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                        Course Lectures
                    </Text>
                </Flex>
                <Text fontSize="xs" color="var(--text-muted)" fontFamily="mono">
                    {videos.filter((v) => v.watched).length}/{videos.length} done
                </Text>
            </Flex>

            <Box maxH={{ base: '320px', lg: '560px' }} overflowY="auto" p={2}>
                <Flex direction="column" gap={1.5}>
                    {videos.map((item, idx) => {
                        const isCurrent = item.id === currentVideoId;
                        return (
                            <Flex
                                key={item.id}
                                as="button"
                                w="100%"
                                textAlign="left"
                                align="center"
                                gap={2.5}
                                p={2}
                                borderRadius="lg"
                                bg={isCurrent ? 'var(--bg-active)' : 'transparent'}
                                borderWidth="1px"
                                borderColor={isCurrent ? 'var(--border-hover)' : 'transparent'}
                                _hover={{ bg: 'var(--bg-hover)' }}
                                onClick={() => {
                                    if (!isCurrent) onSelectVideo(item.id);
                                }}
                                transition="all 0.15s"
                            >
                                <Text fontSize="xs" color="var(--text-muted)" fontFamily="mono" w="20px" flexShrink={0}>
                                    {idx + 1}
                                </Text>
                                <Box flex={1} minW={0}>
                                    <Text
                                        fontSize="xs"
                                        fontWeight={isCurrent ? '600' : '500'}
                                        color={
                                            isCurrent
                                                ? 'var(--text-primary)'
                                                : item.watched
                                                  ? 'var(--text-muted)'
                                                  : 'var(--text-secondary)'
                                        }
                                        lineClamp={2}
                                    >
                                        {item.title}
                                    </Text>
                                </Box>
                                {item.watched && (
                                    <CheckCircle2 size={14} color="var(--green)" style={{ flexShrink: 0 }} />
                                )}
                            </Flex>
                        );
                    })}
                </Flex>
            </Box>
        </Box>
    );
}
