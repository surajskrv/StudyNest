import type { ReactNode } from 'react';
import { Button, Flex, Text } from '@chakra-ui/react';
import { ShieldCheck, X } from 'lucide-react';
import { FocusBarTodayPill } from './SessionClockBadge';

interface FocusModeBarProps {
    videoId?: string;
    videoTitle: string;
    todayBaselineSeconds: number;
    dailyGoalMinutes: number;
    getFocusedSeconds: () => number;
    isTrackingActive: boolean;
    strictFocus: boolean;
    siblingCount: number;
    currentIndex: number;
    timerSlot?: ReactNode;
    onToggleStrictFocus: () => void;
    onExitFocusMode: () => void;
}

export function FocusModeBar({
    videoId,
    videoTitle,
    todayBaselineSeconds,
    dailyGoalMinutes,
    getFocusedSeconds,
    isTrackingActive,
    strictFocus,
    siblingCount,
    currentIndex,
    timerSlot,
    onToggleStrictFocus,
    onExitFocusMode,
}: FocusModeBarProps) {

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
                        color="var(--text-secondary)"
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
                <FocusBarTodayPill
                    videoId={videoId}
                    isTrackingActive={isTrackingActive}
                    todayBaselineSeconds={todayBaselineSeconds}
                    dailyGoalMinutes={dailyGoalMinutes}
                    getFocusedSeconds={getFocusedSeconds}
                />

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
