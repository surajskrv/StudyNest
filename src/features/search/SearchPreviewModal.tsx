import { Box, Button, Flex, Text, useBreakpointValue } from '@chakra-ui/react';
import { Check, ExternalLink, ListVideo, Play, Plus } from 'lucide-react';
import {
    DialogBody,
    DialogCloseTrigger,
    DialogContent,
    DialogHeader,
    DialogRoot,
    DialogTitle,
} from '../../components/ui/dialog';
import { MobileBottomSheet } from '../../components/ui/MobileBottomSheet';
import type { SearchResult } from '../../services/youtube';

interface SearchPreviewModalProps {
    result: SearchResult | null;
    isAdded: boolean;
    isAdding: boolean;
    isOnline: boolean;
    onClose: () => void;
    onAdd: (result: SearchResult) => void;
    onAddAndWatch: (result: SearchResult) => void;
    onOpen: (result: SearchResult) => void;
}

function formatPublishedDate(iso: string): string {
    if (!iso) return '';
    const ts = Date.parse(iso);
    if (Number.isNaN(ts)) return '';
    return new Date(ts).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

export function SearchPreviewModal({
    result,
    isAdded,
    isAdding,
    isOnline,
    onClose,
    onAdd,
    onAddAndWatch,
    onOpen,
}: SearchPreviewModalProps) {
    const isDesktop = useBreakpointValue({ base: false, md: true }) ?? true;
    const isOpen = result !== null;

    if (!result) return null;

    const isPlaylist = result.type === 'playlist';
    const publishedLabel = formatPublishedDate(result.publishedAt);
    const description = result.description?.trim() ?? '';

    const bodyContent = (
        <Flex direction="column" gap={4}>
            {isPlaylist ? (
                <Flex
                    direction="column"
                    align="center"
                    justify="center"
                    p={5}
                    borderRadius="lg"
                    bg="var(--bg-tertiary)"
                    borderWidth="1px"
                    borderColor="var(--border-color)"
                    textAlign="center"
                    gap={2}
                >
                    <ListVideo size={28} color="var(--text-secondary)" />
                    <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                        Playlist preview
                    </Text>
                    <Text fontSize="xs" color="var(--text-secondary)" maxW="360px">
                        All videos in this playlist will be imported into your StudyNest library when you add it.
                    </Text>
                </Flex>
            ) : (
                <Box
                    position="relative"
                    w="100%"
                    borderRadius="lg"
                    overflow="hidden"
                    bg="black"
                    css={{ aspectRatio: '16 / 9' }}
                >
                    <iframe
                        src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(result.id)}?autoplay=0&rel=0`}
                        title={`Preview: ${result.title}`}
                        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        style={{
                            position: 'absolute',
                            inset: 0,
                            width: '100%',
                            height: '100%',
                            border: 0,
                        }}
                    />
                </Box>
            )}

            <Box>
                <Text fontSize="md" fontWeight="700" color="var(--text-primary)" lineHeight="1.35">
                    {result.title}
                </Text>
                <Flex align="center" gap={2} wrap="wrap" mt={1}>
                    <Text fontSize="xs" color="var(--text-secondary)" fontWeight="500">
                        {result.channelName}
                    </Text>
                    {publishedLabel && (
                        <Text fontSize="xs" color="var(--text-secondary)">
                            · {publishedLabel}
                        </Text>
                    )}
                </Flex>
                {description && (
                    <Text
                        fontSize="xs"
                        color="var(--text-secondary)"
                        mt={2.5}
                        lineHeight="1.55"
                        lineClamp={4}
                    >
                        {description}
                    </Text>
                )}
            </Box>

            {isAdded ? (
                <Flex align="center" justify="space-between" gap={3} wrap="wrap" pt={1}>
                    <Flex
                        align="center"
                        gap={1.5}
                        px={3}
                        py={1.5}
                        borderRadius="full"
                        bg="rgba(34, 197, 94, 0.14)"
                        borderWidth="1px"
                        borderColor="rgba(34, 197, 94, 0.35)"
                        color="#4ade80"
                        fontSize="xs"
                        fontWeight="600"
                    >
                        <Check size={14} />
                        Already in library
                    </Flex>
                    <Button
                        type="button"
                        size="sm"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={() => {
                            onClose();
                            onOpen(result);
                        }}
                        px={4}
                        gap={1.5}
                        fontWeight="600"
                    >
                        <ExternalLink size={14} />
                        Open
                    </Button>
                </Flex>
            ) : (
                <Flex direction={{ base: 'column', sm: 'row' }} gap={2.5} pt={1}>
                    <Button
                        type="button"
                        size="sm"
                        flex={1}
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        disabled={!isOnline || isAdding}
                        loading={isAdding}
                        onClick={() => onAdd(result)}
                        gap={1.5}
                    >
                        <Plus size={14} />
                        {isPlaylist ? 'Add playlist to library' : 'Add to library'}
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        flex={1}
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        disabled={!isOnline || isAdding}
                        loading={isAdding}
                        onClick={() => onAddAndWatch(result)}
                        gap={1.5}
                        fontWeight="600"
                    >
                        <Play size={14} fill="currentColor" />
                        {isPlaylist ? 'Add and open' : 'Add and start watching'}
                    </Button>
                </Flex>
            )}
        </Flex>
    );

    if (!isDesktop) {
        return (
            <MobileBottomSheet
                open={isOpen}
                title={isPlaylist ? 'Playlist Preview' : 'Video Preview'}
                onClose={onClose}
            >
                {bodyContent}
            </MobileBottomSheet>
        );
    }

    return (
        <DialogRoot
            open={isOpen}
            onOpenChange={(e) => {
                if (!e.open) onClose();
            }}
            placement="center"
            size="lg"
        >
            <DialogContent
                bg="var(--bg-secondary)"
                borderColor="var(--border-color)"
                borderWidth="1px"
                borderRadius="xl"
                boxShadow="xl"
                p={5}
            >
                <DialogHeader pt={0} pb={3} pr={8}>
                    <DialogTitle color="var(--text-primary)" fontSize="md" fontWeight="600">
                        {isPlaylist ? 'Playlist Preview' : 'Video Preview'}
                    </DialogTitle>
                </DialogHeader>
                <DialogCloseTrigger
                    top={4}
                    right={4}
                    color="var(--text-secondary)"
                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                />
                <DialogBody p={0}>{bodyContent}</DialogBody>
            </DialogContent>
        </DialogRoot>
    );
}
