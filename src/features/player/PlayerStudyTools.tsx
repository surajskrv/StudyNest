import { Box, Flex, Button, Text } from '@chakra-ui/react';
import { ChevronLeft, ChevronRight, Repeat, RotateCcw } from 'lucide-react';
import type { VideoChapter } from '../../db/db';
import { formatDuration } from '../../utils/duration';
import { findCurrentChapterIndex } from './playbackControlsLogic';

interface PlayerStudyToolsProps {
    loopA: number | null;
    loopB: number | null;
    chapters?: VideoChapter[];
    currentTime?: number;
    onSetLoopA: () => void;
    onSetLoopB: () => void;
    onClearLoop: () => void;
    onSeekToLoopA?: () => void;
    onPrevChapter?: () => void;
    onNextChapter?: () => void;
}

export function PlayerStudyTools({
    loopA,
    loopB,
    chapters = [],
    currentTime = 0,
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
    onSeekToLoopA,
    onPrevChapter,
    onNextChapter,
}: PlayerStudyToolsProps) {
    const hasCompleteLoop = loopA !== null && loopB !== null && loopB > loopA;
    const hasChapters = chapters.length > 0;
    const currentChapterIdx = findCurrentChapterIndex(chapters, currentTime);
    const currentChapter = currentChapterIdx >= 0 ? chapters[currentChapterIdx] : null;
    const hasNextChapter = hasChapters && currentChapterIdx < chapters.length - 1;

    return (
        <Flex
            mt={2}
            p={2.5}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="lg"
            align="center"
            justify="space-between"
            gap={2.5}
            wrap="wrap"
        >
            {/* A-B Loop controls */}
            <Flex align="center" gap={1.5} wrap="wrap">
                <Flex align="center" gap={1} color="var(--text-secondary)" mr={1}>
                    <Repeat size={13} />
                    <Text fontSize="xs" fontWeight="500">A–B Loop:</Text>
                </Flex>
                <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderColor={loopA !== null ? '#38bdf8' : 'var(--border-color)'}
                    color={loopA !== null ? '#7dd3fc' : 'var(--text-secondary)'}
                    _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                    onClick={onSetLoopA}
                    px={2.5}
                    fontFamily="mono"
                    title="Set loop start (A)"
                >
                    {loopA !== null ? `A: ${formatDuration(loopA)}` : 'Set A'}
                </Button>
                <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    borderColor={loopB !== null ? '#38bdf8' : 'var(--border-color)'}
                    color={loopB !== null ? '#7dd3fc' : 'var(--text-secondary)'}
                    _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                    onClick={onSetLoopB}
                    px={2.5}
                    fontFamily="mono"
                    title="Set loop end (B)"
                >
                    {loopB !== null ? `B: ${formatDuration(loopB)}` : 'Set B'}
                </Button>
                {hasCompleteLoop && (
                    <Text
                        fontSize="xs"
                        fontFamily="mono"
                        color="#7dd3fc"
                        px={2}
                        py={0.5}
                        borderRadius="full"
                        bg="rgba(56, 189, 248, 0.14)"
                        borderWidth="1px"
                        borderColor="rgba(56, 189, 248, 0.35)"
                    >
                        {formatDuration(loopA)} – {formatDuration(loopB)}
                    </Text>
                )}
                {loopA !== null && onSeekToLoopA && (
                    <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        color="var(--text-secondary)"
                        _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                        onClick={onSeekToLoopA}
                        px={2}
                        gap={1}
                        title="Jump to loop start (R)"
                    >
                        <RotateCcw size={12} />
                        Jump to A
                    </Button>
                )}
                {(loopA !== null || loopB !== null) && (
                    <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        color="var(--text-secondary)"
                        _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                        onClick={onClearLoop}
                        px={2}
                        title="Clear loop (Shift+A or Esc)"
                    >
                        Clear loop
                    </Button>
                )}
            </Flex>

            {/* Chapter navigation */}
            {(onPrevChapter || onNextChapter) && (
                <Flex align="center" gap={1.5} minW={0} maxW="100%">
                    <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        disabled={!hasChapters}
                        onClick={onPrevChapter}
                        px={2}
                        gap={0.5}
                        title={hasChapters ? 'Previous chapter (P)' : 'No chapters in this video'}
                    >
                        <ChevronLeft size={13} />
                        Prev
                    </Button>
                    <Box maxW={{ base: '150px', sm: '220px' }} minW={0}>
                        <Text
                            fontSize="xs"
                            color={hasChapters ? 'var(--text-secondary)' : 'var(--text-secondary)'}
                            truncate
                        >
                            {hasChapters
                                ? currentChapter?.title ?? chapters[0]?.title ?? 'Chapters'
                                : 'No chapters'}
                        </Text>
                    </Box>
                    <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        disabled={!hasChapters || !hasNextChapter}
                        onClick={onNextChapter}
                        px={2}
                        gap={0.5}
                        title={hasChapters ? 'Next chapter (N)' : 'No chapters in this video'}
                    >
                        Next
                        <ChevronRight size={13} />
                    </Button>
                </Flex>
            )}
        </Flex>
    );
}
