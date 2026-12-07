import { Suspense, lazy, useState, useEffect, useMemo, useCallback } from 'react';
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
import {
    BarChart3,
    Download,
    Clock,
    RefreshCcw,
    AlertCircle,
    Calendar,
    PlayCircle,
    Flame,
    Target,
    TrendingUp,
} from 'lucide-react';
import {
    getDailyStats,
    getPlaylists,
    getRecentStudySessions,
    getVideos,
    type DailyStat,
    type Playlist,
    type StudySession,
    type Video,
} from '../db/db';
import { StatCard } from '../features/analytics/StatCard';
import {
    loadAnalyticsRange,
    saveAnalyticsRange,
    selectAnalyticsFromDailyStats,
    type AnalyticsRange,
    type DeltaSummary,
} from '../features/analytics/analyticsSelectors';

const StudyHeatmap = lazy(() =>
    import('../features/analytics/StudyHeatmap').then((m) => ({ default: m.StudyHeatmap })),
);
const SubjectBreakdownCard = lazy(() =>
    import('../features/analytics/SubjectBreakdownCard').then((m) => ({
        default: m.SubjectBreakdownCard,
    })),
);
const BestStudyHoursCard = lazy(() =>
    import('../features/analytics/BestStudyHoursCard').then((m) => ({
        default: m.BestStudyHoursCard,
    })),
);
const DailyGoalHistoryCard = lazy(() =>
    import('../features/analytics/DailyGoalHistoryCard').then((m) => ({
        default: m.DailyGoalHistoryCard,
    })),
);
const PlaylistCompletionCard = lazy(() =>
    import('../features/analytics/PlaylistCompletionCard').then((m) => ({
        default: m.PlaylistCompletionCard,
    })),
);
import { useAuthSession } from '../hooks/useAuthSession';
import { useStudySummary } from '../hooks/useStudySummary';
import { useVideoLogSyncStatus } from '../hooks/useVideoLogSyncStatus';
import { CompactErrorFallback, ErrorBoundary } from '../components/ErrorBoundary';
import { flushVideoLogsNow, queueVideoLogsFromStudyHistory } from '../services/videoLogSync';
import { describeSyncError } from '../services/syncErrors';
import { getPendingDeleteIds } from '../services/pendingDeletes';
import { formatDurationHuman } from '../utils/duration';
import { DAILY_GOAL_OPTIONS, setDailyGoalMinutes } from '../utils/studyStats';

const RANGE_OPTIONS: { value: AnalyticsRange; label: string }[] = [
    { value: '7d', label: '7 days' },
    { value: '30d', label: '30 days' },
    { value: '90d', label: '90 days' },
    { value: 'all', label: 'All' },
];

function formatDurationDelta(delta: DeltaSummary): {
    text: string;
    tone: 'positive' | 'negative' | 'neutral';
} {
    if (delta.diff === 0) {
        return { text: 'Same as last week', tone: 'neutral' };
    }
    const sign = delta.diff > 0 ? '+' : '-';
    const absText = formatDurationHuman(Math.abs(Math.round(delta.diff)));
    const pctText =
        delta.percentChange !== null
            ? ` (${delta.percentChange > 0 ? '+' : ''}${delta.percentChange}%)`
            : '';
    return {
        text: `${sign}${absText}${pctText} vs last week`,
        tone: delta.diff > 0 ? 'positive' : 'negative',
    };
}

function formatCountDelta(
    delta: DeltaSummary,
    singular: string,
    plural: string,
): { text: string; tone: 'positive' | 'negative' | 'neutral' } {
    if (delta.diff === 0) {
        return { text: 'Same as last week', tone: 'neutral' };
    }
    const sign = delta.diff > 0 ? '+' : '-';
    const abs = Math.abs(delta.diff);
    const unit = abs === 1 ? singular : plural;
    const pctText =
        delta.percentChange !== null
            ? ` (${delta.percentChange > 0 ? '+' : ''}${delta.percentChange}%)`
            : '';
    return {
        text: `${sign}${abs} ${unit}${pctText} vs last week`,
        tone: delta.diff > 0 ? 'positive' : 'negative',
    };
}

