import { Box, Flex, Text } from '@chakra-ui/react';
import { formatDurationHuman } from '../../utils/duration';
import type { DailyGoalDayItem } from './analyticsSelectors';

interface DailyGoalHistoryCardProps {
    daysMet: number;
    totalDays: number;
    goalMinutes: number;
    days: DailyGoalDayItem[];
}

export function DailyGoalHistoryCard({
    daysMet,
    totalDays,
    goalMinutes,
    days,
}: DailyGoalHistoryCardProps) {
    if (goalMinutes <= 0 || days.length === 0) return null;

    const goalSeconds = goalMinutes * 60;
    const maxSeconds = Math.max(goalSeconds * 1.25, ...days.map((d) => d.seconds));
    const chartHeight = 64;
    const barWidth = 10;
    const gap = 3;
    const chartWidth = days.length * (barWidth + gap) - gap;
    const goalLineY = Math.round(chartHeight - (goalSeconds / maxSeconds) * chartHeight);

    return (
        <Box mt={4} pt={4} borderTopWidth="1px" borderColor="var(--border-color)">
            <Flex justify="space-between" align="center" mb={2.5} wrap="wrap" gap={2}>
                <Text fontSize="xs" fontWeight="600" color="var(--text-primary)">
                    Goal history
                </Text>
                <Text fontSize="xs" color="var(--text-secondary)" fontVariantNumeric="tabular-nums">
                    Met {goalMinutes}m goal on {daysMet} of {totalDays}{' '}
                    {totalDays === 1 ? 'day' : 'days'}
                </Text>
            </Flex>

            <Box w="100%" overflowX="auto" pb={1}>
                <svg
                    viewBox={`0 0 ${Math.max(chartWidth, 120)} ${chartHeight + 8}`}
                    width="100%"
                    height="72"
                    preserveAspectRatio="none"
                    role="img"
                    aria-label={`Daily goal history: met ${goalMinutes} minute goal on ${daysMet} of ${totalDays} days.`}
                >
                    {days.map((day, idx) => {
                        const x = idx * (barWidth + gap);
                        const ratio = day.seconds > 0 ? Math.max(0.05, day.seconds / maxSeconds) : 0;
                        const h = Math.round(ratio * chartHeight);
                        const y = chartHeight - h;
                        const label = `${day.date}: ${
                            day.seconds > 0 ? formatDurationHuman(Math.round(day.seconds)) : '0m'
                        }${day.met ? ' (goal met)' : ''}`;
                        return (
                            <g key={day.date}>
                                <title>{label}</title>
                                <rect
                                    x={x}
                                    y={0}
                                    width={barWidth}
                                    height={chartHeight}
                                    rx={2}
                                    fill="rgba(255, 255, 255, 0.04)"
                                />
                                {day.seconds > 0 && (
                                    <rect
                                        x={x}
                                        y={y}
                                        width={barWidth}
                                        height={h}
                                        rx={2}
                                        fill={day.met ? '#22c55e' : 'rgba(255, 255, 255, 0.35)'}
                                    />
                                )}
                                {day.met && (
                                    <circle
                                        cx={x + barWidth / 2}
                                        cy={chartHeight + 4}
                                        r={2}
                                        fill="#22c55e"
                                    />
                                )}
                            </g>
                        );
                    })}
                    <line
                        x1={0}
                        y1={goalLineY}
                        x2={Math.max(chartWidth, 120)}
                        y2={goalLineY}
                        stroke="#f59e0b"
                        strokeWidth={1.25}
                        strokeDasharray="4 3"
                    />
                </svg>
            </Box>

            <Box
                as="table"
                position="absolute"
                w="1px"
                h="1px"
                overflow="hidden"
                clipPath="inset(50%)"
                whiteSpace="nowrap"
            >
                <caption>Daily goal history</caption>
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Studied</th>
                        <th>Goal Met</th>
                    </tr>
                </thead>
                <tbody>
                    {days.map((d) => (
                        <tr key={d.date}>
                            <td>{d.date}</td>
                            <td>{d.seconds > 0 ? formatDurationHuman(Math.round(d.seconds)) : '0m'}</td>
                            <td>{d.met ? 'Yes' : 'No'}</td>
                        </tr>
                    ))}
                </tbody>
            </Box>
        </Box>
    );
}
