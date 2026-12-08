import { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Flex, IconButton, Button, Text } from '@chakra-ui/react';
import {
    Play,
    Pause,
    SkipBack,
    SkipForward,
    RotateCcw,
    RotateCw,
    Volume2,
    Volume1,
    VolumeX,
    ChevronLeft,
    ChevronRight,
    Captions,
    Settings,
    MoreVertical,
    Repeat,
    RectangleHorizontal,
    PictureInPicture2,
    Maximize,
    Minimize,
} from 'lucide-react';
import type { VideoChapter, VideoNote } from '../../db/db';
import { formatDuration } from '../../utils/duration';
import { PlayerTimeline } from './PlayerTimeline';
import { PLAYBACK_RATES } from './playerConstants';
import { findCurrentChapterIndex } from './playbackControlsLogic';

interface PlayerYouTubeBarProps {
    visible: boolean;
    isPlaying: boolean;
    isFullscreen: boolean;
    theaterMode: boolean;
    focusMode?: boolean;
    miniPlayer?: boolean;
    captionsEnabled: boolean;
    currentTime: number;
    duration: number;
    chapters: VideoChapter[];
    notes: VideoNote[];
    volume: number;
    isMuted: boolean;
    playbackRate: number;
    loopA?: number | null;
    loopB?: number | null;
    hasPrev: boolean;
    hasNext: boolean;
    onTogglePlayPause: () => void;
    onPrevVideo: () => void;
    onNextVideo: () => void;
    onSeekRelative: (delta: number) => void;
    onSeekTo: (seconds: number) => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onSetSpeed: (rate: number) => void;
    onSetLoopA?: () => void;
    onSetLoopB?: () => void;
    onClearLoop?: () => void;
    onPrevChapter?: () => void;
    onNextChapter?: () => void;
    onToggleCaptions: () => void;
    onOpenChapters: () => void;
    onToggleTheater: () => void;
    onToggleMiniPlayer?: () => void;
    onToggleFullscreen: () => void;
}

