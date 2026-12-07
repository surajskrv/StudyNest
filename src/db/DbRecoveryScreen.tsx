import { useState } from 'react';
import { Box, Button, Flex, Heading, Input, Text } from '@chakra-ui/react';
import { AlertTriangle, Download, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import {
    exportRecoverableDataJson,
    resetLocalDatabase,
    retryDbOpen,
    type DbHealthState,
} from './dbHealth';

interface DbRecoveryScreenProps {
    health: DbHealthState;
}

export function DbRecoveryScreen({ health }: DbRecoveryScreenProps) {
    const [retrying, setRetrying] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [confirmResetOpen, setConfirmResetOpen] = useState(false);
    const [resetInput, setResetInput] = useState('');
    const [resetting, setResetting] = useState(false);

    if (health.status === 'ok') return null;

    const handleExport = async () => {
        setExporting(true);
        try {
            const json = await exportRecoverableDataJson();
            const blob = new Blob([json], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `studynest-recovery-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            URL.revokeObjectURL(url);
        } finally {
            setExporting(false);
        }
    };

    const handleRetry = async () => {
        setRetrying(true);
        try {
            await retryDbOpen();
        } finally {
            setRetrying(false);
        }
    };

    const handleReset = async () => {
        if (resetInput.trim().toUpperCase() !== 'RESET' || resetting) return;
        setResetting(true);
        try {
            await resetLocalDatabase();
        } finally {
            setResetting(false);
        }
    };

    const title =
        health.status === 'blocked'
            ? 'Close other StudyNest tabs'
            : health.status === 'versionchange'
              ? 'StudyNest updated in another tab'
              : 'Local storage problem';

    return (
        <Flex
            minH="100vh"
            bg="var(--bg-primary)"
            color="var(--text-primary)"
            align="center"
            justify="center"
            p={6}
            role="alert"
        >
            <Box
                maxW="500px"
                w="100%"
                p={6}
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="xl"
                textAlign="center"
            >
                <Flex
                    w="48px"
                    h="48px"
                    mx="auto"
                    mb={4}
                    borderRadius="full"
                    bg="rgba(245, 158, 11, 0.14)"
                    align="center"
                    justify="center"
                >
                    <AlertTriangle size={24} color="#f59e0b" aria-hidden="true" />
                </Flex>

                <Heading size="md" mb={2}>{title}</Heading>
                <Text fontSize="sm" color="var(--text-secondary)" mb={5}>
                    {health.message ?? 'StudyNest could not access your local IndexedDB database.'}
                </Text>

                <Flex gap={2.5} justify="center" wrap="wrap" mb={4}>
                    {health.status === 'versionchange' ? (
                        <Button
                            size="sm"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => window.location.reload()}
                            px={4}
                            gap={1.5}
                        >
                            <RefreshCw size={14} />
                            Reload
                        </Button>
                    ) : (
                        <Button
                            size="sm"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            loading={retrying}
                            onClick={() => void handleRetry()}
                            px={4}
                            gap={1.5}
                        >
                            <RotateCcw size={14} />
                            Try again
                        </Button>
                    )}

                    <Button
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)' }}
                        loading={exporting}
                        onClick={() => void handleExport()}
                        px={4}
                        gap={1.5}
                    >
                        <Download size={14} />
                        Export what I can
                    </Button>
                </Flex>

                {health.status === 'error' && (
                    <Box pt={4} borderTopWidth="1px" borderColor="var(--border-color)" textAlign="left">
                        {!confirmResetOpen ? (
                            <Flex justify="center">
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    color="#fca5a5"
                                    _hover={{ bg: 'rgba(239, 68, 68, 0.12)' }}
                                    onClick={() => setConfirmResetOpen(true)}
                                    gap={1.5}
                                >
                                    <Trash2 size={12} />
                                    Reset local data (last resort)
                                </Button>
                            </Flex>
                        ) : (
                            <Box>
                                <Text fontSize="xs" color="#fca5a5" mb={2}>
                                    This permanently clears this browser&apos;s local StudyNest database. Export a backup first if possible. Type <strong>RESET</strong> to confirm:
                                </Text>
                                <Flex gap={2}>
                                    <Input
                                        size="xs"
                                        value={resetInput}
                                        onChange={(e) => setResetInput(e.target.value)}
                                        placeholder="Type RESET"
                                        bg="var(--bg-tertiary)"
                                        borderColor="var(--border-color)"
                                        color="var(--text-primary)"
                                    />
                                    <Button
                                        size="xs"
                                        bg="#ef4444"
                                        color="white"
                                        _hover={{ bg: '#dc2626' }}
                                        disabled={resetInput.trim().toUpperCase() !== 'RESET' || resetting}
                                        loading={resetting}
                                        onClick={() => void handleReset()}
                                        px={3}
                                    >
                                        Reset
                                    </Button>
                                    <Button
                                        size="xs"
                                        variant="ghost"
                                        color="var(--text-secondary)"
                                        onClick={() => {
                                            setConfirmResetOpen(false);
                                            setResetInput('');
                                        }}
                                    >
                                        Cancel
                                    </Button>
                                </Flex>
                            </Box>
                        )}
                    </Box>
                )}
            </Box>
        </Flex>
    );
}
