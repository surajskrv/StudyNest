import { useState, useRef, useMemo } from 'react';
import { Box } from '@chakra-ui/react';
import type { VideoChapter, VideoNote } from '../../db/db';
import { formatDuration } from '../../utils/duration';

interface PlayerTimelineProps {
    currentTime: number;
    duration: number;
    chapters?: VideoChapter[];
    notes?: VideoNote[];
    loopA?: number | null;
    loopB?: number | null;
    onSeek: (seconds: number) => void;
}

interface TimelineSegment {
    start: number;
    end: number;
    title: string | null;
}

export function PlayerTimeline({
    currentTime,
    duration,
    chapters = [],
    notes = [],
    loopA = null,
    loopB = null,
    onSeek,
}: PlayerTimelineProps) {
    const barRef = useRef<HTMLDivElement | null>(null);
    const [hoverState, setHoverState] = useState<{ percent: number; seconds: number } | null>(null);

    const safeDuration = Math.max(0, duration);
    const safeCurrent = Math.max(0, Math.min(safeDuration || currentTime, currentTime));
    const progressPercent = safeDuration > 0 ? Math.min(100, (safeCurrent / safeDuration) * 100) : 0;

    const segments = useMemo<TimelineSegment[]>(() => {
        if (safeDuration <= 0) return [];
        if (chapters.length === 0) {
            return [{ start: 0, end: safeDuration, title: null }];
        }

        const valid = chapters.filter((c) => c.timeSeconds >= 0 && c.timeSeconds < safeDuration);
        if (valid.length === 0) {
            return [{ start: 0, end: safeDuration, title: null }];
        }

        const result: TimelineSegment[] = [];
        const first = valid[0];
        if (first && first.timeSeconds > 0) {
            result.push({ start: 0, end: first.timeSeconds, title: null });
        }

        for (let i = 0; i < valid.length; i++) {
            const cur = valid[i];
            if (!cur) continue;
            const next = valid[i + 1];
            const end = next ? Math.min(safeDuration, next.timeSeconds) : safeDuration;
            if (end > cur.timeSeconds) {
                result.push({ start: cur.timeSeconds, end, title: cur.title });
            }
        }
        return result;
    }, [chapters, safeDuration]);

    const hoverLabel = useMemo(() => {
        if (!hoverState) return null;
        const matchedNote = notes.find((n) => Math.abs(n.timestampSeconds - hoverState.seconds) <= 4);
        let matchedChapter: VideoChapter | null = null;
        for (const ch of chapters) {
            if (ch.timeSeconds <= hoverState.seconds) matchedChapter = ch;
            else break;
        }
        const detail = matchedNote ? `Note: ${matchedNote.content}` : matchedChapter?.title ?? null;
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
        if (info) onSeek(info.seconds);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const info = getTimeFromClientX(e.clientX);
        if (info) setHoverState(info);
    };

    if (safeDuration <= 0) return null;

    return (
        <Box
            ref={barRef}
            position="relative"
            w="100%"
            h="16px"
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
            css={{
                '&:hover .yt-track': { height: '5px' },
                '&:hover .yt-thumb': { transform: 'translate(-50%, -50%) scale(1.15)' },
            }}
        >
            {hoverState && hoverLabel && (
                <Box
                    position="absolute"
                    bottom="22px"
                    left={`${Math.max(8, Math.min(92, hoverState.percent))}%`}
                    transform="translateX(-50%)"
                    bg="rgba(15, 15, 18, 0.94)"
                    color="white"
                    borderWidth="1px"
                    borderColor="rgba(255,255,255,0.18)"
                    px={2.5}
                    py={1}
                    borderRadius="md"
                    fontSize="xs"
                    fontWeight="500"
                    whiteSpace="nowrap"
                    maxW="260px"
                    overflow="hidden"
                    textOverflow="ellipsis"
                    pointerEvents="none"
                    zIndex={20}
                >
                    {hoverLabel}
                </Box>
            )}

            {/* Segmented YouTube-style track */}
            <Box
                className="yt-track"
                w="100%"
                h="3.5px"
                display="flex"
                gap="2px"
                position="relative"
                transition="height 0.12s ease"
            >
                {segments.map((seg) => {
                    const segWidthPct = ((seg.end - seg.start) / safeDuration) * 100;
                    const segPlayedPct =
                        safeCurrent <= seg.start
                            ? 0
                            : safeCurrent >= seg.end
                              ? 100
                              : ((safeCurrent - seg.start) / (seg.end - seg.start)) * 100;
                    const hoverSec = hoverState?.seconds ?? -1;
                    const segHoverPct =
                        hoverSec <= seg.start
                            ? 0
                            : hoverSec >= seg.end
                              ? 100
                              : ((hoverSec - seg.start) / (seg.end - seg.start)) * 100;

                    return (
                        <Box
                            key={`${seg.start}-${seg.end}`}
                            w={`${segWidthPct}%`}
                            h="100%"
                            bg="rgba(255, 255, 255, 0.28)"
                            borderRadius="full"
                            position="relative"
                            overflow="hidden"
                        >
                            {segHoverPct > 0 && (
                                <Box
                                    position="absolute"
                                    inset={0}
                                    w={`${segHoverPct}%`}
                                    bg="rgba(255, 255, 255, 0.45)"
                                />
                            )}
                            {segPlayedPct > 0 && (
                                <Box
                                    position="absolute"
                                    inset={0}
                                    w={`${segPlayedPct}%`}
                                    bg="#ff0033"
                                />
                            )}
                        </Box>
                    );
                })}

                {/* A-B Loop highlight range */}
                {loopA !== null && loopB !== null && loopB > loopA && (() => {
                    const startPct = Math.max(0, Math.min(100, (loopA / safeDuration) * 100));
                    const endPct = Math.max(startPct, Math.min(100, (loopB / safeDuration) * 100));
                    return (
                        <>
                            <Box
                                position="absolute"
                                top="-1px"
                                bottom="-1px"
                                left={`${startPct}%`}
                                width={`${Math.max(0.5, endPct - startPct)}%`}
                                bg="rgba(56, 189, 248, 0.55)"
                                borderRadius="full"
                                pointerEvents="none"
                                zIndex={2}
                            />
                            <Box
                                position="absolute"
                                top="50%"
                                left={`${startPct}%`}
                                w="3px"
                                h="10px"
                                bg="#38bdf8"
                                borderRadius="full"
                                transform="translate(-50%, -50%)"
                                pointerEvents="none"
                                zIndex={3}
                            />
                            <Box
                                position="absolute"
                                top="50%"
                                left={`${endPct}%`}
                                w="3px"
                                h="10px"
                                bg="#38bdf8"
                                borderRadius="full"
                                transform="translate(-50%, -50%)"
                                pointerEvents="none"
                                zIndex={3}
                            />
                        </>
                    );
                })()}

                {/* Saved note bookmark markers */}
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
                            bg="#facc15"
                            border="1px solid rgba(0,0,0,0.8)"
                            transform="translate(-50%, -50%)"
                            pointerEvents="none"
                        />
                    );
                })}

                {/* Red YouTube playhead dot */}
                <Box
                    className="yt-thumb"
                    position="absolute"
                    top="50%"
                    left={`${progressPercent}%`}
                    w="12px"
                    h="12px"
                    borderRadius="full"
                    bg="#ff0033"
                    boxShadow="0 0 6px rgba(0,0,0,0.65)"
                    transform="translate(-50%, -50%)"
                    transition="transform 0.12s ease"
                    pointerEvents="none"
                />
            </Box>
        </Box>
    );
}
