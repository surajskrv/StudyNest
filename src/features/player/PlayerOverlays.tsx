import { Flex, Button, Text } from '@chakra-ui/react';
import { RotateCcw, ChevronRight, CheckCircle2, ArrowLeft } from 'lucide-react';
import { formatDuration, formatDurationHuman } from '../../utils/duration';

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
                    <Button
                        size="md"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={onNext}
                        px={5}
                        gap={1.5}
                        fontWeight="600"
                        maxW="320px"
                    >
                        <Text truncate>
                            {nextTitle ? `Next: ${nextTitle}` : 'Next Lecture'}
                        </Text>
                        <ChevronRight size={15} style={{ flexShrink: 0 }} />
                    </Button>
                )}
            </Flex>
        </Flex>
    );
}