export function PlayerYouTubeBar({
    visible,
    isPlaying,
    isFullscreen,
    theaterMode,
    focusMode = false,
    miniPlayer = false,
    captionsEnabled,
    currentTime,
    duration,
    chapters,
    notes,
    volume,
    isMuted,
    playbackRate,
    loopA = null,
    loopB = null,
    hasPrev,
    hasNext,
    onTogglePlayPause,
    onPrevVideo,
    onNextVideo,
    onSeekRelative,
    onSeekTo,
    onToggleMute,
    onVolumeChange,
    onSetSpeed,
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
    onPrevChapter,
    onNextChapter,
    onToggleCaptions,
    onOpenChapters,
    onToggleTheater,
    onToggleMiniPlayer,
    onToggleFullscreen,
}: PlayerYouTubeBarProps) {
    const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
    const [moreMenuOpen, setMoreMenuOpen] = useState(false);
    const [volumeHovered, setVolumeHovered] = useState(false);
    const menusContainerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!speedMenuOpen && !moreMenuOpen) return;

        const handlePointerDown = (e: PointerEvent) => {
            if (menusContainerRef.current && !menusContainerRef.current.contains(e.target as Node)) {
                setSpeedMenuOpen(false);
                setMoreMenuOpen(false);
            }
        };

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                e.stopPropagation();
                setSpeedMenuOpen(false);
                setMoreMenuOpen(false);
            }
        };

        document.addEventListener('pointerdown', handlePointerDown);
        window.addEventListener('keydown', handleKeyDown, true);
        return () => {
            document.removeEventListener('pointerdown', handlePointerDown);
            window.removeEventListener('keydown', handleKeyDown, true);
        };
    }, [speedMenuOpen, moreMenuOpen]);

    const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

    const currentChapterIdx = useMemo(
        () => findCurrentChapterIndex(chapters, currentTime),
        [chapters, currentTime],
    );
    const currentChapter = currentChapterIdx >= 0 ? (chapters[currentChapterIdx] ?? null) : null;
    const hasChapters = chapters.length > 0;
    const hasNextChapter = hasChapters && currentChapterIdx < chapters.length - 1;
    const hasCompleteLoop = loopA !== null && loopB !== null && loopB > loopA;

    return (
        <Box
            position="absolute"
            left={0}
            right={0}
            bottom={0}
            pt={10}
            pb={2}
            px={{ base: 2.5, md: 3.5 }}
            bg="linear-gradient(to top, rgba(0,0,0,0.88) 0%, rgba(0,0,0,0.48) 60%, transparent 100%)"
            zIndex={9}
            opacity={visible || speedMenuOpen || moreMenuOpen ? 1 : 0}
            pointerEvents={visible || speedMenuOpen || moreMenuOpen ? 'auto' : 'none'}
            transition="opacity 0.18s ease"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
        >
            <PlayerTimeline
                currentTime={currentTime}
                duration={duration}
                chapters={chapters}
                notes={notes}
                loopA={loopA}
                loopB={loopB}
                onSeek={onSeekTo}
            />

            <Flex align="center" justify="space-between" gap={{ base: 1.5, sm: 2 }} mt={0.5}>
                {/* Left controls */}
                <Flex align="center" gap={{ base: 0.5, md: 1 }} minW={0} flex={1} overflow="hidden">
                    <IconButton
                        aria-label={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                        size="sm"
                        minW={{ base: '30px', md: '32px' }}
                        minH={{ base: '32px', md: '32px' }}
                        variant="ghost"
                        color="white"
                        _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                        onClick={onTogglePlayPause}
                    >
                        {isPlaying ? <Pause size={18} fill="white" /> : <Play size={18} fill="white" />}
                    </IconButton>

                    {hasPrev && (
                        <IconButton
                            aria-label="Previous video"
                            size="sm"
                            minW={{ base: '28px', md: '32px' }}
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                            onClick={onPrevVideo}
                            display={{ base: 'none', sm: 'inline-flex' }}
                        >
                            <SkipBack size={15} fill="white" />
                        </IconButton>
                    )}

                    {hasNext && (
                        <IconButton
                            aria-label="Next video"
                            size="sm"
                            minW={{ base: '28px', md: '32px' }}
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                            onClick={onNextVideo}
                            display={{ base: 'none', sm: 'inline-flex' }}
                        >
                            <SkipForward size={15} fill="white" />
                        </IconButton>
                    )}

                    <IconButton
                        aria-label="Rewind 10s (J)"
                        size="sm"
                        variant="ghost"
                        color="rgba(255,255,255,0.85)"
                        _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                        onClick={() => onSeekRelative(-10)}
                        display={{ base: 'none', sm: 'inline-flex' }}
                    >
                        <RotateCcw size={15} />
                    </IconButton>

                    <IconButton
                        aria-label="Forward 10s (L)"
                        size="sm"
                        variant="ghost"
                        color="rgba(255,255,255,0.85)"
                        _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                        onClick={() => onSeekRelative(10)}
                        display={{ base: 'none', sm: 'inline-flex' }}
                    >
                        <RotateCw size={15} />
                    </IconButton>

                    {/* Expandable Volume */}
                    <Flex
                        align="center"
                        gap={1}
                        onMouseEnter={() => setVolumeHovered(true)}
                        onMouseLeave={() => setVolumeHovered(false)}
                    >
                        <IconButton
                            aria-label={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                            size="sm"
                            minW={{ base: '28px', md: '32px' }}
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                            onClick={onToggleMute}
                        >
                            <VolumeIcon size={16} />
                        </IconButton>
                        <Box
                            w={volumeHovered ? '68px' : { base: '0px', md: '56px' }}
                            overflow="hidden"
                            transition="width 0.18s ease"
                            display={{ base: 'none', md: 'flex' }}
                            alignItems="center"
                        >
                            <input
                                type="range"
                                min={0}
                                max={100}
                                value={isMuted ? 0 : volume}
                                onChange={(e) => onVolumeChange(Number(e.target.value))}
                                aria-label="Volume"
                                style={{ width: '56px', accentColor: '#ffffff', cursor: 'pointer' }}
                            />
                        </Box>
                    </Flex>

                    {/* Timestamp */}
                    <Text
                        fontSize={{ base: '2xs', sm: 'xs' }}
                        fontFamily="mono"
                        color="rgba(255,255,255,0.9)"
                        ml={1}
                        whiteSpace="nowrap"
                    >
                        {formatDuration(Math.floor(currentTime))} / {formatDuration(Math.floor(duration))}
                        {focusMode && duration > 0 && (
                            <Text as="span" color="rgba(255,255,255,0.6)">
                                {' '}· {Math.min(100, Math.round((currentTime / duration) * 100))}%
                            </Text>
                        )}
                    </Text>

                    {/* Chapter pill + prev/next (hidden on narrow mobile, use More menu) */}
                    {!focusMode && hasChapters && (
                        <Flex align="center" gap={0.5} ml={1} display={{ base: 'none', md: 'flex' }}>
                            {onPrevChapter && (
                                <IconButton
                                    aria-label="Previous chapter (P)"
                                    size="xs"
                                    variant="ghost"
                                    color="rgba(255,255,255,0.85)"
                                    _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                                    onClick={onPrevChapter}
                                    title="Previous chapter (P)"
                                >
                                    <ChevronLeft size={14} />
                                </IconButton>
                            )}
                            {currentChapter && (
                                <Button
                                    size="xs"
                                    h="26px"
                                    px={2.5}
                                    borderRadius="full"
                                    bg="rgba(255, 255, 255, 0.14)"
                                    color="white"
                                    _hover={{ bg: 'rgba(255, 255, 255, 0.24)' }}
                                    onClick={onOpenChapters}
                                    maxW={{ md: '160px', lg: '210px' }}
                                    gap={1}
                                >
                                    <Text truncate fontSize="xs" fontWeight="500">
                                        {currentChapter.title}
                                    </Text>
                                    <ChevronRight size={13} style={{ flexShrink: 0 }} />
                                </Button>
                            )}
                            {onNextChapter && (
                                <IconButton
                                    aria-label="Next chapter (N)"
                                    size="xs"
                                    variant="ghost"
                                    color="rgba(255,255,255,0.85)"
                                    _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                                    disabled={!hasNextChapter}
                                    onClick={onNextChapter}
                                    title="Next chapter (N)"
                                >
                                    <ChevronRight size={14} />
                                </IconButton>
                            )}
                        </Flex>
                    )}
                </Flex>

                {/* Right controls */}
                <Flex
                    ref={menusContainerRef}
                    align="center"
                    gap={{ base: 0.5, md: 1 }}
                    position="relative"
                    flexShrink={0}
                >
                    {!focusMode && (
                        <IconButton
                            aria-label="Toggle captions"
                            size="sm"
                            variant="ghost"
                            color={captionsEnabled ? 'white' : 'rgba(255,255,255,0.75)'}
                            bg={captionsEnabled ? 'rgba(255,255,255,0.18)' : 'transparent'}
                            _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                            onClick={onToggleCaptions}
                            display={{ base: 'none', sm: 'inline-flex' }}
                            title="Subtitles / Captions"
                        >
                            <Captions size={17} />
                        </IconButton>
                    )}

                    {/* Playback speed menu */}
                    <Box position="relative">
                        <Button
                            size="xs"
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                            onClick={() => {
                                setMoreMenuOpen(false);
                                setSpeedMenuOpen((prev) => !prev);
                            }}
                            px={2}
                            gap={1}
                            title="Playback speed ([ / ] or , / .)"
                        >
                            <Settings size={15} />
                            <Text fontSize="xs" fontFamily="mono">{playbackRate}x</Text>
                        </Button>

                        {speedMenuOpen && (
                            <Box
                                position="absolute"
                                bottom="38px"
                                right={0}
                                bg="rgba(20, 20, 24, 0.96)"
                                borderWidth="1px"
                                borderColor="rgba(255,255,255,0.14)"
                                borderRadius="lg"
                                p={1.5}
                                minW="110px"
                                boxShadow="xl"
                                zIndex={20}
                            >
                                <Text fontSize="2xs" color="var(--text-secondary)" px={2} py={1} fontWeight="600">
                                    Speed
                                </Text>
                                {PLAYBACK_RATES.map((rate) => {
                                    const active = playbackRate === rate;
                                    return (
                                        <Button
                                            key={rate}
                                            size="xs"
                                            w="100%"
                                            justifyContent="space-between"
                                            variant="ghost"
                                            bg={active ? 'rgba(255,255,255,0.14)' : 'transparent'}
                                            color={active ? 'white' : 'var(--text-secondary)'}
                                            _hover={{ bg: 'rgba(255,255,255,0.1)', color: 'white' }}
                                            onClick={() => {
                                                onSetSpeed(rate);
                                                setSpeedMenuOpen(false);
                                            }}
                                            fontFamily="mono"
                                        >
                                            {rate}x {active ? '✓' : ''}
                                        </Button>
                                    );
                                })}
                            </Box>
                        )}
                    </Box>

                    {/* Overflow / Study tools menu (ensures all controls work at 360px & in Focus Mode) */}
                    <Box position="relative">
                        <IconButton
                            aria-label="More playback controls"
                            size="sm"
                            variant="ghost"
                            color={moreMenuOpen || hasCompleteLoop ? '#7dd3fc' : 'rgba(255,255,255,0.85)'}
                            _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                            onClick={() => {
                                setSpeedMenuOpen(false);
                                setMoreMenuOpen((prev) => !prev);
                            }}
                            title="More controls (loop, chapters)"
                        >
                            <MoreVertical size={16} />
                        </IconButton>

                        {moreMenuOpen && (
                            <Box
                                position="absolute"
                                bottom="38px"
                                right={0}
                                bg="rgba(20, 20, 24, 0.98)"
                                borderWidth="1px"
                                borderColor="rgba(255,255,255,0.16)"
                                borderRadius="lg"
                                p={2.5}
                                w="230px"
                                boxShadow="xl"
                                zIndex={22}
                            >
                                {(onSetLoopA || onSetLoopB) && (
                                    <Box mb={2.5}>
                                        <Flex align="center" justify="space-between" mb={1.5}>
                                            <Flex align="center" gap={1} color="var(--text-secondary)">
                                                <Repeat size={12} />
                                                <Text fontSize="2xs" fontWeight="600" textTransform="uppercase">
                                                    A–B Loop
                                                </Text>
                                            </Flex>
                                            {hasCompleteLoop && (
                                                <Text fontSize="2xs" fontFamily="mono" color="#7dd3fc">
                                                    {formatDuration(loopA)}–{formatDuration(loopB)}
                                                </Text>
                                            )}
                                        </Flex>
                                        <Flex gap={1.5}>
                                            {onSetLoopA && (
                                                <Button
                                                    type="button"
                                                    size="xs"
                                                    flex={1}
                                                    variant="outline"
                                                    borderColor={loopA !== null ? '#38bdf8' : 'rgba(255,255,255,0.18)'}
                                                    color={loopA !== null ? '#7dd3fc' : 'white'}
                                                    _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                                    onClick={onSetLoopA}
                                                >
                                                    {loopA !== null ? `A ${formatDuration(loopA)}` : 'Set A'}
                                                </Button>
                                            )}
                                            {onSetLoopB && (
                                                <Button
                                                    type="button"
                                                    size="xs"
                                                    flex={1}
                                                    variant="outline"
                                                    borderColor={loopB !== null ? '#38bdf8' : 'rgba(255,255,255,0.18)'}
                                                    color={loopB !== null ? '#7dd3fc' : 'white'}
                                                    _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                                    onClick={onSetLoopB}
                                                >
                                                    {loopB !== null ? `B ${formatDuration(loopB)}` : 'Set B'}
                                                </Button>
                                            )}
                                            {onClearLoop && (loopA !== null || loopB !== null) && (
                                                <Button
                                                    type="button"
                                                    size="xs"
                                                    variant="ghost"
                                                    color="var(--text-secondary)"
                                                    _hover={{ color: 'white', bg: 'rgba(255,255,255,0.1)' }}
                                                    onClick={onClearLoop}
                                                >
                                                    Clear
                                                </Button>
                                            )}
                                        </Flex>
                                    </Box>
                                )}

                                {(onPrevChapter || onNextChapter) && (
                                    <Box mb={2.5} pt={2} borderTopWidth="1px" borderColor="rgba(255,255,255,0.1)">
                                        <Text fontSize="2xs" fontWeight="600" textTransform="uppercase" color="var(--text-secondary)" mb={1.5}>
                                            Chapters
                                        </Text>
                                        <Flex gap={1.5}>
                                            <Button
                                                type="button"
                                                size="xs"
                                                flex={1}
                                                variant="outline"
                                                borderColor="rgba(255,255,255,0.18)"
                                                color="white"
                                                _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                                disabled={!hasChapters}
                                                onClick={() => {
                                                    onPrevChapter?.();
                                                    setMoreMenuOpen(false);
                                                }}
                                            >
                                                Prev
                                            </Button>
                                            <Button
                                                type="button"
                                                size="xs"
                                                flex={1}
                                                variant="outline"
                                                borderColor="rgba(255,255,255,0.18)"
                                                color="white"
                                                _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                                disabled={!hasChapters || !hasNextChapter}
                                                onClick={() => {
                                                    onNextChapter?.();
                                                    setMoreMenuOpen(false);
                                                }}
                                            >
                                                Next
                                            </Button>
                                        </Flex>
                                    </Box>
                                )}

                                <Flex direction="column" gap={1} pt={2} borderTopWidth="1px" borderColor="rgba(255,255,255,0.1)">
                                    <Flex gap={1.5} display={{ base: 'flex', sm: 'none' }}>
                                        <Button
                                            type="button"
                                            size="xs"
                                            flex={1}
                                            variant="ghost"
                                            color="white"
                                            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                            onClick={() => onSeekRelative(-10)}
                                        >
                                            -10s
                                        </Button>
                                        <Button
                                            type="button"
                                            size="xs"
                                            flex={1}
                                            variant="ghost"
                                            color="white"
                                            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                            onClick={() => onSeekRelative(10)}
                                        >
                                            +10s
                                        </Button>
                                    </Flex>
                                    {!focusMode && (
                                        <Button
                                            type="button"
                                            size="xs"
                                            justifyContent="flex-start"
                                            variant="ghost"
                                            color="white"
                                            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                            onClick={() => {
                                                onToggleCaptions();
                                                setMoreMenuOpen(false);
                                            }}
                                        >
                                            {captionsEnabled ? 'Captions: On' : 'Captions: Off'}
                                        </Button>
                                    )}
                                    {!isFullscreen && !focusMode && onToggleMiniPlayer && (
                                        <Button
                                            type="button"
                                            size="xs"
                                            justifyContent="flex-start"
                                            variant="ghost"
                                            color="white"
                                            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                            onClick={() => {
                                                onToggleMiniPlayer();
                                                setMoreMenuOpen(false);
                                            }}
                                        >
                                            {miniPlayer ? 'Restore player size' : 'Mini player'}
                                        </Button>
                                    )}
                                </Flex>
                            </Box>
                        )}
                    </Box>

                    {!isFullscreen && !focusMode && onToggleMiniPlayer && (
                        <IconButton
                            aria-label={miniPlayer ? 'Restore player size' : 'Mini player'}
                            size="sm"
                            variant="ghost"
                            color={miniPlayer ? 'white' : 'rgba(255,255,255,0.85)'}
                            _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                            onClick={onToggleMiniPlayer}
                            display={{ base: 'none', sm: 'inline-flex' }}
                            title={miniPlayer ? 'Restore player size' : 'Mini player'}
                        >
                            <PictureInPicture2 size={16} />
                        </IconButton>
                    )}

                    {!isFullscreen && !focusMode && (
                        <IconButton
                            aria-label={theaterMode ? 'Default view' : 'Theater mode'}
                            size="sm"
                            variant="ghost"
                            color={theaterMode ? 'white' : 'rgba(255,255,255,0.85)'}
                            _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                            onClick={onToggleTheater}
                            display={{ base: 'none', md: 'inline-flex' }}
                            title={theaterMode ? 'Default view' : 'Theater mode'}
                        >
                            <RectangleHorizontal size={17} />
                        </IconButton>
                    )}

                    <IconButton
                        aria-label={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
                        size="sm"
                        variant="ghost"
                        color="white"
                        _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                        onClick={onToggleFullscreen}
                        title={isFullscreen ? 'Exit fullscreen (F)' : 'Fullscreen (F)'}
                    >
                        {isFullscreen ? <Minimize size={17} /> : <Maximize size={17} />}
                    </IconButton>
                </Flex>
            </Flex>
        </Box>
    );
}
