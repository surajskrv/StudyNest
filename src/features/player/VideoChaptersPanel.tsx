import { Box, Flex, Text, Button } from '@chakra-ui/react';
import { ListOrdered } from 'lucide-react';
import type { VideoChapter } from '../../db/db';
import { formatDuration } from '../../utils/duration';

interface VideoChaptersPanelProps {
    chapters: VideoChapter[];
    currentTime: number;
    onSeek: (seconds: number) => void;
}

export function VideoChaptersPanel({ chapters, currentTime, onSeek }: VideoChaptersPanelProps) {
    if (chapters.length === 0) return null;

    let activeTime = -1;
    for (const ch of chapters) {
        if (ch.timeSeconds <= currentTime + 1) activeTime = ch.timeSeconds;
        else break;
    }

    return (
        <Box
            mt={4}
            p={3.5}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="lg"
        >
            <Flex align="center" gap={2} mb={2.5}>
                <ListOrdered size={15} color="var(--text-primary)" />
                <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                    Timestamps & Chapters
                </Text>
                <Text fontSize="xs" color="var(--text-muted)">
                    ({chapters.length})
                </Text>
            </Flex>

            <Flex gap={1.5} wrap="wrap" maxH="180px" overflowY="auto">
                {chapters.map((ch) => {
                    const isActive = ch.timeSeconds === activeTime;
                    return (
                        <Button
                            key={`${ch.timeSeconds}-${ch.title}`}
                            size="xs"
                            variant="outline"
                            borderColor={isActive ? 'var(--accent)' : 'var(--border-color)'}
                            bg={isActive ? 'var(--bg-active)' : 'var(--bg-tertiary)'}
                            color={isActive ? 'var(--text-primary)' : 'var(--text-secondary)'}
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)', borderColor: 'var(--border-hover)' }}
                            onClick={() => onSeek(ch.timeSeconds)}
                            px={2.5}
                            gap={1.5}
                            maxW="100%"
                        >
                            <Text as="span" fontFamily="mono" color="var(--accent)" flexShrink={0}>
                                {formatDuration(ch.timeSeconds)}
                            </Text>
                            <Text as="span" truncate>
                                {ch.title}
                            </Text>
                        </Button>
                    );
                })}
            </Flex>
        </Box>
    );
}
