import { Box, Flex, Button, IconButton, Text } from '@chakra-ui/react';
import {
    Play,
    Pause,
    Minimize,
    Repeat,
    RotateCcw,
    ChevronRight,
    CheckCircle2,
    Volume2,
    Volume1,
    VolumeX,
} from 'lucide-react';
import type { VideoChapter, VideoNote } from '../../db/db';
import { formatDuration } from '../../utils/duration';
import { PlayerTimeline } from './PlayerTimeline';
import { QUICK_SPEEDS } from './playerConstants';

export function PlayerHudToast({ message }: { message: string }) {
    return (
        <Flex
            position="absolute"
            top={4}
            left="50%"
            transform="translateX(-50%)"
            bg="rgba(14, 14, 18, 0.88)"
            color="white"
            borderWidth="1px"
            borderColor="rgba(255, 255, 255, 0.15)"
            backdropFilter="blur(8px)"
            px={3.5}
            py={1.5}
            borderRadius="full"
            align="center"
            gap={2}
            zIndex={8}
            pointerEvents="none"
        >
            <Text fontSize="xs" fontWeight="600" fontFamily="mono">
                {message}
            </Text>
        </Flex>
    );
}

interface PlayerFullscreenHudProps {
    visible: boolean;
    isPlaying: boolean;
    currentTime: number;
    duration: number;
    chapters?: VideoChapter[];
    notes?: VideoNote[];
    volume: number;
    isMuted: boolean;
    playbackRate: number;
    loopA: number | null;
    loopB: number | null;
    onTogglePlayPause: () => void;
    onSeekRelative: (delta: number) => void;
    onSeekTo: (seconds: number) => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onSetSpeed: (rate: number) => void;
    onClearLoop: () => void;
    onExitFullscreen: () => void;
}

