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
import { BarChart3, Download, Clock, RefreshCcw, AlertCircle, Calendar, PlayCircle, Flame } from 'lucide-react';
import { getDailyStudyMinutes, getStudySessions, getVideos, type StudySession, type Video } from '../db/db';
import { StudyHeatmap } from '../features/analytics/StudyHeatmap';
import { exportSessionsToCSV } from '../utils/exportCsv';
import { useAuthSession } from '../hooks/useAuthSession';
import { flushVideoLogsNow, queueVideoLogsFromStudyHistory } from '../services/videoLogSync';
import { formatDurationHuman } from '../utils/duration';

export function AnalyticsPage() {
    const { user, isConfigured } = useAuthSession();
    const [dailyData, setDailyData] = useState<{ date: string; totalMinutes: number }[]>([]);
    const [sessions, setSessions] = useState<StudySession[]>([]);
    const [videoMap, setVideoMap] = useState<Map<string, Video>>(new Map());
    const [exporting, setExporting] = useState(false);
    const [isSyncDialogOpen, setIsSyncDialogOpen] = useState(false);

    const refreshData = useCallback(async () => {
        const [daily, allSessions, allVideos] = await Promise.all([
            getDailyStudyMinutes(),
            getStudySessions(),
            getVideos(),
        ]);
        setDailyData(daily);
        setSessions(allSessions);
        const map = new Map<string, Video>();
        for (const v of allVideos) map.set(v.id, v);
        setVideoMap(map);
    }, []);

    useEffect(() => {
        void refreshData();
    }, [refreshData]);

    const stats = useMemo(() => {
        const totalSeconds = sessions.reduce((sum, s) => sum + s.focusedDurationSeconds, 0);
        const daySet = new Set(sessions.map((s) => s.startTime.slice(0, 10)));
        const totalDays = daySet.size;
        const totalSessions = sessions.length;

        // Calculate current streak (consecutive days ending today or yesterday)
        let currentStreak = 0;
        const cursor = new Date();
        const todayStr = cursor.toISOString().slice(0, 10);
        if (!daySet.has(todayStr)) {
            cursor.setDate(cursor.getDate() - 1);
        }
        while (daySet.has(cursor.toISOString().slice(0, 10))) {
            currentStreak += 1;
            cursor.setDate(cursor.getDate() - 1);
        }

        return { totalSeconds, totalDays, totalSessions, currentStreak };
    }, [sessions]);

    const subjectBreakdown = useMemo(() => {
        const totals: Record<string, number> = {};
        let grandTotal = 0;
        for (const s of sessions) {
            const tag = videoMap.get(s.videoId)?.tag ?? 'untagged';
            totals[tag] = (totals[tag] ?? 0) + s.focusedDurationSeconds;
            grandTotal += s.focusedDurationSeconds;
        }
        const meta: Record<string, { label: string; color: string }> = {
            physics: { label: 'Physics', color: '#6366f1' },
            chemistry: { label: 'Chemistry', color: '#10b981' },
            maths: { label: 'Mathematics', color: '#f59e0b' },
            custom: { label: 'Custom', color: '#f65ca4' },
            untagged: { label: 'Untagged', color: '#64748b' },
        };
        return Object.entries(totals)
            .map(([key, seconds]) => ({
                key,
                label: meta[key]?.label ?? key,
                color: meta[key]?.color ?? '#64748b',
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
                        onClick={async () => {
                            await queueVideoLogsFromStudyHistory();
                            const result = await flushVideoLogsNow();
                            if (!result.ok) {
                                setIsSyncDialogOpen(true);
                            }
                        }}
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
                                <AlertCircle size={20} color="var(--text-secondary)" />
                                <Text fontWeight="600" fontSize="lg">Sync Failed</Text>
                            </Flex>
                        </DialogTitle>
                    </DialogHeader>
                    <DialogBody pb={6}>
                        <Text color="var(--text-secondary)" fontSize="sm" lineHeight="1.6">
                            Sync failed. Confirm you are signed in and your Supabase environment variables are correct, then retry.
                        </Text>
                    </DialogBody>
                    <DialogFooter>
                        <Button
                            size="sm"
                            px={4}
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => setIsSyncDialogOpen(false)}
                        >
                            Understood
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </DialogRoot>

            {/* Stats */}
            <SimpleGrid columns={{ base: 2, md: 4 }} gap={3} mb={6}>
                <Box p={4} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="xl">
                    <Flex align="center" gap={2} color="var(--text-muted)" mb={1.5}>
                        <Clock size={14} />
                        <Text fontSize="xs">Total Study Time</Text>
                    </Flex>
                    <Text fontSize={{ base: 'xl', md: '2xl' }} fontWeight="700" color="var(--text-primary)">
                        {formatDurationHuman(stats.totalSeconds)}
                    </Text>
                </Box>
                <Box p={4} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="xl">
                    <Flex align="center" gap={2} color="var(--text-muted)" mb={1.5}>
                        <Calendar size={14} />
                        <Text fontSize="xs">Active Days</Text>
                    </Flex>
                    <Text fontSize={{ base: 'xl', md: '2xl' }} fontWeight="700" color="var(--text-primary)">
                        {stats.totalDays}
                    </Text>
                </Box>
                <Box p={4} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="xl">
                    <Flex align="center" gap={2} color="var(--text-muted)" mb={1.5}>
                        <PlayCircle size={14} />
                        <Text fontSize="xs">Sessions</Text>
                    </Flex>
                    <Text fontSize={{ base: 'xl', md: '2xl' }} fontWeight="700" color="var(--text-primary)">
                        {stats.totalSessions}
                    </Text>
                </Box>
                <Box p={4} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="xl">
                    <Flex align="center" gap={2} color="var(--text-muted)" mb={1.5}>
                        <Flame size={14} color="#f59e0b" />
                        <Text fontSize="xs">Current Streak</Text>
                    </Flex>
                    <Text fontSize={{ base: 'xl', md: '2xl' }} fontWeight="700" color="var(--accent)">
                        {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}
                    </Text>
                </Box>
            </SimpleGrid>

            {/* Subject Breakdown */}
            {subjectBreakdown.length > 0 && (
                <Box
                    mb={6}
                    p={{ base: 4, md: 5 }}
                    bg="var(--bg-secondary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    borderRadius="xl"
                >
                    <Heading size="sm" mb={4} color="var(--text-primary)">Subject Breakdown</Heading>
                    <Flex direction="column" gap={3}>
                        {subjectBreakdown.map((item) => (
                            <Box key={item.key}>
                                <Flex justify="space-between" mb={1.5} fontSize="xs">
                                    <Text color="var(--text-primary)" fontWeight="500">{item.label}</Text>
                                    <Text color="var(--text-secondary)" fontFamily="mono">
                                        {formatDurationHuman(item.seconds)} ({item.percent}%)
                                    </Text>
                                </Flex>
                                <Box w="100%" h="6px" bg="var(--bg-tertiary)" borderRadius="full" overflow="hidden">
                                    <Box
                                        h="100%"
                                        w={`${item.percent}%`}
                                        bg={item.color}
                                        borderRadius="full"
                                        transition="width 0.3s ease"
                                    />
                                </Box>
                            </Box>
                        ))}
                    </Flex>
                </Box>
            )}

            {/* Heatmap */}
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

            {/* Recent Sessions */}
            <Box>
                <Heading size="sm" mb={3} color="var(--text-primary)">Recent Sessions</Heading>
                {sessions.length === 0 ? (
                    <Box
                        p={8}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="xl"
                        textAlign="center"
                    >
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
        </Box>
    );
}
