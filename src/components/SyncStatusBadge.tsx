import { useEffect, useState } from 'react';
import { Box, Button, Flex, Spinner, Text } from '@chakra-ui/react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, Cloud, CloudOff, RefreshCcw } from 'lucide-react';
import {
    resolveSyncView,
    type SyncStatusSnapshot,
    type SyncTone,
} from '../services/syncErrors';

function useThirtySecondTicker(enabled: boolean): number {
    const [nowMs, setNowMs] = useState(() => Date.now());
    useEffect(() => {
        if (!enabled) return;
        const id = window.setInterval(() => {
            setNowMs(Date.now());
        }, 30_000);
        return () => window.clearInterval(id);
    }, [enabled]);
    return nowMs;
}

const TONE_STYLES: Record<SyncTone, { bg: string; border: string; text: string }> = {
    neutral: {
        bg: 'var(--bg-tertiary)',
        border: 'var(--border-color)',
        text: 'var(--text-secondary)',
    },
    amber: {
        bg: 'rgba(245, 158, 11, 0.12)',
        border: 'rgba(245, 158, 11, 0.35)',
        text: '#fde68a',
    },
    red: {
        bg: 'rgba(239, 68, 68, 0.12)',
        border: 'rgba(239, 68, 68, 0.35)',
        text: '#fca5a5',
    },
    green: {
        bg: 'var(--bg-tertiary)',
        border: 'var(--border-color)',
        text: 'var(--text-secondary)',
    },
};

interface SyncStatusChipProps {
    isConfigured: boolean;
    isOnline: boolean;
    user: User | null;
    isSyncing: boolean;
    syncStatus: SyncStatusSnapshot;
    onOpenSettings: () => void;
    onRetry: () => void;
}