export function PlayerFullscreenHud({
    visible,
    isPlaying,
    currentTime,
    duration,
    chapters,
    notes,
    volume,
    isMuted,
    playbackRate,
    loopA,
    loopB,
    onTogglePlayPause,
    onSeekRelative,
    onSeekTo,
    onToggleMute,
    onVolumeChange,
    onSetSpeed,
    onClearLoop,
    onExitFullscreen,
}: PlayerFullscreenHudProps) {
    const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

    return (
        <Box
            position="absolute"
            bottom={4}
            left="50%"
            transform="translateX(-50%)"
            w={{ base: 'calc(100% - 24px)', md: 'min(960px, calc(100% - 48px))' }}
            bg="rgba(16, 16, 20, 0.92)"
            borderWidth="1px"
            borderColor="rgba(255, 255, 255, 0.14)"
            backdropFilter="blur(12px)"
            borderRadius="xl"
            px={3.5}
            py={2.5}
            zIndex={9}
            opacity={visible ? 1 : 0}
            pointerEvents={visible ? 'auto' : 'none'}
            transition="opacity 0.2s ease"
        >
            <Box mb={2}>
                <PlayerTimeline
                    currentTime={currentTime}
                    duration={duration}
                    chapters={chapters}
                    notes={notes}
                    onSeek={onSeekTo}
                />
            </Box>

            <Flex align="center" justify="space-between" gap={2} wrap="wrap">
                <Flex align="center" gap={1.5}>
                    <Button
                        size="xs"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={onTogglePlayPause}
                        px={2.5}
                        gap={1}
                    >
                        {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                        {isPlaying ? 'Pause' : 'Play'}
                    </Button>
                    <Button
                        size="xs"
                        variant="outline"
                        borderColor="rgba(255,255,255,0.2)"
                        color="white"
                        _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                        onClick={() => onSeekRelative(-10)}
                        px={2}
                    >
                        -10s
                    </Button>
                    <Button
                        size="xs"
                        variant="outline"
                        borderColor="rgba(255,255,255,0.2)"
                        color="white"
                        _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                        onClick={() => onSeekRelative(10)}
                        px={2}
                    >
                        +10s
                    </Button>

                    <Flex align="center" gap={1.5} ml={1}>
                        <IconButton
                            aria-label={isMuted ? 'Unmute' : 'Mute'}
                            size="xs"
                            variant="ghost"
                            color="white"
                            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                            onClick={onToggleMute}
                        >
                            <VolumeIcon size={15} />
                        </IconButton>
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={isMuted ? 0 : volume}
                            onChange={(e) => onVolumeChange(Number(e.target.value))}
                            aria-label="Volume"
                            style={{ width: '72px', accentColor: '#ffffff', cursor: 'pointer' }}
                        />
                        <Text fontSize="xs" color="white" fontFamily="mono" minW="32px">
                            {isMuted ? 0 : volume}%
                        </Text>
                    </Flex>
                </Flex>

                <Flex align="center" gap={1.5} wrap="wrap">
                    <Flex align="center" gap={0.5} bg="rgba(255,255,255,0.08)" p={0.5} borderRadius="md">
                        {QUICK_SPEEDS.map((rate) => {
                            const active = playbackRate === rate;
                            return (
                                <Button
                                    key={rate}
                                    size="xs"
                                    h="22px"
                                    minW="34px"
                                    px={1}
                                    fontSize="xs"
                                    fontFamily="mono"
                                    bg={active ? 'white' : 'transparent'}
                                    color={active ? 'black' : 'white'}
                                    _hover={{ bg: active ? '#e5e5e5' : 'rgba(255,255,255,0.12)' }}
                                    onClick={() => onSetSpeed(rate)}
                                >
                                    {rate}x
                                </Button>
                            );
                        })}
                    </Flex>

                    {loopA !== null && loopB !== null && (
                        <Button
                            size="xs"
                            bg="rgba(34, 197, 94, 0.2)"
                            color="#4ade80"
                            borderWidth="1px"
                            borderColor="rgba(34, 197, 94, 0.4)"
                            onClick={onClearLoop}
                            px={2}
                            gap={1}
                        >
                            <Repeat size={12} />
                            {formatDuration(loopA)}–{formatDuration(loopB)}
                        </Button>
                    )}

                    <Button
                        size="xs"
                        variant="outline"
                        borderColor="rgba(255,255,255,0.2)"
                        color="white"
                        _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                        onClick={onExitFullscreen}
                        px={2.5}
                        gap={1}
                    >
                        <Minimize size={13} />
                        Exit
                    </Button>
                </Flex>
            </Flex>
        </Box>
    );
}

interface LectureCompleteOverlayProps {
    title: string;
    isFullscreen: boolean;
    hasNext: boolean;
    onReplay: () => void;
    onNext: () => void;
}

export function LectureCompleteOverlay({
    title,
    isFullscreen,
    hasNext,
    onReplay,
    onNext,
}: LectureCompleteOverlayProps) {
    return (
        <Flex
            position="absolute"
            inset={0}
            bg="rgba(10, 10, 14, 0.92)"
            backdropFilter="blur(6px)"
            direction="column"
            align="center"
            justify="center"
            gap={4}
            p={6}
            zIndex={10}
            borderRadius={isFullscreen ? 'none' : 'xl'}
        >
            <Flex align="center" gap={2} color="var(--green)">
                <CheckCircle2 size={24} />
                <Text fontSize="lg" fontWeight="700" color="var(--text-primary)">
                    Lecture Complete
                </Text>
            </Flex>
            <Text fontSize="sm" color="var(--text-secondary)" textAlign="center" maxW="420px">
                {title} — marked as watched.
            </Text>
            <Flex gap={3} wrap="wrap" justify="center">
                <Button
                    size="sm"
                    variant="outline"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    _hover={{ bg: 'var(--bg-hover)' }}
                    onClick={onReplay}
                    px={4}
                    gap={1.5}
                >
                    <RotateCcw size={14} />
                    Replay
                </Button>
                {hasNext && (
                    <Button
                        size="sm"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={onNext}
                        px={4}
                        gap={1.5}
                    >
                        Next Lecture
                        <ChevronRight size={14} />
                    </Button>
                )}
            </Flex>
        </Flex>
    );
}
