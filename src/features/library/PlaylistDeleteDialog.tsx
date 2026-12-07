import { useEffect, useState } from 'react';
import { Box, Button, Flex, Spinner, Text } from '@chakra-ui/react';
import { AlertTriangle } from 'lucide-react';
import {
    getPlaylistDeletionSummary,
    type PlaylistDeletionSummary,
} from '../../db/db';
import { formatDurationHuman } from '../../utils/duration';
import {
    DialogBody,
    DialogCloseTrigger,
    DialogContent,
    DialogFooter,
    DialogHeader,
    DialogRoot,
    DialogTitle,
} from '../../components/ui/dialog';

interface PlaylistDeleteDialogProps {
    open: boolean;
    playlistId: string;
    playlistTitle: string;
    isLoading?: boolean;
    onDeleteAll: () => void | Promise<void>;
    onKeepVideos?: () => void | Promise<void>;
    onCancel: () => void;
}

export function PlaylistDeleteDialog({
    open,
    playlistId,
    playlistTitle,
    isLoading = false,
    onDeleteAll,
    onKeepVideos,
    onCancel,
}: PlaylistDeleteDialogProps) {
    const [summaryState, setSummaryState] = useState<{
        playlistId: string;
        summary: PlaylistDeletionSummary | null;
    } | null>(null);

    useEffect(() => {
        if (!open || !playlistId) return;
        let cancelled = false;
        void getPlaylistDeletionSummary(playlistId)
            .then((res) => {
                if (!cancelled) {
                    setSummaryState({ playlistId, summary: res });
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setSummaryState({ playlistId, summary: null });
                }
            });
        return () => {
            cancelled = true;
        };
    }, [open, playlistId]);

    const loadingSummary = open && summaryState?.playlistId !== playlistId;
    const summary = summaryState?.playlistId === playlistId ? summaryState.summary : null;

    const studyTimeLabel = summary
        ? summary.totalFocusedSeconds >= 60
            ? formatDurationHuman(summary.totalFocusedSeconds)
            : `${summary.totalFocusedSeconds}s`
        : '0s';

    return (
        <DialogRoot
            open={open}
            onOpenChange={(e) => {
                if (!e.open && !isLoading) {
                    onCancel();
                }
            }}
            role="alertdialog"
            placement="center"
            size="sm"
        >
            <DialogContent
                bg="var(--bg-secondary)"
                borderColor="var(--border-color)"
                borderWidth="1px"
                borderRadius="xl"
                boxShadow="xl"
                p={4}
            >
                <DialogHeader pt={1} pb={2} pr={8}>
                    <Flex align="center" gap={2.5}>
                        <Flex
                            align="center"
                            justify="center"
                            w={8}
                            h={8}
                            borderRadius="full"
                            bg="rgba(239, 68, 68, 0.14)"
                            color="var(--red)"
                            flexShrink={0}
                        >
                            <AlertTriangle size={16} />
                        </Flex>
                        <DialogTitle color="var(--text-primary)" fontSize="md" fontWeight="600">
                            Delete this playlist?
                        </DialogTitle>
                    </Flex>
                </DialogHeader>
                <DialogCloseTrigger
                    top={4}
                    right={4}
                    color="var(--text-secondary)"
                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                    disabled={isLoading}
                />

                <DialogBody py={2}>
                    <Box pl="42px">
                        {loadingSummary ? (
                            <Flex align="center" gap={2} py={2} color="var(--text-secondary)">
                                <Spinner size="xs" />
                                <Text fontSize="sm">Checking videos, notes, and study history…</Text>
                            </Flex>
                        ) : summary ? (
                            <Text color="var(--text-secondary)" fontSize="sm" lineHeight="1.6">
                                This deletes{' '}
                                <Text as="span" color="var(--text-primary)" fontWeight="600">
                                    &ldquo;{playlistTitle}&rdquo;
                                </Text>{' '}
                                with{' '}
                                <Text as="span" color="var(--text-primary)" fontWeight="600">
                                    {summary.videoCount}{' '}
                                    {summary.videoCount === 1 ? 'video' : 'videos'}
                                </Text>
                                ,{' '}
                                <Text as="span" color="var(--text-primary)" fontWeight="600">
                                    {summary.noteCount}{' '}
                                    {summary.noteCount === 1 ? 'note' : 'notes'}
                                </Text>
                                , and{' '}
                                <Text as="span" color="var(--text-primary)" fontWeight="600">
                                    {summary.sessionCount}{' '}
                                    {summary.sessionCount === 1 ? 'session' : 'sessions'} (
                                    {studyTimeLabel})
                                </Text>{' '}
                                of study history. Daily study time and streak history remain in Analytics.
                            </Text>
                        ) : (
                            <Text color="var(--text-secondary)" fontSize="sm" lineHeight="1.6">
                                This deletes &ldquo;{playlistTitle}&rdquo; and all of its videos and notes. Daily study time and streak history remain in Analytics.
                            </Text>
                        )}
                    </Box>
                </DialogBody>

                <DialogFooter pt={4} pb={1} gap={2} flexDirection="column" alignItems="stretch">
                    <Button
                        type="button"
                        size="sm"
                        bg="var(--red)"
                        color="white"
                        _hover={{ bg: '#dc2626' }}
                        onClick={() => void onDeleteAll()}
                        loading={isLoading}
                        loadingText="Deleting..."
                        px={4}
                        fontWeight="600"
                    >
                        Delete playlist and all data
                    </Button>
                    {onKeepVideos && (
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                            onClick={() => void onKeepVideos()}
                            disabled={isLoading}
                            px={4}
                        >
                            Remove only the playlist, keep my videos as standalone
                        </Button>
                    )}
                    <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        color="var(--text-secondary)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={onCancel}
                        disabled={isLoading}
                        px={4}
                    >
                        Cancel
                    </Button>
                </DialogFooter>
            </DialogContent>
        </DialogRoot>
    );
}