export function AnalyticsPage() {
    const { user, isConfigured } = useAuthSession();
    const syncStatus = useVideoLogSyncStatus();
    const { todaySeconds, dailyGoalMinutes } = useStudySummary();

    const [dailyStats, setDailyStats] = useState<DailyStat[]>([]);
    const [recentSessions, setRecentSessions] = useState<StudySession[]>([]);
    const [videos, setVideos] = useState<Video[]>([]);
    const [playlists, setPlaylists] = useState<Playlist[]>([]);
    const [range, setRange] = useState<AnalyticsRange>(() => loadAnalyticsRange());
    const [exporting, setExporting] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [isSyncDialogOpen, setIsSyncDialogOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;
        void Promise.all([getDailyStats(), getRecentStudySessions(50), getVideos(), getPlaylists()])
            .then(([allDailyStats, latestSessions, allVideos, allPlaylists]) => {
                if (cancelled) return;
                const pendingVideos = getPendingDeleteIds('video');
                const pendingPlaylists = getPendingDeleteIds('playlist');
                const visibleVideos = allVideos.filter((v) => !pendingVideos.has(v.id));
                const visiblePlaylists = allPlaylists.filter((p) => !pendingPlaylists.has(p.id));
                const visibleSessions = latestSessions.filter((s) => !pendingVideos.has(s.videoId));

                setDailyStats(allDailyStats);
                setRecentSessions(visibleSessions);
                setVideos(visibleVideos);
                setPlaylists(visiblePlaylists);
                setIsLoading(false);
            })
            .catch(() => {
                if (!cancelled) setIsLoading(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const videoMap = useMemo(() => {
        const map = new Map<string, Video>();
        for (const v of videos) map.set(v.id, v);
        return map;
    }, [videos]);

    const snapshot = useMemo(
        () =>
            selectAnalyticsFromDailyStats({
                dailyStats,
                videos,
                playlists,
                range,
                dailyGoalMinutes,
            }),
        [dailyStats, videos, playlists, range, dailyGoalMinutes],
    );

    const hasAnyStudyHistory = useMemo(
        () => recentSessions.length > 0 || dailyStats.some((d) => d.sessionCount > 0 || d.focusedSeconds > 0),
        [recentSessions, dailyStats],
    );
    const totalAllTimeSessions = useMemo(
        () => dailyStats.reduce((sum, d) => sum + Math.max(0, d.sessionCount), 0),
        [dailyStats],
    );

    const handleSelectRange = (next: AnalyticsRange) => {
        setRange(next);
        saveAnalyticsRange(next);
    };

    const handleExport = useCallback(async () => {
        setExporting(true);
        try {
            const { exportSessionsToCSV } = await import('../utils/exportCsv');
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
    const timeDelta = formatDurationDelta(snapshot.weekOverWeek.seconds);
    const daysDelta = formatCountDelta(snapshot.weekOverWeek.activeDays, 'day', 'days');
    const sessionsDelta = formatCountDelta(snapshot.weekOverWeek.sessions, 'session', 'sessions');

    return (
        <Box maxW="1280px" mx="auto" py={{ base: 5, md: 7 }} px={{ base: 3, md: 6 }}>
            <Flex
                align={{ base: 'flex-start', md: 'center' }}
                justify="space-between"
                mb={5}
                direction={{ base: 'column', md: 'row' }}
                gap={{ base: 3, md: 0 }}
            >
                <Flex align="center" gap={2}>
                    <BarChart3 size={24} color="var(--text-primary)" />
                    <Heading size="lg" color="var(--text-primary)">Analytics</Heading>
                </Flex>
                <Flex gap={2} w={{ base: '100%', md: 'auto' }} direction={{ base: 'column', sm: 'row' }}>
                    {isConfigured && (
                        <Button
                            size="sm"
                            backgroundColor="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => void handleSyncNow()}
                            disabled={!user}
                            px={4}
                            gap={1.5}
                            w={{ base: '100%', sm: 'auto' }}
                        >
                            <RefreshCcw size={16} />
                            Sync to Tracker
                        </Button>
                    )}
                    <Button
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        onClick={() => void handleExport()}
                        loading={exporting}
                        loadingText="Exporting..."
                        disabled={!hasAnyStudyHistory}
                        px={4}
                        gap={1.5}
                        w={{ base: '100%', sm: 'auto' }}
                    >
                        <Download size={16} />
                        Export CSV
                    </Button>
                </Flex>
            </Flex>

            {!isLoading && !hasAnyStudyHistory ? (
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
                    {/* Weekly summary banner + Range selector */}
                    <Flex
                        mb={5}
                        p={{ base: 3.5, md: 4 }}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="xl"
                        direction={{ base: 'column', lg: 'row' }}
                        align={{ base: 'flex-start', lg: 'center' }}
                        justify="space-between"
                        gap={3}
                    >
                        <Flex align="flex-start" gap={2.5} minW={0}>
                            <TrendingUp size={16} color="var(--text-primary)" style={{ marginTop: '2px', flexShrink: 0 }} />
                            <Text fontSize="sm" color="var(--text-primary)" fontWeight="500">
                                {snapshot.weekSummary.text}
                            </Text>
                        </Flex>

                        <Flex gap={1.5} wrap="wrap" flexShrink={0} role="group" aria-label="Analytics time range">
                            {RANGE_OPTIONS.map((opt) => {
                                const active = range === opt.value;
                                return (
                                    <Button
                                        key={opt.value}
                                        type="button"
                                        size="xs"
                                        borderRadius="full"
                                        px={3}
                                        aria-pressed={active}
                                        bg={active ? 'var(--accent)' : 'var(--bg-tertiary)'}
                                        color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                        borderWidth="1px"
                                        borderColor={active ? 'var(--accent)' : 'var(--border-color)'}
                                        _hover={{
                                            bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)',
                                            color: active ? 'var(--bg-primary)' : 'var(--text-primary)',
                                        }}
                                        onClick={() => handleSelectRange(opt.value)}
                                    >
                                        {opt.label}
                                    </Button>
                                );
                            })}
                        </Flex>
                    </Flex>

                    <SimpleGrid columns={{ base: 1, sm: 2, lg: 4 }} gap={3} mb={6}>
                        <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <CompactErrorFallback label="Stat card unavailable" onRetry={reset} minH="96px" />}>
                            <StatCard
                                label="Total Study Time"
                                value={formatDurationHuman(snapshot.totalSeconds)}
                                icon={<Clock size={14} />}
                                subtext={timeDelta.text}
                                subtextTone={timeDelta.tone}
                            />
                        </ErrorBoundary>
                        <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <CompactErrorFallback label="Stat card unavailable" onRetry={reset} minH="96px" />}>
                            <StatCard
                                label="Active Days"
                                value={snapshot.activeDays}
                                icon={<Calendar size={14} />}
                                subtext={daysDelta.text}
                                subtextTone={daysDelta.tone}
                            />
                        </ErrorBoundary>
                        <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <CompactErrorFallback label="Stat card unavailable" onRetry={reset} minH="96px" />}>
                            <StatCard
                                label="Sessions"
                                value={snapshot.sessionCount}
                                icon={<PlayCircle size={14} />}
                                subtext={sessionsDelta.text}
                                subtextTone={sessionsDelta.tone}
                            />
                        </ErrorBoundary>
                        <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <CompactErrorFallback label="Stat card unavailable" onRetry={reset} minH="96px" />}>
                            <StatCard
                                label="Current Streak"
                                value={`${snapshot.currentStreak} ${snapshot.currentStreak === 1 ? 'day' : 'days'}`}
                                icon={<Flame size={14} color="#f59e0b" />}
                                accentValue
                                subtext={`This week: ${formatDurationHuman(snapshot.weekSummary.totalSeconds)}`}
                            />
                        </ErrorBoundary>
                    </SimpleGrid>

                    {/* Daily Study Goal + Goal History */}
                    <ErrorBoundary resetKeys={[range, dailyGoalMinutes]} fallback={({ reset }) => <Box mb={6}><CompactErrorFallback label="Daily study goal card couldn't be displayed" onRetry={reset} /></Box>}>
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
                                    <Text fontSize="xs" color="var(--text-secondary)">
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

                                <Suspense fallback={<Box h="84px" mt={3} bg="var(--bg-tertiary)" borderRadius="md" />}>
                                    <DailyGoalHistoryCard
                                        daysMet={snapshot.dailyGoalHistory.daysMet}
                                        totalDays={snapshot.dailyGoalHistory.totalDays}
                                        goalMinutes={snapshot.dailyGoalHistory.goalMinutes}
                                        days={snapshot.dailyGoalHistory.days}
                                    />
                                </Suspense>
                            </Box>
                        )}
                    </Box>
                    </ErrorBoundary>

                    <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <Box mb={6}><CompactErrorFallback label="Best study hours card couldn't be displayed" onRetry={reset} /></Box>}>
                        <Suspense fallback={<Box h="160px" mb={6} bg="var(--bg-secondary)" borderRadius="xl" />}>
                            <BestStudyHoursCard
                                hourlySeconds={snapshot.hourlySeconds}
                                insightLabel={snapshot.bestStudyWindowLabel}
                                totalSessions={totalAllTimeSessions}
                            />
                        </Suspense>
                    </ErrorBoundary>

                    <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <Box mb={6}><CompactErrorFallback label="Playlist completion card couldn't be displayed" onRetry={reset} /></Box>}>
                        <Suspense fallback={<Box h="160px" mb={6} bg="var(--bg-secondary)" borderRadius="xl" />}>
                            <PlaylistCompletionCard items={snapshot.playlistCompletions} />
                        </Suspense>
                    </ErrorBoundary>

                    <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <Box mb={6}><CompactErrorFallback label="Subject breakdown card couldn't be displayed" onRetry={reset} /></Box>}>
                        <Suspense fallback={<Box h="140px" mb={6} bg="var(--bg-secondary)" borderRadius="xl" />}>
                            <SubjectBreakdownCard items={snapshot.subjectBreakdown} />
                        </Suspense>
                    </ErrorBoundary>

                    <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <Box mb={6}><CompactErrorFallback label="Study heatmap couldn't be displayed" onRetry={reset} /></Box>}>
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
                            <Suspense fallback={<Box h="120px" bg="var(--bg-tertiary)" borderRadius="md" />}>
                                <StudyHeatmap data={snapshot.heatmapDays} />
                            </Suspense>
                        </Box>
                    </Box>
                    </ErrorBoundary>

                    <ErrorBoundary resetKeys={[range]} fallback={({ reset }) => <CompactErrorFallback label="Recent sessions couldn't be displayed" onRetry={reset} />}>
                    <Box>
                        <Heading size="sm" mb={3} color="var(--text-primary)">Recent Sessions</Heading>
                        <Box display="flex" flexDirection="column" gap={2}>
                            {recentSessions.slice(0, 50).map((session) => (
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
                                                <Text fontSize="xs" color="var(--text-secondary)">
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
                    </Box>
                    </ErrorBoundary>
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
