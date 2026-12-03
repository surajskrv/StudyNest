import { useState, useMemo } from 'react';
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
    ChevronRight,
    Captions,
    Settings,
    RectangleHorizontal,
    PictureInPicture2,
    Maximize,
    Minimize,
} from 'lucide-react';
import type { VideoChapter, VideoNote } from '../../db/db';
import { formatDuration } from '../../utils/duration';
import { PlayerTimeline } from './PlayerTimeline';
import { PLAYBACK_RATES } from './playerConstants';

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
    onToggleCaptions,
    onOpenChapters,
    onToggleTheater,
    onToggleMiniPlayer,
    onToggleFullscreen,
}: PlayerYouTubeBarProps) {
    const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
    const [volumeHovered, setVolumeHovered] = useState(false);

    const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

    const currentChapter = useMemo(() => {
        if (chapters.length === 0) return null;
        let active: VideoChapter | null = null;
        for (const ch of chapters) {
            if (ch.timeSeconds <= currentTime + 1) active = ch;
            else break;
        }
        return active;
    }, [chapters, currentTime]);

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
            opacity={visible || speedMenuOpen ? 1 : 0}
            pointerEvents={visible || speedMenuOpen ? 'auto' : 'none'}
            transition="opacity 0.18s ease"
            onClick={(e) => e.stopPropagation()}
            onDoubleClick={(e) => e.stopPropagation()}
        >
            <PlayerTimeline
                currentTime={currentTime}
                duration={duration}
                chapters={chapters}
                notes={notes}
                onSeek={onSeekTo}
            />

            <Flex align="center" justify="space-between" gap={{ base: 1, sm: 2 }} mt={0.5}>
                {/* Left controls */}
                <Flex align="center" gap={{ base: 0, md: 1 }} minW={0}>
                    <IconButton
                        aria-label={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
                        size="sm"
                        minW={{ base: '34px', md: '32px' }}
                        minH={{ base: '34px', md: '32px' }}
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
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                            onClick={onPrevVideo}
                        >
                            <SkipBack size={16} fill="white" />
                        </IconButton>
                    )}

                    {hasNext && (
                        <IconButton
                            aria-label="Next video"
                            size="sm"
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                            onClick={onNextVideo}
                        >
                            <SkipForward size={16} fill="white" />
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
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.14)' }}
                            onClick={onToggleMute}
                        >
                            <VolumeIcon size={17} />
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
                        fontSize="xs"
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

                    {/* Chapter pill (hidden in Focus Mode) */}
                    {!focusMode && currentChapter && (
                        <Button
                            size="xs"
                            h="26px"
                            ml={1.5}
                            px={2.5}
                            borderRadius="full"
                            bg="rgba(255, 255, 255, 0.14)"
                            color="white"
                            _hover={{ bg: 'rgba(255, 255, 255, 0.24)' }}
                            onClick={onOpenChapters}
                            maxW={{ base: '120px', sm: '210px' }}
                            display={{ base: 'none', sm: 'inline-flex' }}
                            gap={1}
                        >
                            <Text truncate fontSize="xs" fontWeight="500">
                                {currentChapter.title}
                            </Text>
                            <ChevronRight size={13} style={{ flexShrink: 0 }} />
                        </Button>
                    )}
                </Flex>

                {/* Right controls */}
                <Flex align="center" gap={{ base: 0.5, md: 1 }} position="relative">
                    {!focusMode && (
                        <IconButton
                            aria-label="Toggle captions"
                            size="sm"
                            variant="ghost"
                            color={captionsEnabled ? 'white' : 'rgba(255,255,255,0.75)'}
                            bg={captionsEnabled ? 'rgba(255,255,255,0.18)' : 'transparent'}
                            _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                            onClick={onToggleCaptions}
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
                            onClick={() => setSpeedMenuOpen((prev) => !prev)}
                            px={2}
                            gap={1}
                            title="Playback speed ([ / ])"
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
                                <Text fontSize="2xs" color="var(--text-muted)" px={2} py={1} fontWeight="600">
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

                    {!isFullscreen && !focusMode && onToggleMiniPlayer && (
                        <IconButton
                            aria-label={miniPlayer ? 'Restore player size' : 'Mini player'}
                            size="sm"
                            variant="ghost"
                            color={miniPlayer ? 'white' : 'rgba(255,255,255,0.85)'}
                            _hover={{ bg: 'rgba(255,255,255,0.14)', color: 'white' }}
                            onClick={onToggleMiniPlayer}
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
