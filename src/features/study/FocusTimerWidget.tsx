import { useState, useRef, useEffect } from 'react';
import { Box, Button, Flex, IconButton, Input, Text } from '@chakra-ui/react';
import { Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { formatDuration } from '../../utils/duration';
import { FOCUS_TIMER_PRESETS } from './useFocusTimer';

interface FocusTimerWidgetProps {
    durationMinutes: number;
    secondsLeft: number;
    isRunning: boolean;
    isCompleted: boolean;
    pauseVideoOnEnd: boolean;
    progressPercent: number;
    onStart: () => void;
    onPause: () => void;
    onReset: () => void;
    onSelectMinutes: (minutes: number) => void;
    onTogglePauseVideoOnEnd: () => void;
}

export function FocusTimerWidget({
    durationMinutes,
    secondsLeft,
    isRunning,
    isCompleted,
    pauseVideoOnEnd,
    progressPercent,
    onStart,
    onPause,
    onReset,
    onSelectMinutes,
    onTogglePauseVideoOnEnd,
}: FocusTimerWidgetProps) {
    const [open, setOpen] = useState(false);
    const [customInput, setCustomInput] = useState(String(durationMinutes));
    const containerRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (!open) return;
        const onPointerDown = (e: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
                setOpen(false);
            }
        };
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setOpen(false);
        };
        document.addEventListener('mousedown', onPointerDown);
        window.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            window.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const applyCustom = () => {
        const parsed = Number.parseInt(customInput, 10);
        if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 180) {
            onSelectMinutes(parsed);
        }
    };

    const isModified = secondsLeft !== durationMinutes * 60;

    return (
        <Box ref={containerRef} position="relative">
            <Button
                size="xs"
                variant={isRunning ? 'solid' : 'outline'}
                bg={isRunning ? 'var(--accent)' : 'var(--bg-secondary)'}
                color={isRunning ? 'var(--bg-primary)' : isCompleted ? 'var(--green)' : 'var(--text-secondary)'}
                borderColor={isCompleted ? 'rgba(34, 197, 94, 0.45)' : 'var(--border-color)'}
                _hover={{
                    bg: isRunning ? 'var(--accent-hover)' : 'var(--bg-hover)',
                    color: isRunning ? 'var(--bg-primary)' : 'var(--text-primary)',
                }}
                onClick={() => {
                    setCustomInput(String(durationMinutes));
                    setOpen((prev) => !prev);
                }}
                px={2.5}
                gap={1.5}
                position="relative"
                overflow="hidden"
                title="Focus Timer (Pomodoro)"
            >
                <Timer size={13} />
                <Text fontSize="xs" fontFamily="mono" fontWeight="600">
                    {isRunning || isModified ? formatDuration(secondsLeft) : `${durationMinutes}m`}
                </Text>
                {(isRunning || isModified) && (
                    <Box
                        position="absolute"
                        bottom={0}
                        left={0}
                        right={0}
                        h="2px"
                        bg="rgba(128,128,128,0.25)"
                    >
                        <Box
                            h="100%"
                            bg={isRunning ? 'var(--bg-primary)' : 'var(--green)'}
                            w={`${progressPercent}%`}
                        />
                    </Box>
                )}
            </Button>

            {open && (
                <Box
                    position="absolute"
                    top="calc(100% + 8px)"
                    right={0}
                    w="268px"
                    maxW="calc(100vw - 24px)"
                    bg="var(--bg-secondary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    borderRadius="xl"
                    boxShadow="0 16px 40px rgba(0, 0, 0, 0.55)"
                    p={3.5}
                    zIndex={35}
                >
                    <Flex align="center" justify="space-between" mb={2.5}>
                        <Text fontSize="xs" fontWeight="600" color="var(--text-secondary)">
                            Focus Timer
                        </Text>
                        <Text fontSize="xs" fontFamily="mono" color="var(--text-muted)">
                            {progressPercent}%
                        </Text>
                    </Flex>

                    <Text
                        fontSize="2xl"
                        fontWeight="700"
                        fontFamily="mono"
                        color="var(--text-primary)"
                        textAlign="center"
                        my={1}
                    >
                        {formatDuration(secondsLeft)}
                    </Text>

                    <Box
                        w="100%"
                        h="5px"
                        bg="var(--bg-active)"
                        borderRadius="full"
                        overflow="hidden"
                        mb={3}
                    >
                        <Box
                            h="100%"
                            bg={isCompleted ? 'var(--green)' : 'var(--accent)'}
                            w={`${progressPercent}%`}
                            transition="width 0.3s ease"
                        />
                    </Box>

                    <Flex gap={2} justify="center" mb={3}>
                        <Button
                            size="xs"
                            flex={1}
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={isRunning ? onPause : onStart}
                            gap={1.5}
                            fontWeight="600"
                        >
                            {isRunning ? <Pause size={13} /> : <Play size={13} fill="currentColor" />}
                            {isRunning ? 'Pause' : isCompleted ? 'Restart' : 'Start'}
                        </Button>
                        <IconButton
                            aria-label="Reset timer"
                            size="xs"
                            variant="outline"
                            borderColor="var(--border-color)"
                            color="var(--text-secondary)"
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            onClick={onReset}
                        >
                            <RotateCcw size={13} />
                        </IconButton>
                    </Flex>

                    <Flex gap={1.5} align="center" mb={2.5}>
                        {FOCUS_TIMER_PRESETS.map((preset) => {
                            const active = durationMinutes === preset;
                            return (
                                <Button
                                    key={preset}
                                    size="xs"
                                    flex={1}
                                    variant={active ? 'solid' : 'outline'}
                                    bg={active ? 'var(--bg-active)' : 'var(--bg-tertiary)'}
                                    borderColor={active ? 'var(--border-hover)' : 'var(--border-color)'}
                                    color="var(--text-primary)"
                                    _hover={{ bg: 'var(--bg-hover)' }}
                                    onClick={() => {
                                        onSelectMinutes(preset);
                                        setCustomInput(String(preset));
                                    }}
                                >
                                    {preset}m
                                </Button>
                            );
                        })}
                        <Flex align="center" gap={1} flex={1.3}>
                            <Input
                                type="number"
                                min={1}
                                max={180}
                                value={customInput}
                                onChange={(e) => setCustomInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') applyCustom();
                                }}
                                onBlur={applyCustom}
                                size="xs"
                                h="26px"
                                textAlign="center"
                                bg="var(--bg-primary)"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                aria-label="Custom timer minutes"
                            />
                            <Text fontSize="2xs" color="var(--text-muted)">
                                min
                            </Text>
                        </Flex>
                    </Flex>

                    <Flex
                        as="button"
                        w="100%"
                        align="center"
                        justify="space-between"
                        pt={2}
                        borderTopWidth="1px"
                        borderColor="var(--border-color)"
                        onClick={onTogglePauseVideoOnEnd}
                        cursor="pointer"
                    >
                        <Text fontSize="xs" color="var(--text-secondary)">
                            Pause video when timer ends
                        </Text>
                        <Box
                            px={2}
                            py={0.5}
                            borderRadius="full"
                            fontSize="2xs"
                            fontWeight="600"
                            bg={pauseVideoOnEnd ? 'rgba(34, 197, 94, 0.16)' : 'var(--bg-tertiary)'}
                            color={pauseVideoOnEnd ? 'var(--green)' : 'var(--text-muted)'}
                        >
                            {pauseVideoOnEnd ? 'On' : 'Off'}
                        </Box>
                    </Flex>
                </Box>
            )}
        </Box>
    );
}
