import { useState, useEffect, useCallback } from 'react';
import { Box, Flex, Text, Button, Textarea, IconButton } from '@chakra-ui/react';
import { BookmarkPlus, Trash2, Clock } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import { addVideoNote, deleteVideoNote, getVideoNotes, type VideoNote } from '../../db/db';
import { formatDuration } from '../../utils/duration';

interface VideoNotesPanelProps {
    videoId: string;
    getCurrentTime: () => number;
    onSeek: (seconds: number) => void;
    onNotesChange?: (notes: VideoNote[]) => void;
}

export function VideoNotesPanel({ videoId, getCurrentTime, onSeek, onNotesChange }: VideoNotesPanelProps) {
    const [notes, setNotes] = useState<VideoNote[]>([]);
    const [draft, setDraft] = useState('');
    const [saving, setSaving] = useState(false);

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

    return (
        <Box
            mt={6}
            p={4}
            bg="var(--bg-secondary)"
            borderWidth="1px"
            borderColor="var(--border-color)"
            borderRadius="lg"
        >
            <Flex align="center" justify="space-between" mb={3}>
                <Flex align="center" gap={2}>
                    <BookmarkPlus size={16} color="var(--text-primary)" />
                    <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                        Timestamped Notes
                    </Text>
                    <Text fontSize="xs" color="var(--text-muted)">
                        ({notes.length})
                    </Text>
                </Flex>
                <Text fontSize="xs" color="var(--text-muted)">
                    Ctrl+Enter to save at current timestamp
                </Text>
            </Flex>

            <Flex direction={{ base: 'column', sm: 'row' }} gap={2} mb={4}>
                <Textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Jot down a key concept, formula, or bookmark at the current timestamp..."
                    rows={2}
                    size="sm"
                    bg="var(--bg-tertiary)"
                    borderColor="var(--border-color)"
                    color="var(--text-primary)"
                    _placeholder={{ color: 'var(--text-muted)' }}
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
                    px={4}
                >
                    <BookmarkPlus size={14} />
                    Add Note
                </Button>
            </Flex>

            {notes.length === 0 ? (
                <Text fontSize="xs" color="var(--text-muted)">
                    No notes yet. Save a note to jump back to key moments later.
                </Text>
            ) : (
                <Flex direction="column" gap={2}>
                    {notes.map((note) => (
                        <Flex
                            key={note.id}
                            align="flex-start"
                            justify="space-between"
                            gap={3}
                            p={2.5}
                            bg="var(--bg-tertiary)"
                            borderRadius="md"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                        >
                            <Flex align="flex-start" gap={2.5} flex={1} minW={0}>
                                <Button
                                    size="xs"
                                    variant="outline"
                                    borderColor="var(--border-color)"
                                    color="var(--accent)"
                                    _hover={{ bg: 'var(--bg-hover)' }}
                                    onClick={() => onSeek(note.timestampSeconds)}
                                    fontFamily="mono"
                                    flexShrink={0}
                                    px={2}
                                    gap={1}
                                >
                                    <Clock size={11} />
                                    {formatDuration(note.timestampSeconds)}
                                </Button>
                                <Text
                                    fontSize="sm"
                                    color="var(--text-primary)"
                                    whiteSpace="pre-wrap"
                                    wordBreak="break-word"
                                >
                                    {note.content}
                                </Text>
                            </Flex>
                            <IconButton
                                aria-label="Delete note"
                                size="xs"
                                variant="ghost"
                                color="var(--text-muted)"
                                _hover={{ color: '#ef4444', bg: 'rgba(239,68,68,0.1)' }}
                                onClick={() => void handleDelete(note.id)}
                                flexShrink={0}
                            >
                                <Trash2 size={13} />
                            </IconButton>
                        </Flex>
                    ))}
                </Flex>
            )}
        </Box>
    );
}
