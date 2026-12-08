import { useEffect, useRef, useState } from 'react';
import { Flex, Button, Text } from '@chakra-ui/react';
import { RotateCcw, ChevronRight, CheckCircle2, ArrowLeft, Play } from 'lucide-react';
import { formatDuration, formatDurationHuman } from '../../utils/duration';
import { safeGetStorage, safeSetStorage } from '../../utils/storage';
import { AUTO_NEXT_STORAGE_KEY } from './playerConstants';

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

interface LectureCompleteOverlayProps {
    title: string;
    isFullscreen: boolean;
    hasNext: boolean;
    nextTitle?: string;
    sessionSeconds?: number;
    todayFocusedSeconds?: number;
    notesCount?: number;
    onReplay: () => void;
    onNext: () => void;
    onBackToLibrary?: () => void;
}

export function LectureCompleteOverlay({
    title,
    isFullscreen,
    hasNext,
    nextTitle,
    sessionSeconds = 0,
    todayFocusedSeconds = 0,
    notesCount = 0,
    onReplay,
    onNext,
    onBackToLibrary,
}: LectureCompleteOverlayProps) {
    const showStats = sessionSeconds >= 10 || todayFocusedSeconds >= 60 || notesCount > 0;
    const todayLabel =
        todayFocusedSeconds < 60
            ? `${todayFocusedSeconds}s`
            : formatDurationHuman(todayFocusedSeconds);

    const [autoNextEnabled, setAutoNextEnabled] = useState<boolean>(
        () => safeGetStorage(AUTO_NEXT_STORAGE_KEY) === '1',
    );
    const [countdown, setCountdown] = useState<number | null>(() =>
        hasNext && safeGetStorage(AUTO_NEXT_STORAGE_KEY) === '1' ? 5 : null,
    );
    const onNextRef = useRef(onNext);
    useEffect(() => {
        onNextRef.current = onNext;
    });

    useEffect(() => {
        if (!hasNext || !autoNextEnabled || countdown === null) return;
        if (countdown <= 0) {
            onNextRef.current();
            return;
        }
        const timer = window.setTimeout(() => {
            setCountdown((prev) => (prev === null ? null : Math.max(0, prev - 1)));
        }, 1000);
        return () => window.clearTimeout(timer);
    }, [hasNext, autoNextEnabled, countdown]);

    const handleToggleAutoNext = () => {
        const next = !autoNextEnabled;
        setAutoNextEnabled(next);
        safeSetStorage(AUTO_NEXT_STORAGE_KEY, next ? '1' : '0');
        setCountdown(next && hasNext ? 5 : null);
    };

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
            {showStats && (
                <Flex
                    gap={3}
                    wrap="wrap"
                    justify="center"
                    px={3.5}
                    py={2}
                    borderRadius="lg"
                    bg="rgba(255, 255, 255, 0.05)"
                    borderWidth="1px"
                    borderColor="rgba(255, 255, 255, 0.1)"
                    fontSize="xs"
                    color="var(--text-secondary)"
                    fontVariantNumeric="tabular-nums"
                >
                    {sessionSeconds > 0 && (
                        <Text>
                            Session: <Text as="span" color="var(--text-primary)" fontWeight="600">{formatDuration(sessionSeconds)}</Text>
                        </Text>
                    )}
                    {todayFocusedSeconds > 0 && (
                        <Text>
                            Today: <Text as="span" color="var(--text-primary)" fontWeight="600">{todayLabel}</Text>
                        </Text>
                    )}
                    {notesCount > 0 && (
                        <Text>
                            Notes: <Text as="span" color="var(--text-primary)" fontWeight="600">{notesCount}</Text>
                        </Text>
                    )}
                </Flex>
            )}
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
                {onBackToLibrary && (
                    <Button
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={onBackToLibrary}
                        px={4}
                        gap={1.5}
                    >
                        <ArrowLeft size={14} />
                        Library
                    </Button>
                )}
                {hasNext && (
                    <Flex direction="column" align="center" gap={2}>
                        <Flex gap={2} wrap="wrap" justify="center">
                            <Button
                                size="md"
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                onClick={() => {
                                    setCountdown(null);
                                    onNext();
                                }}
                                px={5}
                                gap={1.5}
                                fontWeight="600"
                                maxW="320px"
                            >
                                <Text truncate>
                                    {countdown !== null
                                        ? `Next in ${countdown}s: ${nextTitle ?? 'Next Lecture'}`
                                        : nextTitle
                                          ? `Next: ${nextTitle}`
                                          : 'Next Lecture'}
                                </Text>
                                <ChevronRight size={15} style={{ flexShrink: 0 }} />
                            </Button>
                            {countdown !== null && (
                                <Button
                                    size="md"
                                    variant="outline"
                                    borderColor="var(--border-color)"
                                    color="var(--text-primary)"
                                    _hover={{ bg: 'var(--bg-hover)' }}
                                    onClick={() => setCountdown(null)}
                                    px={3.5}
                                >
                                    Cancel
                                </Button>
                            )}
                        </Flex>
                        <Button
                            size="xs"
                            variant="ghost"
                            color={autoNextEnabled ? '#7dd3fc' : 'var(--text-secondary)'}
                            _hover={{ bg: 'rgba(255,255,255,0.08)', color: 'white' }}
                            onClick={handleToggleAutoNext}
                            gap={1.5}
                        >
                            <Play size={11} />
                            Auto-play next lecture: {autoNextEnabled ? 'On' : 'Off'}
                        </Button>
                    </Flex>
                )}
            </Flex>
        </Flex>
    );
}
