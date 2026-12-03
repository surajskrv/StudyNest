import { useState, useEffect, useCallback } from 'react';
import { Box, Flex, Text, Button, Textarea, IconButton } from '@chakra-ui/react';
import { BookmarkPlus, ChevronUp, Play, StickyNote, Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { addVideoNote, deleteVideoNote, getVideoNotes, type VideoNote } from '../../db/db';
import { formatDuration } from '../../utils/duration';
import { MobileBottomSheet } from '../../components/ui/MobileBottomSheet';

interface VideoNotesPanelProps {
    videoId: string;
    getCurrentTime: () => number;
    onSeek: (seconds: number) => void;
    onNotesChange?: (notes: VideoNote[]) => void;
}

function formatRelativeDate(iso: string): string {
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return '';
    const diffMinutes = Math.floor((Date.now() - ts) / 60000);
    if (diffMinutes < 1) return 'Just now';
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return new Date(ts).toLocaleDateString();
}

export function VideoNotesPanel({
    videoId,
    getCurrentTime,
    onSeek,
    onNotesChange,
}: VideoNotesPanelProps) {
    const [notes, setNotes] = useState<VideoNote[]>([]);
    const [draft, setDraft] = useState('');
    const [saving, setSaving] = useState(false);
    const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

    const loadNotes = useCallback(async () => {
        const items = await getVideoNotes(videoId);
        setNotes(items);
        onNotesChange?.(items);
    }, [videoId, onNotesChange]);

    useEffect(() => {
        let cancelled = false;
        void getVideoNotes(videoId).then((items) => {
            if (cancelled) return;
            setNotes(items);
            onNotesChange?.(items);
        });
        return () => {
            cancelled = true;
        };
    }, [videoId, onNotesChange]);

    const handleAddNote = useCallback(async () => {
        const content = draft.trim();
        if (!content || saving) return;

        setSaving(true);
        try {
            const timestampSeconds = Math.max(0, Math.floor(getCurrentTime()));
            const note: VideoNote = {
                id: uuidv4(),
                videoId,
                timestampSeconds,
                content,
                createdAt: new Date().toISOString(),
            };
            await addVideoNote(note);
            setDraft('');
            await loadNotes();
        } finally {
            setSaving(false);
        }
    }, [draft, saving, getCurrentTime, videoId, loadNotes]);

    const handleDelete = useCallback(
        async (id: string) => {
            await deleteVideoNote(id);
            await loadNotes();
        },
        [loadNotes],
    );

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            void handleAddNote();
        }
    };

    const notesContent = (
        <>
            <Flex direction={{ base: 'column', sm: 'row' }} gap={2.5} mb={4}>
                <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Jot down a key concept, formula, or bookmark at the current timestamp..."
                    rows={2}
                    size="sm"
                    bg="var(--bg-primary)"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    _placeholder={{ color: 'var(--text-muted)' }}
                    _focus={{
                        borderColor: 'var(--accent)',
                        boxShadow: '0 0 0 1px var(--accent)',
                    }}
                    _hover={{ borderColor: 'var(--border-hover)' }}
                    resize="vertical"
                    flex={1}
                />
                <Button
                    size="sm"
                    bg="var(--accent)"
                    color="var(--bg-primary)"
                    _hover={{ bg: 'var(--accent-hover)' }}
                    onClick={() => void handleAddNote()}
                    disabled={!draft.trim()}
                    loading={saving}
                    alignSelf={{ base: 'stretch', sm: 'flex-end' }}
                    minH={{ base: '38px', sm: '32px' }}
                    px={4}
                    gap={1.5}
                    fontWeight="600"
                >
                    <BookmarkPlus size={14} />
                    Add Note
                </Button>
            </Flex>

            {notes.length === 0 ? (
                <Flex
                    direction="column"
                    align="center"
                    justify="center"
                    py={6}
                    px={4}
                    bg="var(--bg-tertiary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    borderStyle="dashed"
                    borderRadius="lg"
                    textAlign="center"
                    gap={1.5}
                >
                    <StickyNote size={18} color="var(--text-muted)" />
                    <Text fontSize="xs" color="var(--text-secondary)">
                        No notes yet. Add one at the current timestamp.
                    </Text>
                </Flex>
            ) : (
                <Flex direction="column" gap={2}>
                    {notes.map((note) => {
                        const relDate = formatRelativeDate(note.createdAt);
                        return (
                            <Flex
                                key={note.id}
                                align="flex-start"
                                justify="space-between"
                                gap={3}
                                p={3}
                                bg="var(--bg-tertiary)"
                                borderRadius="lg"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                _hover={{ borderColor: 'var(--border-hover)' }}
                                transition="border-color 0.15s"
                            >
                                <Flex align="flex-start" gap={3} flex={1} minW={0}>
                                    <Button
                                        size="xs"
                                        bg="rgba(255, 255, 255, 0.08)"
                                        borderWidth="1px"
                                        borderColor="rgba(255, 255, 255, 0.18)"
                                        color="var(--text-primary)"
                                        _hover={{
                                            bg: 'var(--accent)',
                                            color: 'var(--bg-primary)',
                                            borderColor: 'var(--accent)',
                                        }}
                                        onClick={() => {
                                            onSeek(note.timestampSeconds);
                                            setMobileSheetOpen(false);
                                        }}
                                        fontFamily="mono"
                                        fontWeight="600"
                                        flexShrink={0}
                                        px={2.5}
                                        h="28px"
                                        borderRadius="full"
                                        gap={1.5}
                                        title={`Jump to ${formatDuration(note.timestampSeconds)}`}
                                    >
                                        <Play size={10} fill="currentColor" />
                                        {formatDuration(note.timestampSeconds)}
                                    </Button>

                                    <Box flex={1} minW={0}>
                                        <Text
                                            fontSize="sm"
                                            color="var(--text-primary)"
                                            whiteSpace="pre-wrap"
                                            wordBreak="break-word"
                                            lineHeight="1.5"
                                        >
                                            {note.content}
                                        </Text>
                                        {relDate && (
                                            <Text fontSize="2xs" color="var(--text-muted)" mt={1}>
                                                {relDate}
                                            </Text>
                                        )}
                                    </Box>
                                </Flex>

                                <IconButton
                                    aria-label="Delete note"
                                    size="xs"
                                    minW="30px"
                                    minH="30px"
                                    variant="ghost"
                                    color="var(--text-muted)"
                                    _hover={{ color: '#ef4444', bg: 'rgba(239,68,68,0.12)' }}
                                    onClick={() => void handleDelete(note.id)}
                                    flexShrink={0}
                                >
                                    <Trash2 size={14} />
                                </IconButton>
                            </Flex>
                        );
                    })}
                </Flex>
            )}
        </>
    );

    return (
        <>
            {/* Mobile compact trigger bar -> opens bottom sheet */}
            <Flex
                display={{ base: 'flex', md: 'none' }}
                mt={4}
                p={3.5}
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="xl"
                align="center"
                justify="space-between"
                cursor="pointer"
                _hover={{ borderColor: 'var(--border-hover)', bg: 'var(--bg-tertiary)' }}
                onClick={() => setMobileSheetOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setMobileSheetOpen(true);
                    }
                }}
            >
                <Flex align="center" gap={2.5}>
                    <BookmarkPlus size={16} color="var(--text-primary)" />
                    <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                        Timestamped Notes
                    </Text>
                    <Box
                        px={2}
                        py={0.5}
                        borderRadius="full"
                        bg="var(--bg-tertiary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                    >
                        <Text fontSize="2xs" fontFamily="mono" color="var(--text-secondary)">
                            {notes.length}
                        </Text>
                    </Box>
                </Flex>
                <Flex align="center" gap={1} color="var(--text-secondary)" fontSize="xs" fontWeight="500">
                    <Text>Open</Text>
                    <ChevronUp size={15} />
                </Flex>
            </Flex>

            <MobileBottomSheet
                open={mobileSheetOpen}
                title={`Timestamped Notes (${notes.length})`}
                onClose={() => setMobileSheetOpen(false)}
            >
                {notesContent}
            </MobileBottomSheet>

            {/* Desktop inline notes panel */}
            <Box
                display={{ base: 'none', md: 'block' }}
                mt={6}
                p={4}
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="xl"
            >
                <Flex align="center" justify="space-between" mb={3} gap={2} wrap="wrap">
                    <Flex align="center" gap={2}>
                        <BookmarkPlus size={16} color="var(--text-primary)" />
                        <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                            Timestamped Notes
                        </Text>
                        <Box
                            px={2}
                            py={0.5}
                            borderRadius="full"
                            bg="var(--bg-tertiary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                        >
                            <Text fontSize="2xs" fontFamily="mono" color="var(--text-secondary)">
                                {notes.length}
                            </Text>
                        </Box>
                    </Flex>
                    <Text fontSize="xs" color="var(--text-muted)">
                        Ctrl/⌘ + Enter to save
                    </Text>
                </Flex>

                {notesContent}
            </Box>
        </>
    );
}
