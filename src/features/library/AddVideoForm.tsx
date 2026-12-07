import { useState, useCallback, useEffect, useRef, type FormEvent } from 'react';
import { Box, Input, Button, Text, Flex } from '@chakra-ui/react';
import { Plus, Link as LinkIcon, AlertCircle } from 'lucide-react';
import { parseYouTubeUrl, addVideoByUrl, importPlaylist } from '../../services/youtube';
import { enqueueOfflineLink } from '../../services/offlineAddQueue';
import { showErrorToast, showSuccessToast } from '../../utils/toast';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

interface AddVideoFormProps {
    onAdded: () => void;
    autoFocus?: boolean;
}

export function AddVideoForm({ onAdded, autoFocus = false }: AddVideoFormProps) {
    const [url, setUrl] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const isOnline = useOnlineStatus();
    const inputRef = useRef<HTMLInputElement | null>(null);

    useEffect(() => {
        if (!autoFocus) return;
        const timer = window.setTimeout(() => {
            inputRef.current?.focus();
        }, 40);
        return () => window.clearTimeout(timer);
    }, [autoFocus]);

    const handleSubmit = useCallback(
        async (e: FormEvent) => {
            e.preventDefault();
            setError('');

            const trimmed = url.trim();
            if (!trimmed) return;

            const parsed = parseYouTubeUrl(trimmed);
            if (!parsed) {
                const msg =
                    'Invalid YouTube URL. Supports: video links, playlist links, or video IDs.';
                setError(msg);
                showErrorToast('Invalid YouTube URL', msg);
                return;
            }

            if (!isOnline) {
                enqueueOfflineLink(trimmed);
                setUrl('');
                showSuccessToast(
                    'Saved offline',
                    'Your link is queued and will be added automatically when you reconnect.',
                );
                onAdded();
                return;
            }

            setLoading(true);
            try {
                const added =
                    parsed.type === 'playlist'
                        ? await importPlaylist(trimmed)
                        : await addVideoByUrl(trimmed);
                setUrl('');
                showSuccessToast('Added to library', added.title);
                onAdded();
            } catch (err) {
                const msg = err instanceof Error ? err.message : 'Failed to add video';
                setError(msg);
                showErrorToast('Could not add to library', msg);
            } finally {
                setLoading(false);
            }
        },
        [url, onAdded, isOnline],
    );

    return (
        <Box>
            <form onSubmit={(e) => void handleSubmit(e)}>
                <Flex gap={2.5} direction={{ base: 'column', sm: 'row' }}>
                    <Box position="relative" flex={1}>
                        <Box
                            position="absolute"
                            left={3}
                            top="50%"
                            transform="translateY(-50%)"
                            zIndex={1}
                            pointerEvents="none"
                        >
                            <LinkIcon size={16} color="var(--text-muted)" />
                        </Box>
                        <Input
                            ref={inputRef}
                            value={url}
                            onChange={(e) => {
                                setUrl(e.target.value);
                                if (error) setError('');
                            }}
                            placeholder="Paste YouTube URL or video ID..."
                            pl={10}
                            size="md"
                            bg="var(--bg-primary)"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _placeholder={{ color: 'var(--text-muted)' }}
                            _focus={{
                                borderColor: 'var(--accent)',
                                boxShadow: '0 0 0 1px var(--accent)',
                            }}
                            _hover={{ borderColor: 'var(--border-hover)' }}
                            disabled={loading}
                        />
                    </Box>
                    <Button
                        type="submit"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        loading={loading}
                        loadingText="Adding..."
                        size="md"
                        px={5}
                        gap={1.5}
                        fontWeight="600"
                        w={{ base: '100%', sm: 'auto' }}
                        title={!isOnline ? 'Queue link to add automatically when online' : undefined}
                    >
                        <Plus size={16} />
                        {isOnline ? 'Add' : 'Queue offline'}
                    </Button>
                </Flex>
            </form>
            {error && (
                <Flex align="center" gap={1.5} mt={2.5} color="var(--red)">
                    <AlertCircle size={14} style={{ flexShrink: 0 }} />
                    <Text fontSize="xs">{error}</Text>
                </Flex>
            )}
        </Box>
    );
}
