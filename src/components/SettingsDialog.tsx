import { useState } from 'react';
import { Box, Flex, Text, Button } from '@chakra-ui/react';
import type { User } from '@supabase/supabase-js';
import { Check, Copy, Settings, Trash2 } from 'lucide-react';
import {
    clearErrorLog,
    formatErrorLogForCopy,
    useErrorLog,
} from '../services/errorLog';
import {
    DialogRoot,
    DialogContent,
    DialogHeader,
    DialogBody,
    DialogFooter,
    DialogTitle,
} from './ui/dialog';
import { SyncStatusPanel } from './SyncStatusBadge';
import { signInWithGoogle, signOut } from '../services/auth';
import {
    DAILY_GOAL_OPTIONS,
    getDailyGoalMinutes,
    setDailyGoalMinutes,
} from '../utils/studyStats';
import { SettingsDataSection } from './SettingsDataSection';

interface SettingsDialogProps {
    open: boolean;
    onClose: () => void;
    user: User | null;
    isConfigured: boolean;
    isOnline: boolean;
    isAuthLoading: boolean;
    isSyncing: boolean;
    onSyncNow: () => void;
    syncStatus: {
        state: string;
        queuedCount: number;
        lastSyncedAt: string | null;
        lastError: string | null;
    };
    isDebugVisible: boolean;
    onToggleDebug: () => void;
}

