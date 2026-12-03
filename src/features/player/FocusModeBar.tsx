import type { ReactNode } from 'react';
import { Box, Button, Flex, Text } from '@chakra-ui/react';
import { Clock, ShieldCheck, X } from 'lucide-react';
import { formatDurationHuman } from '../../utils/duration';

interface FocusModeBarProps {
    videoTitle: string;
    todayFocusedSeconds: number;
    dailyGoalMinutes: number;
    isTrackingActive: boolean;
    strictFocus: boolean;
    siblingCount: number;
    currentIndex: number;
    timerSlot?: ReactNode;
    onToggleStrictFocus: () => void;
    onExitFocusMode: () => void;
}

export function FocusModeBar({
    videoTitle,
    todayFocusedSeconds,
    dailyGoalMinutes,
    isTrackingActive,
    strictFocus,
    siblingCount,
    currentIndex,
    timerSlot,
    onToggleStrictFocus,
    onExitFocusMode,
}: FocusModeBarProps) {
    const todayLabel =
        todayFocusedSeconds < 60 ? `${todayFocusedSeconds}s` : formatDurationHuman(todayFocusedSeconds);
    const goalSeconds = dailyGoalMinutes * 60;
    const goalPercent =
        goalSeconds > 0 ? Math.min(100, Math.round((todayFocusedSeconds / goalSeconds) * 100)) : 0;

    return (
        <Flex
            w="100%"
            maxW="1180px"
            mx="auto"
            px={{ base: 3, md: 6 }}
            py={3}
            align="center"
            justify="space-between"
            gap={3}
            wrap="wrap"
        >
            <Flex align="center" gap={2.5} minW={0} flex={1}>
                {siblingCount > 1 && currentIndex >= 0 && (
                    <Text
                        fontSize="xs"
                        fontFamily="mono"
                        color="var(--text-muted)"
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        px={2}
                        py={0.5}
                        borderRadius="md"
                        flexShrink={0}
                    >
                        {currentIndex + 1}/{siblingCount}
                    </Text>
                )}
                <Text
                    fontSize="sm"
                    fontWeight="500"
                    color="var(--text-secondary)"
                    lineClamp={1}
                >
                    {videoTitle}
                </Text>
            </Flex>

            <Flex align="center" gap={2} flexShrink={0}>
                {timerSlot}

                {/* Subtle Today's Focused Time pill */}
                <Flex
                    align="center"
                    gap={2}
                    px={3}
                    py={1}
                    borderRadius="full"
                    bg="var(--bg-secondary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    title={
                        dailyGoalMinutes > 0
                            ? `Today's study time (${goalPercent}% of ${dailyGoalMinutes}m daily goal)`
                            : "Today's focused study time"
                    }
                >
                    <Box
                        w="6px"
                        h="6px"
                        borderRadius="full"
                        bg={isTrackingActive ? 'var(--green)' : 'var(--text-muted)'}
                    />
                    <Clock size={12} color="var(--text-secondary)" />
                    <Text
                        fontSize="xs"
                        color="var(--text-secondary)"
                        fontVariantNumeric="tabular-nums"
                    >
                        Today: <Text as="span" color="var(--text-primary)" fontWeight="600">{todayLabel}</Text>
                        {dailyGoalMinutes > 0 && (
                            <Text as="span" color="var(--text-muted)"> · {goalPercent}%</Text>
                        )}
                    </Text>
                </Flex>

                <Button
                    size="xs"
                    variant={strictFocus ? 'solid' : 'outline'}
                    bg={strictFocus ? 'var(--accent)' : 'var(--bg-secondary)'}
                    color={strictFocus ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                    borderColor="var(--border-color)"
                    _hover={{
                        bg: strictFocus ? 'var(--accent-hover)' : 'var(--bg-hover)',
                        color: strictFocus ? 'var(--bg-primary)' : 'var(--text-primary)',
                    }}
                    onClick={onToggleStrictFocus}
                    title="Pause video automatically if you switch tabs"
                    display={{ base: 'none', sm: 'inline-flex' }}
                    px={2.5}
                    gap={1}
                >
                    <ShieldCheck size={13} />
                    <Text fontSize="xs">Strict</Text>
                </Button>

                <Button
                    size="xs"
                    minH={{ base: '34px', sm: '28px' }}
                    variant="outline"
                    bg="var(--bg-secondary)"
                    color="var(--text-primary)"
                    borderColor="var(--border-color)"
                    _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                    onClick={onExitFocusMode}
                    title="Exit Focus Mode (Shift+F)"
                    px={3}
                    gap={1.5}
                >
                    <X size={13} />
                    <Text fontSize="xs">Exit Focus</Text>
                </Button>
            </Flex>
        </Flex>
    );
}
