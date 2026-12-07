import { memo, useEffect, useState } from 'react';
import { Badge, Box, Flex, Text } from '@chakra-ui/react';
import { Clock } from 'lucide-react';
import { formatDuration, formatDurationHuman } from '../../utils/duration';

function useIsolatedSessionSeconds(
    getFocusedSeconds: () => number,
    resetKey?: string,
): number {
    const [displaySeconds, setDisplaySeconds] = useState(0);

    useEffect(() => {
        const update = () => {
            if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
            setDisplaySeconds(Math.round(getFocusedSeconds()));
        };
        const initId = window.setTimeout(update, 0);
        const interval = window.setInterval(update, 1000);
        const onVis = () => {
            if (document.visibilityState === 'visible') update();
        };
        document.addEventListener('visibilitychange', onVis);
        return () => {
            window.clearTimeout(initId);
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', onVis);
        };
    }, [getFocusedSeconds, resetKey]);

    return displaySeconds;
}

interface SessionDetailsClockGroupProps {
    videoId?: string;
    isTrackingActive: boolean;
    todayBaselineSeconds: number;
    dailyGoalMinutes: number;
    getFocusedSeconds: () => number;
}

export const SessionDetailsClockGroup = memo(function SessionDetailsClockGroup({
    videoId,
    isTrackingActive,
    todayBaselineSeconds,
    dailyGoalMinutes,
    getFocusedSeconds,
}: SessionDetailsClockGroupProps) {
    const displaySeconds = useIsolatedSessionSeconds(getFocusedSeconds, videoId);
    const todayFocusedSeconds = todayBaselineSeconds + displaySeconds;

    return (
        <>
            <Badge
                bg={isTrackingActive ? 'rgba(34,197,94,0.15)' : 'var(--bg-tertiary)'}
                color={isTrackingActive ? 'var(--green)' : 'var(--text-secondary)'}
                variant="subtle"
                fontSize="xs"
                px={2.5}
                py={0.5}
                borderRadius="md"
            >
                {isTrackingActive ? 'Tracking' : 'Paused'}
            </Badge>
            <Flex
                align="center"
                gap={1.5}
                color="var(--text-secondary)"
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                px={2.5}
                py={0.5}
                borderRadius="md"
                title="Current session focused time"
            >
                <Clock size={13} />
                <Text fontSize="xs" fontFamily="mono">
                    {formatDuration(displaySeconds)}
                </Text>
            </Flex>
            {(todayFocusedSeconds >= 60 || dailyGoalMinutes > 0) && (
                <Flex
                    align="center"
                    gap={1.5}
                    color="var(--text-secondary)"
                    bg="var(--bg-secondary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    px={2.5}
                    py={0.5}
                    borderRadius="md"
                    title={
                        dailyGoalMinutes > 0
                            ? `Today's study time toward ${dailyGoalMinutes}m goal`
                            : "Today's focused study time"
                    }
                >
                    <Text fontSize="xs" fontVariantNumeric="tabular-nums">
                        Today:{' '}
                        {todayFocusedSeconds < 60
                            ? '0m'
                            : formatDurationHuman(todayFocusedSeconds)}
                        {dailyGoalMinutes > 0 && ` / ${dailyGoalMinutes}m`}
                    </Text>
                </Flex>
            )}
        </>
    );
});

interface FocusBarTodayPillProps {
    videoId?: string;
    isTrackingActive: boolean;
    todayBaselineSeconds: number;
    dailyGoalMinutes: number;
    getFocusedSeconds: () => number;
}

export const FocusBarTodayPill = memo(function FocusBarTodayPill({
    videoId,
    isTrackingActive,
    todayBaselineSeconds,
    dailyGoalMinutes,
    getFocusedSeconds,
}: FocusBarTodayPillProps) {
    const displaySeconds = useIsolatedSessionSeconds(getFocusedSeconds, videoId);
    const todayFocusedSeconds = todayBaselineSeconds + displaySeconds;
    const todayLabel =
        todayFocusedSeconds < 60
            ? `${todayFocusedSeconds}s`
            : formatDurationHuman(todayFocusedSeconds);
    const goalSeconds = dailyGoalMinutes * 60;
    const goalPercent =
        goalSeconds > 0
            ? Math.min(100, Math.round((todayFocusedSeconds / goalSeconds) * 100))
            : 0;

    return (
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
            <Text fontSize="xs" color="var(--text-secondary)" fontVariantNumeric="tabular-nums">
                Today:{' '}
                <Text as="span" color="var(--text-primary)" fontWeight="600">
                    {todayLabel}
                </Text>
                {dailyGoalMinutes > 0 && (
                    <Text as="span" color="var(--text-secondary)"> · {goalPercent}%</Text>
                )}
            </Text>
        </Flex>
    );
});
