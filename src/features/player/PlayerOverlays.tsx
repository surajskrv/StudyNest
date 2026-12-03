import { Flex, Button, Text } from '@chakra-ui/react';
import { RotateCcw, ChevronRight, CheckCircle2 } from 'lucide-react';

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
    onReplay: () => void;
    onNext: () => void;
}

export function LectureCompleteOverlay({
    title,
    isFullscreen,
    hasNext,
    nextTitle,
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
