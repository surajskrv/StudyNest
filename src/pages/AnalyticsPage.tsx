import { useState, useEffect, useMemo, useCallback } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Heading, Flex, Text, Button, SimpleGrid } from '@chakra-ui/react';
import {
    DialogRoot,
    DialogContent,
    DialogHeader,
    DialogBody,
    DialogFooter,
    DialogTitle,
} from '../components/ui/dialog';
import { BarChart3, Download, Clock, RefreshCcw, AlertCircle, Calendar, PlayCircle, Flame, Target } from 'lucide-react';
import { getDailyStudyMinutes, getStudySessions, getVideos, type StudySession, type Video } from '../db/db';
import { StudyHeatmap } from '../features/analytics/StudyHeatmap';
import { StatCard } from '../features/analytics/StatCard';
import { SubjectBreakdownCard } from '../features/analytics/SubjectBreakdownCard';
import { exportSessionsToCSV } from '../utils/exportCsv';
import { useAuthSession } from '../hooks/useAuthSession';
import { useStudySummary } from '../hooks/useStudySummary';
import { flushVideoLogsNow, queueVideoLogsFromStudyHistory } from '../services/videoLogSync';
import { describeSyncError } from '../services/syncErrors';
import { useVideoLogSyncStatus } from '../hooks/useVideoLogSyncStatus';
import { formatDurationHuman } from '../utils/duration';
import {
    bucketSessionsByLocalDay,
    computeCurrentStreak,
    DAILY_GOAL_OPTIONS,
    setDailyGoalMinutes,
} from '../utils/studyStats';

const SUBJECT_META: Record<string, { label: string; color: string }> = {
    physics: { label: 'Physics', color: '#6366f1' },
    chemistry: { label: 'Chemistry', color: '#10b981' },
    maths: { label: 'Mathematics', color: '#f59e0b' },
    custom: { label: 'Custom', color: '#f65ca4' },
    untagged: { label: 'Untagged', color: '#64748b' },
};

