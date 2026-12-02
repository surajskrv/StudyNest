import { Box, Flex, Button, IconButton, Text } from '@chakra-ui/react';
import {
    Play,
    Pause,
    RotateCcw,
    RotateCw,
    CheckCircle2,
    Maximize,
    Volume2,
    Volume1,
    VolumeX,
} from 'lucide-react';
import type { VideoChapter, VideoNote } from '../../db/db';
import { PlayerTimeline } from './PlayerTimeline';
import { QUICK_SPEEDS } from './playerConstants';

interface PlayerControlBarProps {
    isPlaying: boolean;
    currentTime: number;
    duration: number;
    chapters?: VideoChapter[];
    notes?: VideoNote[];
    volume: number;
    isMuted: boolean;
    playbackRate: number;
    watched?: boolean;
    showWatchedButton: boolean;
    onTogglePlayPause: () => void;
    onSeekRelative: (delta: number) => void;
    onSeekTo: (seconds: number) => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onSetSpeed: (rate: number) => void;
    onToggleWatched?: () => void;
    onToggleFullscreen: () => void;
}

export function PlayerControlBar({
    isPlaying,
    currentTime,
    duration,
    chapters,
    notes,
    volume,
    isMuted,
    playbackRate,
    watched = false,
    showWatchedButton,
    onTogglePlayPause,
    onSeekRelative,
    onSeekTo,
    onToggleMute,
    onVolumeChange,
    onSetSpeed,
    onToggleWatched,
    onToggleFullscreen,
}: PlayerControlBarProps) {
    const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

    return (
        <Box
            mt={3}
            p={2.5}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="lg"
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
                <Flex align="center" gap={1.5} wrap="wrap">
                    <Button
                        size="xs"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={onTogglePlayPause}
                        px={3}
                        gap={1}
                    >
                        {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                        {isPlaying ? 'Pause' : 'Play'}
                    </Button>
                    <Button
                        size="xs"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={() => onSeekRelative(-10)}
                        px={2.5}
                        gap={1}
                    >
                        <RotateCcw size={12} />
                        10s
                    </Button>
                    <Button
                        size="xs"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={() => onSeekRelative(10)}
                        px={2.5}
                        gap={1}
                    >
                        10s
                        <RotateCw size={12} />
                    </Button>

                    <Flex
                        align="center"
                        gap={1.5}
                        bg="var(--bg-tertiary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="md"
                        px={2}
                        h="26px"
                    >
                        <IconButton
                            aria-label={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                            size="xs"
                            variant="ghost"
                            h="20px"
                            w="20px"
                            minW="20px"
                            p={0}
                            color="var(--text-secondary)"
                            _hover={{ color: 'var(--text-primary)' }}
                            onClick={onToggleMute}
                        >
                            <VolumeIcon size={14} />
                        </IconButton>
                        <input
                            type="range"
                            min={0}
                            max={100}
                            value={isMuted ? 0 : volume}
                            onChange={(e) => onVolumeChange(Number(e.target.value))}
                            aria-label="Volume"
                            style={{ width: '68px', accentColor: 'var(--accent)', cursor: 'pointer' }}
                        />
                        <Text fontSize="xs" color="var(--text-muted)" fontFamily="mono" minW="30px">
                            {isMuted ? 0 : volume}%
                        </Text>
                    </Flex>
                </Flex>

                <Flex align="center" gap={1.5} wrap="wrap">
                    <Flex
                        align="center"
                        gap={1}
                        bg="var(--bg-tertiary)"
                        p={0.5}
                        borderRadius="md"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                    >
                        {QUICK_SPEEDS.map((rate) => {
                            const active = playbackRate === rate;
                            return (
                                <Button
                                    key={rate}
                                    size="xs"
                                    h="24px"
                                    minW="38px"
                                    px={1.5}
                                    fontSize="xs"
                                    fontFamily="mono"
                                    bg={active ? 'var(--accent)' : 'transparent'}
                                    color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                    _hover={{
                                        bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)',
                                        color: active ? 'var(--bg-primary)' : 'var(--text-primary)',
                                    }}
                                    onClick={() => onSetSpeed(rate)}
                                >
                                    {rate}x
                                </Button>
                            );
                        })}
                    </Flex>

                    {showWatchedButton && onToggleWatched && (
                        <Button
                            size="xs"
                            variant="outline"
                            borderColor={watched ? 'rgba(34, 197, 94, 0.4)' : 'var(--border-color)'}
                            bg={watched ? 'rgba(34, 197, 94, 0.15)' : 'transparent'}
                            color={watched ? 'var(--green)' : 'var(--text-secondary)'}
                            _hover={{ bg: watched ? 'rgba(34, 197, 94, 0.25)' : 'var(--bg-hover)' }}
                            onClick={onToggleWatched}
                            px={2.5}
                            gap={1.5}
                        >
                            <CheckCircle2 size={13} />
                            {watched ? 'Watched' : 'Mark Watched'}
                        </Button>
                    )}

                    <Button
                        size="xs"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={onToggleFullscreen}
                        title="Study Fullscreen (F)"
                        px={2.5}
                        gap={1.5}
                    >
                        <Maximize size={13} />
                        Fullscreen
                    </Button>
                </Flex>
            </Flex>
        </Box>
    );
}