export function SettingsDialog({
    open,
    onClose,
    user,
    isConfigured,
    isOnline,
    isAuthLoading,
    isSyncing,
    onSyncNow,
    syncStatus,
    isDebugVisible,
    onToggleDebug,
}: SettingsDialogProps) {
    const [dailyGoal, setDailyGoal] = useState<number>(() => getDailyGoalMinutes());
    const [copiedLog, setCopiedLog] = useState(false);
    const errorLog = useErrorLog();
    const lastSyncedAtLabel = syncStatus.lastSyncedAt
        ? new Date(syncStatus.lastSyncedAt).toLocaleString()
        : 'Never';

    const handleSelectGoal = (minutes: number) => {
        setDailyGoal(minutes);
        setDailyGoalMinutes(minutes);
    };

    return (
        <DialogRoot open={open} onOpenChange={(e) => { if (!e.open) onClose(); }} placement="center">
            <DialogContent
                bg="var(--bg-secondary)"
                borderColor="var(--border-color)"
                borderWidth="1px"
                borderRadius="lg"
                p={{ base: 4, md: 6 }}
                maxW={{ base: 'calc(100vw - 1.5rem)', md: 'md' }}
            >
                <DialogHeader pb={3}>
                    <DialogTitle>
                        <Flex align="center" gap={2} color="var(--text-primary)">
                            <Settings size={18} />
                            <Text fontWeight="600" fontSize="lg">Settings</Text>
                        </Flex>
                    </DialogTitle>
                </DialogHeader>

                <DialogBody pb={4}>
                    <SyncStatusPanel
                        isConfigured={isConfigured}
                        isOnline={isOnline}
                        user={user}
                        isSyncing={isSyncing}
                        syncStatus={syncStatus}
                        onSyncNow={onSyncNow}
                        onSignIn={() => void signInWithGoogle()}
                    />

                    <Text fontSize="sm" color="var(--text-secondary)" mb={2}>Account</Text>
                    {user ? (
                        <Flex align="center" justify="space-between" mb={5}>
                            <Text fontSize="xs" color="var(--text-muted)">
                                Signed in as {user.email ?? user.id}
                            </Text>
                            <Button
                                size="sm"
                                bg="#ef4444"
                                color="white"
                                borderWidth="1px"
                                borderColor="#ef4444"
                                _hover={{ bg: '#dc2626', borderColor: '#dc2626' }}
                                _active={{ bg: '#b91c1c' }}
                                px={4}
                                onClick={() => void signOut()}
                            >
                                Sign out
                            </Button>
                        </Flex>
                    ) : (
                        <Button
                            size="sm"
                            w="full"
                            h="40px"
                            bg="white"
                            color="#3c4043"
                            borderWidth="1px"
                            borderColor="#dadce0"
                            fontWeight="500"
                            fontFamily="'Roboto','Arial',sans-serif"
                            _hover={{ bg: '#f8f9fa', borderColor: '#d2e3fc' }}
                            _active={{ bg: '#f1f3f4' }}
                            disabled={!isConfigured || isAuthLoading}
                            loading={isAuthLoading}
                            onClick={() => void signInWithGoogle()}
                            mb={5}
                        >
                            <Flex align="center" gap={2}>
                                <Box as="span" display="inline-flex" alignItems="center">
                                    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
                                        <path fill="#EA4335" d="M9 3.48c1.69 0 2.84.73 3.49 1.35l2.55-2.49C13.53.94 11.48 0 9 0 5.48 0 2.44 2.02.96 4.96l2.96 2.3C4.63 5.14 6.62 3.48 9 3.48z" />
                                        <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84c-.21 1.13-.84 2.08-1.8 2.72l2.91 2.26c1.7-1.57 2.69-3.88 2.69-6.62z" />
                                        <path fill="#FBBC05" d="M3.92 10.74a5.41 5.41 0 0 1 0-3.48l-2.96-2.3A9 9 0 0 0 0 9c0 1.45.35 2.82.96 4.04l2.96-2.3z" />
                                        <path fill="#34A853" d="M9 18c2.48 0 4.56-.82 6.08-2.22l-2.91-2.26c-.81.54-1.84.86-3.17.86-2.38 0-4.37-1.66-5.08-3.9l-2.96 2.3C2.44 15.98 5.48 18 9 18z" />
                                    </svg>
                                </Box>
                                <Text fontSize="sm">Sign in with Google</Text>
                            </Flex>
                        </Button>
                    )}

                    <Text fontSize="sm" color="var(--text-secondary)" mb={1}>Daily Study Goal</Text>
                    <Text fontSize="xs" color="var(--text-muted)" mb={2.5}>
                        Track your daily focused time toward a target
                    </Text>
                    <Flex gap={1.5} wrap="wrap" mb={5}>
                        {DAILY_GOAL_OPTIONS.map((minutes) => {
                            const active = dailyGoal === minutes;
                            return (
                                <Button
                                    key={minutes}
                                    type="button"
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
                                    onClick={() => handleSelectGoal(minutes)}
                                >
                                    {minutes === 0 ? 'Off' : `${minutes}m`}
                                </Button>
                            );
                        })}
                    </Flex>

                    <SettingsDataSection dialogOpen={open} />

                    <Text fontSize="sm" color="var(--text-secondary)" mb={2}>Debug</Text>
                    <Flex align="center" justify="space-between" mb={isDebugVisible ? 3 : 0}>
                        <Text fontSize="xs" color="var(--text-muted)">
                            Show sync diagnostics for troubleshooting
                        </Text>
                        <Button
                            size="xs"
                            bg={isDebugVisible ? '#0ea5e9' : 'var(--bg-tertiary)'}
                            color={isDebugVisible ? 'white' : 'var(--text-primary)'}
                            borderWidth="1px"
                            borderColor={isDebugVisible ? '#0284c7' : 'var(--border-color)'}
                            _hover={{
                                bg: isDebugVisible ? '#0284c7' : 'var(--bg-hover)',
                                borderColor: isDebugVisible ? '#0369a1' : 'var(--border-hover)',
                            }}
                            px={3}
                            onClick={onToggleDebug}
                        >
                            {isDebugVisible ? 'Turn Debug Off' : 'Turn Debug On'}
                        </Button>
                    </Flex>

                    {isDebugVisible && (
                        <Box borderWidth="1px" borderColor="var(--border-color)" borderRadius="md" p={3} bg="var(--bg-tertiary)">
                            <Flex wrap="wrap" gap={3}>
                                <Text fontSize="xs" color="var(--text-secondary)">Configured: {isConfigured ? 'yes' : 'no'}</Text>
                                <Text fontSize="xs" color="var(--text-secondary)">Auth Loading: {isAuthLoading ? 'yes' : 'no'}</Text>
                                <Text fontSize="xs" color="var(--text-secondary)">Manual Sync: {isSyncing ? 'running' : 'idle'}</Text>
                                <Text fontSize="xs" color="var(--text-secondary)">State: {syncStatus.state}</Text>
                                <Text fontSize="xs" color="var(--text-secondary)">Queued: {syncStatus.queuedCount}</Text>
                                <Text fontSize="xs" color="var(--text-secondary)">Last Synced: {lastSyncedAtLabel}</Text>
                                <Text fontSize="xs" color="var(--text-secondary)">Last Error: {syncStatus.lastError ?? 'none'}</Text>
                                <Text fontSize="xs" color="var(--text-secondary)">User ID: {user?.id ?? 'Not signed in'}</Text>
                            </Flex>

                            <Box mt={3} pt={3} borderTopWidth="1px" borderColor="var(--border-color)">
                                <Flex align="center" justify="space-between" mb={2} gap={2}>
                                    <Text fontSize="xs" fontWeight="600" color="var(--text-primary)">
                                        Error Log ({errorLog.length})
                                    </Text>
                                    <Flex gap={1.5}>
                                        <Button
                                            type="button"
                                            size="xs"
                                            variant="outline"
                                            borderColor="var(--border-color)"
                                            color="var(--text-primary)"
                                            _hover={{ bg: 'var(--bg-hover)' }}
                                            px={2.5}
                                            gap={1}
                                            onClick={() => {
                                                void navigator.clipboard
                                                    ?.writeText(formatErrorLogForCopy(errorLog))
                                                    .then(() => {
                                                        setCopiedLog(true);
                                                        window.setTimeout(() => setCopiedLog(false), 1800);
                                                    })
                                                    .catch(() => {});
                                            }}
                                        >
                                            {copiedLog ? <Check size={11} /> : <Copy size={11} />}
                                            {copiedLog ? 'Copied' : 'Copy'}
                                        </Button>
                                        {errorLog.length > 0 && (
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="ghost"
                                                color="var(--text-secondary)"
                                                _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                                                px={2}
                                                gap={1}
                                                onClick={clearErrorLog}
                                                aria-label="Clear error log"
                                            >
                                                <Trash2 size={11} />
                                                Clear
                                            </Button>
                                        )}
                                    </Flex>
                                </Flex>
                                {errorLog.length === 0 ? (
                                    <Text fontSize="xs" color="var(--text-secondary)">
                                        No runtime errors captured in this browser.
                                    </Text>
                                ) : (
                                    <Box maxH="140px" overflowY="auto" display="flex" flexDirection="column" gap={1.5}>
                                        {errorLog.slice(0, 10).map((entry) => (
                                            <Box
                                                key={entry.id}
                                                p={2}
                                                bg="var(--bg-secondary)"
                                                borderRadius="sm"
                                                borderWidth="1px"
                                                borderColor="var(--border-color)"
                                            >
                                                <Text fontSize="11px" color="var(--text-secondary)" fontFamily="mono">
                                                    {entry.timestamp} · {entry.source}
                                                </Text>
                                                <Text fontSize="xs" color="var(--text-primary)" lineClamp={2}>
                                                    {entry.message}
                                                </Text>
                                            </Box>
                                        ))}
                                    </Box>
                                )}
                            </Box>
                        </Box>
                    )}
                </DialogBody>

                <DialogFooter>
                    <Button
                        size="sm"
                        px={4}
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        onClick={onClose}
                    >
                        Close
                    </Button>
                </DialogFooter>
            </DialogContent>
        </DialogRoot>
    );
}