export function SyncStatusChip({
    isConfigured,
    isOnline,
    user,
    isSyncing,
    syncStatus,
    onOpenSettings,
    onRetry,
}: SyncStatusChipProps) {
    const needsTicker = Boolean(
        isConfigured && isOnline && user && !isSyncing && syncStatus.state === 'idle' && syncStatus.lastSyncedAt,
    );
    const nowMs = useThirtySecondTicker(needsTicker);

    if (!isConfigured) return null;

    const view = resolveSyncView(
        { isConfigured, isOnline, user, isSyncing, syncStatus },
        nowMs,
    );
    const colors = TONE_STYLES[view.tone];
    const isError = view.tone === 'red';
    const isSignIn = !user && isOnline;
    const isClickable = isError || isSignIn;

    const handleClick = () => {
        if (isError) onRetry();
        else if (isSignIn) onOpenSettings();
    };

    const icon = view.isSpinning ? (
        <Spinner size="xs" color={colors.text} />
    ) : view.isOffline ? (
        <CloudOff size={14} color={colors.text} />
    ) : isError ? (
        <AlertCircle size={14} color={colors.text} />
    ) : (
        <Box position="relative" display="inline-flex" alignItems="center" justifyContent="center">
            <Cloud size={14} color={colors.text} />
            {view.tone === 'green' && (
                <Box
                    position="absolute"
                    bottom="-1px"
                    right="-2px"
                    h="6px"
                    w="6px"
                    borderRadius="full"
                    bg="#22c55e"
                    border="1px solid var(--bg-secondary)"
                />
            )}
            {view.tone === 'amber' && (
                <Box
                    position="absolute"
                    bottom="-1px"
                    right="-2px"
                    h="6px"
                    w="6px"
                    borderRadius="full"
                    bg="#f59e0b"
                    border="1px solid var(--bg-secondary)"
                />
            )}
        </Box>
    );

    return (
        <Button
            type="button"
            size="xs"
            h="30px"
            px={{ base: 2, lg: 2.5 }}
            minW="30px"
            borderRadius="full"
            bg={colors.bg}
            borderWidth="1px"
            borderColor={colors.border}
            color={colors.text}
            _hover={isClickable ? { bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' } : undefined}
            cursor={isClickable ? 'pointer' : 'default'}
            onClick={isClickable ? handleClick : onOpenSettings}
            aria-label={view.label}
            title={view.label}
            role="status"
            aria-live="polite"
            gap={1.5}
            flexShrink={0}
        >
            {icon}
            <Text display={{ base: 'none', lg: 'inline' }} fontSize="xs" fontWeight="500" whiteSpace="nowrap">
                {view.shortLabel}
            </Text>
        </Button>
    );
}

interface SyncStatusPanelProps {
    isConfigured: boolean;
    isOnline: boolean;
    user: User | null;
    isSyncing: boolean;
    syncStatus: SyncStatusSnapshot;
    onSyncNow: () => void;
    onSignIn?: () => void;
}

export function SyncStatusPanel({
    isConfigured,
    isOnline,
    user,
    isSyncing,
    syncStatus,
    onSyncNow,
    onSignIn,
}: SyncStatusPanelProps) {
    const needsTicker = Boolean(
        isConfigured && isOnline && user && !isSyncing && syncStatus.state === 'idle' && syncStatus.lastSyncedAt,
    );
    const nowMs = useThirtySecondTicker(needsTicker);
    const view = resolveSyncView(
        { isConfigured, isOnline, user, isSyncing, syncStatus },
        nowMs,
    );
    const colors = TONE_STYLES[view.tone];

    return (
        <Box mb={5}>
            <Text fontSize="sm" color="var(--text-secondary)" mb={2}>
                Cloud Sync
            </Text>
            <Flex
                align={{ base: 'flex-start', sm: 'center' }}
                justify="space-between"
                direction={{ base: 'column', sm: 'row' }}
                gap={3}
                p={3}
                borderRadius="md"
                borderWidth="1px"
                borderColor={colors.border}
                bg={colors.bg}
                role="status"
                aria-live="polite"
            >
                <Flex align="flex-start" gap={2.5} minW={0}>
                    <Box mt="2px" flexShrink={0}>
                        {view.isSpinning ? (
                            <Spinner size="xs" color={colors.text} />
                        ) : view.isOffline ? (
                            <CloudOff size={16} color={colors.text} />
                        ) : view.tone === 'red' ? (
                            <AlertCircle size={16} color={colors.text} />
                        ) : (
                            <Cloud size={16} color={colors.text} />
                        )}
                    </Box>
                    <Box minW={0}>
                        <Text fontSize="xs" fontWeight="600" color={view.tone === 'neutral' ? 'var(--text-primary)' : colors.text}>
                            {view.errorDetail ? view.errorDetail.title : view.label}
                        </Text>
                        {view.errorDetail ? (
                            <Text fontSize="xs" color="var(--text-secondary)" mt={0.5}>
                                {view.errorDetail.message}
                            </Text>
                        ) : isConfigured && user && !view.isOffline && (
                            <Text fontSize="2xs" color="var(--text-secondary)" mt={0.5}>
                                {syncStatus.lastSyncedAt
                                    ? `Last backup: ${new Date(syncStatus.lastSyncedAt).toLocaleString()}`
                                    : 'Automatic backup is active while signed in.'}
                            </Text>
                        )}
                    </Box>
                </Flex>

                {isConfigured && (
                    user ? (
                        <Button
                            size="xs"
                            px={3}
                            gap={1.5}
                            flexShrink={0}
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            disabled={!isOnline}
                            title={!isOnline ? 'Connect to the internet to sync' : undefined}
                            loading={isSyncing}
                            loadingText="Syncing"
                            onClick={onSyncNow}
                        >
                            <RefreshCcw size={12} />
                            {view.tone === 'red' ? 'Retry' : 'Sync now'}
                        </Button>
                    ) : (
                        onSignIn && (
                            <Button
                                size="xs"
                                px={3}
                                flexShrink={0}
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                disabled={!isOnline}
                                title={!isOnline ? 'Connect to the internet to sign in' : undefined}
                                onClick={onSignIn}
                            >
                                Sign in
                            </Button>
                        )
                    )
                )}
            </Flex>
            {isConfigured && (
                <Text fontSize="xs" color="var(--text-secondary)" mt={1.5}>
                    Syncs your study history and subject watch logs for the last 45 days.
                </Text>
            )}
        </Box>
    );
}