export function AnalyticsPage() {
    const { user, isConfigured } = useAuthSession();
    const syncStatus = useVideoLogSyncStatus();
    const { todaySeconds, dailyGoalMinutes } = useStudySummary();
    const [dailyData, setDailyData] = useState<{ date: string; totalMinutes: number }[]>([]);
    const [sessions, setSessions] = useState<StudySession[]>([]);
    const [videoMap, setVideoMap] = useState<Map<string, Video>>(new Map());
    const [exporting, setExporting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isSyncDialogOpen, setIsSyncDialogOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;
        void Promise.all([getDailyStudyMinutes(), getStudySessions(), getVideos()])
            .then(([daily, allSessions, allVideos]) => {
                if (cancelled) return;
                setDailyData(daily);
                setSessions(allSessions);
                const map = new Map<string, Video>();
                for (const v of allVideos) map.set(v.id, v);
                setVideoMap(map);
                setIsLoading(false);
            })
            .catch(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const stats = useMemo(() => {
        const totalSeconds = sessions.reduce((sum, s) => sum + s.focusedDurationSeconds, 0);
        const dayMap = bucketSessionsByLocalDay(sessions);
        const currentStreak = computeCurrentStreak(sessions);
        return { totalSeconds, totalDays: dayMap.size, totalSessions: sessions.length, currentStreak };
    }, [sessions]);

    const subjectBreakdown = useMemo(() => {
        const totals: Record<string, number> = {};
        let grandTotal = 0;
        for (const s of sessions) {
            const tag = videoMap.get(s.videoId)?.tag ?? 'untagged';
            totals[tag] = (totals[tag] ?? 0) + s.focusedDurationSeconds;
            grandTotal += s.focusedDurationSeconds;
        }
        return Object.entries(totals)
            .map(([key, seconds]) => ({
                key,
                label: SUBJECT_META[key]?.label ?? key,
                color: SUBJECT_META[key]?.color ?? '#64748b',
                seconds,
                percent: grandTotal > 0 ? Math.round((seconds / grandTotal) * 100) : 0,
            }))
            .sort((a, b) => b.seconds - a.seconds);
    }, [sessions, videoMap]);

    const handleExport = useCallback(async () => {
        setExporting(true);
        try {
            await exportSessionsToCSV();
        } finally {
            setExporting(false);
        }
    }, []);

    const handleSyncNow = useCallback(async () => {
        await queueVideoLogsFromStudyHistory();
        const result = await flushVideoLogsNow();
        if (!result.ok && result.reason === 'error') setIsSyncDialogOpen(true);
    }, []);

    const syncErrorDetail = describeSyncError(syncStatus.lastError);

    return (
        <Box maxW="1280px" mx="auto" py={{ base: 5, md: 7 }} px={{ base: 3, md: 6 }}>
            <Flex
                align={{ base: 'flex-start', md: 'center' }}
                justify="space-between"
                mb={6}
                direction={{ base: 'column', md: 'row' }}
                gap={{ base: 3, md: 0 }}
            >
                <Flex align="center" gap={2}>
                    <BarChart3 size={24} color="var(--text-primary)" />
                    <Heading size="lg" color="var(--text-primary)">Analytics</Heading>
                </Flex>
                <Flex gap={2} w={{ base: '100%', md: 'auto' }} direction={{ base: 'column', sm: 'row' }}>
                    <Button
                        size="sm"
                        backgroundColor="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={() => void handleSyncNow()}
                        disabled={!isConfigured || !user}
                        px={4}
                        gap={1.5}
                        w={{ base: '100%', sm: 'auto' }}
                    >
                        <RefreshCcw size={16} />
                        Sync to Tracker
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        onClick={() => void handleExport()}
                        loading={exporting}
                        loadingText="Exporting..."
                        px={4}
                        gap={1.5}
                        w={{ base: '100%', sm: 'auto' }}
                    >
                        <Download size={16} />
                        Export CSV
                    </Button>
                </Flex>
            </Flex>

            {!isLoading && sessions.length === 0 ? (
                <Flex
                    direction="column"
                    align="center"
                    justify="center"
                    py={{ base: 12, md: 16 }}
                    px={6}
                    bg="var(--bg-secondary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    borderRadius="2xl"
                    textAlign="center"
                    gap={3}
                >
                    <Flex
                        align="center"
                        justify="center"
                        w={12}
                        h={12}
                        borderRadius="full"
                        bg="var(--bg-tertiary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        color="var(--text-secondary)"
                    >
                        <BarChart3 size={22} />
                    </Flex>
                    <Heading size="md" color="var(--text-primary)">
                        No study activity yet
                    </Heading>
                    <Text color="var(--text-secondary)" fontSize="sm" maxW="420px">
                        Watch any video in your library to start tracking focused study time, daily streaks, and subject breakdowns.
                    </Text>
                    <RouterLink to="/">
                        <Button
                            type="button"
                            size="sm"
                            mt={1}
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            px={4}
                            fontWeight="600"
                        >
                            Go to Library
                        </Button>
                    </RouterLink>
                </Flex>
            ) : (
                <>
            <SimpleGrid columns={{ base: 2, md: 4 }} gap={3} mb={6}>
                <StatCard label="Total Study Time" value={formatDurationHuman(stats.totalSeconds)} icon={<Clock size={14} />} />
                <StatCard label="Active Days" value={stats.totalDays} icon={<Calendar size={14} />} />
                <StatCard label="Sessions" value={stats.totalSessions} icon={<PlayCircle size={14} />} />
                <StatCard
                    label="Current Streak"
                    value={`${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`}
                    icon={<Flame size={14} color="#f59e0b" />}
                    accentValue
                />
            </SimpleGrid>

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
                    gap={3}
                    mb={dailyGoalMinutes > 0 ? 3 : 0}
                >
                    <Flex align="center" gap={2}>
                        <Target size={16} color="var(--text-secondary)" />
                        <Box>
                            <Heading size="sm" color="var(--text-primary)">
                                Daily Study Goal
                            </Heading>
                            <Text fontSize="xs" color="var(--text-muted)">
                                {dailyGoalMinutes > 0
                                    ? `${Math.floor(todaySeconds / 60)}m of ${dailyGoalMinutes}m studied today`
                                    : `${Math.floor(todaySeconds / 60)}m studied today · No daily target set`}
                            </Text>
                        </Box>
                    </Flex>

                    <Flex gap={1.5} wrap="wrap">
                        {DAILY_GOAL_OPTIONS.map((mins) => {
                            const active = dailyGoalMinutes === mins;
                            return (
                                <Button
                                    key={mins}
                                    size="xs"
                                    borderRadius="full"
                                    px={3}
                                    bg={active ? 'var(--accent)' : 'var(--bg-tertiary)'}
                                    color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                    borderWidth="1px"
                                    borderColor={active ? 'var(--accent)' : 'var(--border-color)'}
                                    _hover={{
                                        bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)',
                                        color: active ? 'var(--bg-primary)' : 'var(--text-primary)',
                                    }}
                                    onClick={() => setDailyGoalMinutes(mins)}
                                >
                                    {mins === 0 ? 'Off' : `${mins}m`}
                                </Button>
                            );
                        })}
                    </Flex>
                </Flex>

                {dailyGoalMinutes > 0 && (
                    <Box>
                        <Flex justify="space-between" align="center" mb={1.5}>
                            <Text fontSize="xs" color="var(--text-secondary)">
                                Today&apos;s progress
                            </Text>
                            <Text
                                fontSize="xs"
                                fontFamily="mono"
                                fontWeight="600"
                                color={
                                    todaySeconds >= dailyGoalMinutes * 60
                                        ? 'var(--green)'
                                        : 'var(--text-primary)'
                                }
                            >
                                {Math.min(
                                    100,
                                    Math.round((todaySeconds / (dailyGoalMinutes * 60)) * 100),
                                )}
                                %
                            </Text>
                        </Flex>
                        <Box w="100%" h="7px" bg="var(--bg-active)" borderRadius="full" overflow="hidden">
                            <Box
                                h="100%"
                                bg={
                                    todaySeconds >= dailyGoalMinutes * 60
                                        ? 'var(--green)'
                                        : 'var(--accent)'
                                }
                                w={`${Math.min(100, Math.round((todaySeconds / (dailyGoalMinutes * 60)) * 100))}%`}
                                borderRadius="full"
                                transition="width 0.3s ease"
                            />
                        </Box>
                    </Box>
                )}
            </Box>

            <SubjectBreakdownCard items={subjectBreakdown} />

            <Box
                mb={6}
                p={{ base: 4, md: 5 }}
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="xl"
            >
                <Heading size="sm" mb={4} color="var(--text-primary)">Study Activity</Heading>
                <Box overflowX="auto" pb={2}>
                    <StudyHeatmap data={dailyData} />
                </Box>
            </Box>

            <Box>
                <Heading size="sm" mb={3} color="var(--text-primary)">Recent Sessions</Heading>
                {sessions.length === 0 ? (
                    <Box p={8} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="xl" textAlign="center">
                        <Text color="var(--text-muted)" fontSize="sm">
                            No study sessions yet. Watch a video to start tracking.
                        </Text>
                    </Box>
                ) : (
                    <Box display="flex" flexDirection="column" gap={2}>
                        {sessions
                            .slice()
                            .reverse()
                            .slice(0, 20)
                            .map((session) => (
                                <RouterLink key={session.id} to={`/watch/${session.videoId}`}>
                                    <Flex
                                        align={{ base: 'flex-start', sm: 'center' }}
                                        justify="space-between"
                                        direction={{ base: 'column', sm: 'row' }}
                                        gap={{ base: 2, sm: 3 }}
                                        borderWidth="1px"
                                        borderColor="var(--border-color)"
                                        bg="var(--bg-secondary)"
                                        p={3.5}
                                        borderRadius="lg"
                                        _hover={{ bg: 'var(--bg-tertiary)', borderColor: 'var(--border-hover)' }}
                                        transition="all 0.15s"
                                    >
                                        <Box minW={0}>
                                            <Text fontSize="sm" fontWeight="500" color="var(--text-primary)" lineClamp={1}>
                                                {videoMap.get(session.videoId)?.title ?? session.videoId}
                                            </Text>
                                            <Text fontSize="xs" color="var(--text-muted)">
                                                {new Date(session.startTime).toLocaleDateString()} at{' '}
                                                {new Date(session.startTime).toLocaleTimeString()}
                                            </Text>
                                        </Box>
                                        <Flex align="center" gap={1.5} color="var(--text-secondary)" flexShrink={0}>
                                            <Clock size={12} />
                                            <Text fontSize="sm" fontFamily="mono">
                                                {formatDurationHuman(session.focusedDurationSeconds)}
                                            </Text>
                                        </Flex>
                                    </Flex>
                                </RouterLink>
                            ))}
                    </Box>
                )}
            </Box>
                </>
            )}

            <DialogRoot open={isSyncDialogOpen} onOpenChange={(e) => setIsSyncDialogOpen(e.open)} placement="center">
                <DialogContent
                    bg="var(--bg-secondary)"
                    borderColor="var(--border-color)"
                    borderWidth="1px"
                    borderRadius="lg"
                    p={{ base: 4, md: 6 }}
                    maxW={{ base: 'calc(100vw - 1.5rem)', md: 'sm' }}
                >
                    <DialogHeader pb={3}>
                        <DialogTitle>
                            <Flex align="center" gap={2} color="var(--text-primary)">
                                <AlertCircle size={20} color="#fca5a5" />
                                <Text fontWeight="600" fontSize="lg">{syncErrorDetail.title}</Text>
                            </Flex>
                        </DialogTitle>
                    </DialogHeader>
                    <DialogBody pb={6}>
                        <Text color="var(--text-secondary)" fontSize="sm" lineHeight="1.6">
                            {syncErrorDetail.message}
                        </Text>
                    </DialogBody>
                    <DialogFooter gap={2}>
                        <Button
                            size="sm"
                            px={3}
                            variant="ghost"
                            color="var(--text-secondary)"
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            onClick={() => setIsSyncDialogOpen(false)}
                        >
                            Close
                        </Button>
                        <Button
                            size="sm"
                            px={4}
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => {
                                setIsSyncDialogOpen(false);
                                void handleSyncNow();
                            }}
                        >
                            Retry
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </DialogRoot>
        </Box>
    );
}
