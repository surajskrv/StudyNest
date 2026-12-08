import type { ReactNode } from 'react';
import { Flex, IconButton, Text } from '@chakra-ui/react';
import {
    ArrowLeft,
    ChevronLeft,
    ChevronRight,
    Focus,
    Keyboard,
    ListOrdered,
    Maximize2,
    Minimize2,
    ShieldCheck,
} from 'lucide-react';
import { Button } from '@chakra-ui/react';
import type { Video } from '../../db/db';

interface PlayerHeaderProps {
    playlistId: string | null | undefined;
    hasSideContent: boolean;
    sidePanelOpen: boolean;
    strictFocus: boolean;
    theaterMode: boolean;
    focusMode: boolean;
    siblingCount: number;
    currentIndex: number;
    prevVideo: Video | null;
    nextVideo: Video | null;
    timerSlot?: ReactNode;
    onBackClick: () => void;
    onOpenSidePanel: () => void;
    onToggleStrictFocus: () => void;
    onToggleTheaterMode: () => void;
    onToggleFocusMode: () => void;
    onOpenShortcutsHelp: () => void;
    onNavigateSibling: (videoId: string) => void;
}

export function PlayerHeader({
    playlistId,
    hasSideContent,
    sidePanelOpen,
    strictFocus,
    theaterMode,
    focusMode,
    siblingCount,
    currentIndex,
    prevVideo,
    nextVideo,
    timerSlot,
    onBackClick,
    onOpenSidePanel,
    onToggleStrictFocus,
    onToggleTheaterMode,
    onToggleFocusMode,
    onOpenShortcutsHelp,
    onNavigateSibling,
}: PlayerHeaderProps) {
    return (
        <Flex align="center" justify="space-between" mb={3} gap={2} wrap="wrap">
            <Flex
                as="button"
                align="center"
                gap={1.5}
                color="var(--text-secondary)"
                _hover={{ color: 'var(--text-primary)' }}
                onClick={onBackClick}
                cursor="pointer"
            >
                <ArrowLeft size={16} />
                <Text fontSize="sm" fontWeight="500">
                    {playlistId ? 'Back to Playlist' : 'Back to Library'}
                </Text>
            </Flex>

            <Flex align="center" gap={2} wrap="wrap">
                {timerSlot}
                {hasSideContent && !sidePanelOpen && (
                    <Button
                        size="xs"
                        variant="outline"
                        bg="var(--bg-secondary)"
                        color="var(--text-secondary)"
                        borderColor="var(--border-color)"
                        _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                        onClick={onOpenSidePanel}
                        px={2.5}
                        gap={1.5}
                    >
                        <ListOrdered size={13} />
                        <Text fontSize="xs">In this video</Text>
                    </Button>
                )}

                <Button
                    size="xs"
                    variant={focusMode ? 'solid' : 'outline'}
                    bg={focusMode ? 'var(--accent)' : 'var(--bg-secondary)'}
                    color={focusMode ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                    borderColor="var(--border-color)"
                    _hover={{
                        bg: focusMode ? 'var(--accent-hover)' : 'var(--bg-hover)',
                        color: focusMode ? 'var(--bg-primary)' : 'var(--text-primary)',
                    }}
                    onClick={onToggleFocusMode}
                    title="Enter distraction-free Focus Mode (Shift+F)"
                    px={2.5}
                    gap={1.5}
                >
                    <Focus size={14} />
                    <Text fontSize="xs">Focus Mode</Text>
                </Button>

                <Button
                    size="xs"
                    variant={strictFocus ? 'solid' : 'outline'}
                    bg={strictFocus ? 'var(--accent)' : 'var(--bg-secondary)'}
                    color={strictFocus ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                    borderColor="var(--border-color)"
                    _hover={{
                        bg: strictFocus ? 'var(--accent-hover)' : 'var(--bg-hover)',
                        color: strictFocus ? 'var(--bg-primary)' : 'var(--text-primary)',
                    }}
                    onClick={onToggleStrictFocus}
                    title="Pause video automatically if you switch tabs"
                    px={2.5}
                    gap={1.5}
                >
                    <ShieldCheck size={14} />
                    <Text fontSize="xs">Strict Focus</Text>
                </Button>

                <Button
                    size="xs"
                    variant={theaterMode ? 'solid' : 'outline'}
                    bg={theaterMode ? 'var(--accent)' : 'var(--bg-secondary)'}
                    color={theaterMode ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                    borderColor="var(--border-color)"
                    _hover={{
                        bg: theaterMode ? 'var(--accent-hover)' : 'var(--bg-hover)',
                        color: theaterMode ? 'var(--bg-primary)' : 'var(--text-primary)',
                    }}
                    onClick={onToggleTheaterMode}
                    display={{ base: 'none', md: 'inline-flex' }}
                    px={2.5}
                    gap={1.5}
                >
                    {theaterMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                    <Text fontSize="xs">{theaterMode ? 'Default View' : 'Theater'}</Text>
                </Button>

                <IconButton
                    aria-label="Keyboard shortcuts (?)"
                    size="xs"
                    variant="outline"
                    bg="var(--bg-secondary)"
                    color="var(--text-secondary)"
                    borderColor="var(--border-color)"
                    _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                    onClick={onOpenShortcutsHelp}
                    title="Keyboard shortcuts (?)"
                >
                    <Keyboard size={14} />
                </IconButton>

                {siblingCount > 1 && (
                    <Flex
                        align="center"
                        gap={1}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="md"
                        px={1}
                    >
                        <IconButton
                            aria-label="Previous video"
                            size="xs"
                            variant="ghost"
                            color="var(--text-secondary)"
                            opacity={prevVideo ? 1 : 0.4}
                            _hover={
                                prevVideo
                                    ? { bg: 'var(--bg-hover)', color: 'var(--text-primary)' }
                                    : {}
                            }
                            disabled={!prevVideo}
                            onClick={() => prevVideo && onNavigateSibling(prevVideo.id)}
                        >
                            <ChevronLeft size={16} />
                        </IconButton>
                        <Text
                            fontSize="xs"
                            color="var(--text-secondary)"
                            minW="46px"
                            textAlign="center"
                            fontFamily="mono"
                        >
                            {currentIndex + 1}/{siblingCount}
                        </Text>
                        <IconButton
                            aria-label="Next video"
                            size="xs"
                            variant="ghost"
                            color="var(--text-secondary)"
                            opacity={nextVideo ? 1 : 0.4}
                            _hover={
                                nextVideo
                                    ? { bg: 'var(--bg-hover)', color: 'var(--text-primary)' }
                                    : {}
                            }
                            disabled={!nextVideo}
                            onClick={() => nextVideo && onNavigateSibling(nextVideo.id)}
                        >
                            <ChevronRight size={16} />
                        </IconButton>
                    </Flex>
                )}
            </Flex>
        </Flex>
    );
}
