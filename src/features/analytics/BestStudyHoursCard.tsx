import { Box, Flex, Heading, Text } from '@chakra-ui/react';
import { Clock } from 'lucide-react';
import { formatDurationHuman } from '../../utils/duration';
import { formatHourLabel } from './analyticsSelectors';

interface BestStudyHoursCardProps {
    hourlySeconds: number[];
    insightLabel: string;
    totalSessions: number;
}

export function BestStudyHoursCard({
    hourlySeconds,
    insightLabel,
    totalSessions,
}: BestStudyHoursCardProps) {
    if (totalSessions < 5) return null;

    const maxSeconds = Math.max(1, ...hourlySeconds);
    const peakHour = hourlySeconds.reduce(
        (bestIdx, val, idx) => (val > (hourlySeconds[bestIdx] ?? 0) ? idx : bestIdx),
        0,
    );

    const chartWidth = 480;
    const chartHeight = 96;
    const barGap = 4;
    const barWidth = (chartWidth - barGap * 23) / 24;

    return (
        <Box
            mb={6}
            p={{ base: 4, md: 5 }}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="xl"
        >
            <Flex
                align={{ base: 'flex-start', sm: 'center' }}
                justify="space-between"
                direction={{ base: 'column', sm: 'row' }}
                gap={2}
                mb={3}
            >
                <Flex align="center" gap={2}>
                    <Clock size={16} color="var(--text-secondary)" />
                    <Heading size="sm" color="var(--text-primary)">
                        Best Study Hours
                    </Heading>
                </Flex>
                {insightLabel && (
                    <Text fontSize="xs" color="var(--text-secondary)" fontWeight="500">
                        {insightLabel}
                    </Text>
                )}
            </Flex>

            <Box w="100%" overflowX="auto">
                <Box minW="320px">
                    <svg
                        viewBox={`0 0 ${chartWidth} ${chartHeight + 22}`}
                        width="100%"
                        height="120"
                        role="img"
                        aria-label={`Study time by local hour of day. ${insightLabel}`}
                    >
                        {hourlySeconds.map((secs, hour) => {
                            const ratio = secs > 0 ? Math.max(0.06, secs / maxSeconds) : 0;
                            const h = Math.round(ratio * chartHeight);
                            const x = hour * (barWidth + barGap);
                            const y = chartHeight - h;
                            const isPeak = secs > 0 && hour === peakHour;
                            const label =
                                secs > 0
                                    ? `${formatHourLabel(hour)}: ${formatDurationHuman(Math.round(secs))}`
                                    : `${formatHourLabel(hour)}: 0m`;
                            return (
                                <g key={hour}>
                                    <title>{label}</title>
                                    <rect
                                        x={x}
                                        y={0}
                                        width={barWidth}
                                        height={chartHeight}
                                        rx={3}
                                        fill="rgba(255, 255, 255, 0.04)"
                                    />
                                    {secs > 0 && (
                                        <rect
                                            x={x}
                                            y={y}
                                            width={barWidth}
                                            height={h}
                                            rx={3}
                                            fill={isPeak ? '#ffffff' : 'rgba(255, 255, 255, 0.45)'}
                                        />
                                    )}
                                    {isPeak && (
                                        <circle
                                            cx={x + barWidth / 2}
                                            cy={Math.max(4, y - 5)}
                                            r={2.5}
                                            fill="#f59e0b"
                                        />
                                    )}
                                    {hour % 6 === 0 && (
                                        <text
                                            x={x + barWidth / 2}
                                            y={chartHeight + 16}
                                            textAnchor="middle"
                                            fontSize="10"
                                            fill="#a0a0a0"
                                        >
                                            {formatHourLabel(hour)}
                                        </text>
                                    )}
                                </g>
                            );
                        })}
                    </svg>
                </Box>
            </Box>

            {/* Visually hidden accessible data table for screen readers */}
            <Box
                as="table"
                position="absolute"
                w="1px"
                h="1px"
                overflow="hidden"
                clipPath="inset(50%)"
                whiteSpace="nowrap"
            >
                <caption>Study time by local hour of day</caption>
                <thead>
                    <tr>
                        <th>Hour</th>
                        <th>Focused Time</th>
                    </tr>
                </thead>
                <tbody>
                    {hourlySeconds.map((secs, hour) => (
                        <tr key={hour}>
                            <td>{formatHourLabel(hour)}</td>
                            <td>{secs > 0 ? formatDurationHuman(Math.round(secs)) : '0m'}</td>
                        </tr>
                    ))}
                </tbody>
            </Box>
        </Box>
    );
}
