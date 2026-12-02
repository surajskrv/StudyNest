import { useState, useRef, useMemo } from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import type { VideoChapter, VideoNote } from '../../db/db';
import { formatDuration } from '../../utils/duration';

interface PlayerTimelineProps {
    currentTime: number;
    duration: number;
    chapters?: VideoChapter[];
    notes?: VideoNote[];
    onSeek: (seconds: number) => void;
    compact?: boolean;
}

export function PlayerTimeline({
    currentTime,
    duration,
    chapters = [],
    notes = [],
    onSeek,
    compact = false,
}: PlayerTimelineProps) {
    const barRef = useRef<HTMLDivElement | null>(null);
    const [hoverState, setHoverState] = useState<{ percent: number; seconds: number } | null>(null);

    const safeDuration = Math.max(0, duration);
    const safeCurrent = Math.max(0, Math.min(safeDuration || currentTime, currentTime));
    const progressPercent = safeDuration > 0 ? Math.min(100, (safeCurrent / safeDuration) * 100) : 0;

    const currentChapter = useMemo(() => {
        if (chapters.length === 0) return null;
        let active: VideoChapter | null = null;
        for (const ch of chapters) {
            if (ch.timeSeconds <= safeCurrent + 1) {
                active = ch;
            } else {
                break;
            }
        }
        return active;
    }, [chapters, safeCurrent]);

    const hoverLabel = useMemo(() => {
        if (!hoverState) return null;
        const matchedNote = notes.find((n) => Math.abs(n.timestampSeconds - hoverState.seconds) <= 4);
        let matchedChapter: VideoChapter | null = null;
        for (const ch of chapters) {
            if (ch.timeSeconds <= hoverState.seconds) matchedChapter = ch;
            else break;
        }
        const detail = matchedNote
            ? `Note: ${matchedNote.content}`
            : matchedChapter?.title ?? null;
        return detail ? `${formatDuration(hoverState.seconds)} • ${detail}` : formatDuration(hoverState.seconds);
    }, [hoverState, chapters, notes]);

    const getTimeFromClientX = (clientX: number) => {
        const el = barRef.current;
        if (!el || safeDuration <= 0) return null;
        const rect = el.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
        return { percent: ratio * 100, seconds: Math.floor(ratio * safeDuration) };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        e.stopPropagation();
        const info = getTimeFromClientX(e.clientX);
        if (!info) return;
        onSeek(info.seconds);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const info = getTimeFromClientX(e.clientX);
        if (info) setHoverState(info);
    };

    if (safeDuration <= 0) return null;

    return (
        <Box w="100%" mb={compact ? 1.5 : 2.5}>
            <Flex align="center" gap={2.5}>
                <Text
                    fontSize="xs"
                    fontFamily="mono"
                    color={compact ? 'rgba(255,255,255,0.85)' : 'var(--text-secondary)'}
                    minW="40px"
                    flexShrink={0}
                >
                    {formatDuration(Math.floor(safeCurrent))}
                </Text>

                <Box
                    ref={barRef}
                    position="relative"
                    flex={1}
                    h="18px"
                    display="flex"
                    alignItems="center"
                    cursor="pointer"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerLeave={() => setHoverState(null)}
                    role="slider"
                    aria-label="Video timeline"
                    aria-valuemin={0}
                    aria-valuemax={Math.floor(safeDuration)}
                    aria-valuenow={Math.floor(safeCurrent)}
                >
                    {/* Hover timestamp & chapter/note tooltip */}
                    {hoverState && hoverLabel && (
                        <Box
                            position="absolute"
                            bottom="22px"
                            left={`${Math.max(6, Math.min(94, hoverState.percent))}%`}
                            transform="translateX(-50%)"
                            bg="rgba(12, 12, 16, 0.94)"
                            color="white"
                            borderWidth="1px"
                            borderColor="rgba(255,255,255,0.18)"
                            px={2}
                            py={0.5}
                            borderRadius="md"
                            fontSize="xs"
                            whiteSpace="nowrap"
                            maxW="260px"
                            overflow="hidden"
                            textOverflow="ellipsis"
                            pointerEvents="none"
                            zIndex={15}
                        >
                            {hoverLabel}
                        </Box>
                    )}

                    {/* Track */}
                    <Box
                        w="100%"
                        h="5px"
                        bg={compact ? 'rgba(255,255,255,0.22)' : 'var(--bg-tertiary)'}
                        borderRadius="full"
                        position="relative"
                        overflow="visible"
                    >
                        {/* Played fill */}
                        <Box
                            h="100%"
                            w={`${progressPercent}%`}
                            bg="var(--accent)"
                            borderRadius="full"
                        />

                        {/* Chapter tick markers */}
                        {chapters.map((ch) => {
                            const leftPct = (ch.timeSeconds / safeDuration) * 100;
                            if (leftPct <= 0 || leftPct >= 100) return null;
                            return (
                                <Box
                                    key={`ch-${ch.timeSeconds}`}
                                    position="absolute"
                                    top="-1px"
                                    left={`${leftPct}%`}
                                    w="2px"
                                    h="7px"
                                    bg={compact ? 'rgba(255,255,255,0.75)' : 'var(--text-secondary)'}
                                    transform="translateX(-50%)"
                                    pointerEvents="none"
                                />
                            );
                        })}

                        {/* Saved note bookmark dots */}
                        {notes.map((note) => {
                            const leftPct = Math.max(0, Math.min(100, (note.timestampSeconds / safeDuration) * 100));
                            return (
                                <Box
                                    key={`note-${note.id}`}
                                    position="absolute"
                                    top="50%"
                                    left={`${leftPct}%`}
                                    w="7px"
                                    h="7px"
                                    borderRadius="full"
                                    bg="#f59e0b"
                                    border="1px solid black"
                                    transform="translate(-50%, -50%)"
                                    pointerEvents="none"
                                />
                            );
                        })}

                        {/* Playhead thumb */}
                        <Box
                            position="absolute"
                            top="50%"
                            left={`${progressPercent}%`}
                            w="11px"
                            h="11px"
                            borderRadius="full"
                            bg="white"
                            boxShadow="0 0 4px rgba(0,0,0,0.6)"
                            transform="translate(-50%, -50%)"
                            pointerEvents="none"
                        />
                    </Box>
                </Box>

                <Text
                    fontSize="xs"
                    fontFamily="mono"
                    color={compact ? 'rgba(255,255,255,0.7)' : 'var(--text-muted)'}
                    minW="40px"
                    textAlign="right"
                    flexShrink={0}
                >
                    {formatDuration(Math.floor(safeDuration))}
                </Text>
            </Flex>

            {currentChapter && (
                <Text
                    fontSize="xs"
                    color={compact ? 'rgba(255,255,255,0.8)' : 'var(--text-secondary)'}
                    mt={0.5}
                    lineClamp={1}
                >
                    Chapter: <Text as="span" color={compact ? 'white' : 'var(--text-primary)'} fontWeight="500">{currentChapter.title}</Text>
                </Text>
            )}
        </Box>
    );
}
