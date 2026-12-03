import { useState } from 'react';
import { Link as RouterLink, useLocation } from 'react-router-dom';
import { Box, Flex, Text, Button, IconButton } from '@chakra-ui/react';
import { Library, Play, BarChart3, RefreshCcw, AlertCircle, Settings, Cloud, Search, Flame, Clock } from 'lucide-react';
import {
    DialogRoot,
    DialogContent,
    DialogHeader,
    DialogBody,
    DialogFooter,
    DialogTitle,
} from './ui/dialog';
import { SettingsDialog } from './SettingsDialog';
import { useAuthSession } from '../hooks/useAuthSession';
import { useVideoLogSyncStatus } from '../hooks/useVideoLogSyncStatus';
import { useStudySummary } from '../hooks/useStudySummary';
import { flushVideoLogsNow, queueVideoLogsFromStudyHistory } from '../services/videoLogSync';
import { formatDurationHuman } from '../utils/duration';
import { safeGetStorage, safeSetStorage } from '../utils/storage';

const NAV_ITEMS = [
    { to: '/', label: 'Library', icon: Library },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/analytics', label: 'Analytics', icon: BarChart3 },
];

export function NavBar() {
    const location = useLocation();
    const { user, isLoading: isAuthLoading, isConfigured } = useAuthSession();
    const syncStatus = useVideoLogSyncStatus();
    const { currentStreak, todaySeconds, dailyGoalMinutes } = useStudySummary(location.pathname);
    const [isSyncing, setIsSyncing] = useState(false);
    const [isErrorDialogOpen, setIsErrorDialogOpen] = useState(false);
    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [isDebugVisible, setIsDebugVisible] = useState<boolean>(
        () => safeGetStorage('studynest_debug_visible') === '1',
    );

    const statusColor = !isConfigured || syncStatus.state === 'error'
        ? '#ef4444'
        : (!user || syncStatus.state === 'syncing' || syncStatus.state === 'queued')
          ? '#f59e0b'
          : '#22c55e';
    const statusLabel = !isConfigured
        ? 'Not Configured'
        : !user
          ? 'Sign In Needed'
          : syncStatus.state === 'syncing'
            ? 'Syncing'
            : syncStatus.state === 'queued'
              ? 'Pending'
              : syncStatus.state === 'error'
                ? 'Error'
                : 'Healthy';

    const toggleDebugPanel = () => {
        setIsDebugVisible((prev) => {
            const next = !prev;
            safeSetStorage('studynest_debug_visible', next ? '1' : '0');
            return next;
        });
    };

    return (
        <Box
            position="sticky"
            top={0}
            zIndex={20}
            borderBottomWidth="1px"
            borderColor="var(--border-color)"
            bg="rgba(20, 20, 20, 0.88)"
            backdropFilter="blur(12px)"
        >
            <Flex
                maxW="1280px"
                mx="auto"
                px={{ base: 2.5, md: 6 }}
                h="56px"
                align="center"
                justify="space-between"
                gap={1.5}
            >
                <RouterLink to="/">
                    <Flex align="center" gap={2} flexShrink={0}>
                        <Play size={18} fill="white" color="white" />
                        <Text
                            fontWeight="700"
                            fontSize={{ base: 'sm', sm: 'md' }}
                            color="var(--text-primary)"
                            letterSpacing="-0.01em"
                        >
                            StudyNest
                        </Text>
                    </Flex>
                </RouterLink>

                <Flex gap={1} align="center">
                    {(currentStreak > 0 || dailyGoalMinutes > 0 || todaySeconds >= 60) && (
                        <RouterLink to="/analytics">
                            <Flex align="center" gap={1.5} mr={1.5}>
                                {currentStreak > 0 && (
                                    <Flex
                                        align="center"
                                        gap={1}
                                        px={2}
                                        py={1}
                                        borderRadius="full"
                                        bg="rgba(249, 115, 22, 0.12)"
                                        borderWidth="1px"
                                        borderColor="rgba(249, 115, 22, 0.28)"
                                        color="#fb923c"
                                        fontSize="xs"
                                        fontWeight="600"
                                        _hover={{ bg: 'rgba(249, 115, 22, 0.2)' }}
                                        transition="background 0.15s"
                                        title={`${currentStreak}-day study streak`}
                                    >
                                        <Flame size={13} fill="currentColor" />
                                        <Text fontVariantNumeric="tabular-nums">
                                            {currentStreak}d
                                        </Text>
                                        <Text display={{ base: 'none', lg: 'inline' }}>
                                            streak
                                        </Text>
                                    </Flex>
                                )}

                                {(todaySeconds >= 60 || dailyGoalMinutes > 0) && (
                                    <Flex
                                        display={{ base: 'none', md: 'flex' }}
                                        align="center"
                                        gap={1.5}
                                        px={2.5}
                                        py={1}
                                        borderRadius="full"
                                        bg="var(--bg-tertiary)"
                                        borderWidth="1px"
                                        borderColor="var(--border-color)"
                                        _hover={{ borderColor: 'var(--border-hover)' }}
                                        title={
                                            dailyGoalMinutes > 0
                                                ? `Today: ${todaySeconds < 60 ? '0m' : formatDurationHuman(todaySeconds)} / ${dailyGoalMinutes}m goal`
                                                : `Today's study time`
                                        }
                                    >
                                        <Clock size={12} color="var(--text-secondary)" />
                                        <Text
                                            fontSize="xs"
                                            color="var(--text-secondary)"
                                            fontVariantNumeric="tabular-nums"
                                        >
                                            {todaySeconds < 60 ? '0m' : formatDurationHuman(todaySeconds)}
                                        </Text>
                                        {dailyGoalMinutes > 0 && (
                                            <Box
                                                w="26px"
                                                h="4px"
                                                bg="var(--bg-active)"
                                                borderRadius="full"
                                                overflow="hidden"
                                            >
                                                <Box
                                                    h="100%"
                                                    bg={
                                                        todaySeconds >= dailyGoalMinutes * 60
                                                            ? 'var(--green)'
                                                            : 'var(--accent)'
                                                    }
                                                    w={`${Math.min(100, Math.round((todaySeconds / (dailyGoalMinutes * 60)) * 100))}%`}
                                                />
                                            </Box>
                                        )}
                                    </Flex>
                                )}
                            </Flex>
                        </RouterLink>
                    )}

                    <IconButton
                        h="32px"
                        w="32px"
                        minW="32px"
                        mr={{ base: 0.5, sm: '5px' }}
                        p={0}
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={async () => {
                            setIsSyncing(true);
                            try {
                                await queueVideoLogsFromStudyHistory();
                                const result = await flushVideoLogsNow();
                                if (!result.ok && result.reason === 'error') setIsErrorDialogOpen(true);
                            } catch (e) {
                                console.error('Failed to sync logs:', e);
                                setIsErrorDialogOpen(true);
                            } finally {
                                setIsSyncing(false);
                            }
                        }}
                        disabled={!isConfigured || !user}
                        loading={isSyncing}
                        aria-label="Sync video logs"
                        title={isConfigured ? 'Sync video logs' : 'Configure Supabase env vars'}
                    >
                        <RefreshCcw size={16} strokeWidth={1.75} />
                    </IconButton>

                    <Flex
                        display={{ base: 'none', sm: 'flex' }}
                        align="center"
                        justify="center"
                        h="32px"
                        w="32px"
                        mr={2}
                        borderRadius="md"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        bg="var(--bg-tertiary)"
                        title={`Cloud Sync ${statusLabel}`}
                    >
                        <Box position="relative" display="inline-flex" alignItems="center" justifyContent="center">
                            <Cloud size={15} color="var(--text-secondary)" />
                            <Box
                                position="absolute"
                                bottom="-1px"
                                right="-2px"
                                h="7px"
                                w="7px"
                                borderRadius="full"
                                bg={statusColor}
                                border="1px solid var(--bg-secondary)"
                            />
                        </Box>
                    </Flex>

                    {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
                        const isActive = location.pathname === to;
                        return (
                            <RouterLink key={to} to={to}>
                                <Flex
                                    align="center"
                                    gap={1.5}
                                    px={{ base: 2.5, sm: 3 }}
                                    py={1.5}
                                    borderRadius="md"
                                    bg={isActive ? 'var(--bg-active)' : 'transparent'}
                                    color={isActive ? 'var(--text-primary)' : 'var(--text-secondary)'}
                                    _hover={{ bg: 'var(--bg-hover)' }}
                                    transition="all 0.15s"
                                >
                                    <Icon size={16} />
                                    <Text display={{ base: 'none', sm: 'block' }} fontSize="sm" fontWeight={isActive ? '500' : '300'}>
                                        {label}
                                    </Text>
                                </Flex>
                            </RouterLink>
                        );
                    })}

                    <IconButton
                        h="32px"
                        w="32px"
                        minW="32px"
                        p={0}
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={() => setIsSettingsOpen(true)}
                        aria-label="Open settings"
                        title="Settings"
                    >
                        <Settings size={16} />
                    </IconButton>
                </Flex>
            </Flex>

            <SettingsDialog
                open={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                user={user}
                isConfigured={isConfigured}
                isAuthLoading={isAuthLoading}
                isSyncing={isSyncing}
                syncStatus={syncStatus}
                isDebugVisible={isDebugVisible}
                onToggleDebug={toggleDebugPanel}
            />

            <DialogRoot open={isErrorDialogOpen} onOpenChange={(e) => setIsErrorDialogOpen(e.open)} placement="center">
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
                            onClick={() => setIsErrorDialogOpen(false)}
                        >
                            Understood
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </DialogRoot>
        </Box>
    );
}
