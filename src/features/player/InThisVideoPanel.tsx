import { useState } from 'react';
import { Box, Flex, Text, Image, IconButton, Button } from '@chakra-ui/react';
import { X, CheckCircle2 } from 'lucide-react';
import type { Video, VideoChapter } from '../../db/db';
import { formatDuration } from '../../utils/duration';
import { toGridThumbnailUrl } from '../../utils/thumbnail';
import { findCurrentChapterIndex } from './playbackControlsLogic';

interface InThisVideoPanelProps {
    videoId: string;
    fallbackThumbnail?: string;
    chapters: VideoChapter[];
    currentTime: number;
    duration: number;
    playlistVideos: Video[];
    fullWidth?: boolean;
    inBottomSheet?: boolean;
    onSeek: (seconds: number) => void;
    onSelectLecture: (videoId: string) => void;
    onClose?: () => void;
}

function getChapterPreviewUrl(
    videoId: string,
    timeSeconds: number,
    duration: number,
    index: number,
    fallbackThumbnail?: string,
): string {
    if (index === 0 || timeSeconds === 0) {
        return fallbackThumbnail || `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`;
    }
    const ratio = duration > 0 ? timeSeconds / duration : (index % 3) * 0.3 + 0.2;
    if (ratio < 0.35) return `https://i.ytimg.com/vi/${videoId}/hq1.jpg`;
    if (ratio < 0.7) return `https://i.ytimg.com/vi/${videoId}/hq2.jpg`;
    return `https://i.ytimg.com/vi/${videoId}/hq3.jpg`;
}

export function InThisVideoPanel({
    videoId,
    fallbackThumbnail,
    chapters,
    currentTime,
    duration,
    playlistVideos,
    fullWidth = false,
    inBottomSheet = false,
    onSeek,
    onSelectLecture,
    onClose,
}: InThisVideoPanelProps) {
    const hasChapters = chapters.length > 0;
    const hasLectures = playlistVideos.length > 1;
    const [selectedTab, setSelectedTab] = useState<'chapters' | 'lectures'>(
        hasChapters ? 'chapters' : 'lectures',
    );

    if (!hasChapters && !hasLectures) return null;

    const activeTab =
        selectedTab === 'chapters' && !hasChapters
            ? 'lectures'
            : selectedTab === 'lectures' && !hasLectures
              ? 'chapters'
              : selectedTab;

    const activeIdx = findCurrentChapterIndex(chapters, currentTime);
    const activeChapterTime = activeIdx >= 0 ? (chapters[activeIdx]?.timeSeconds ?? -1) : -1;

    return (
        <Box
            w={inBottomSheet ? '100%' : { base: '100%', lg: fullWidth ? '100%' : '360px' }}
            flexShrink={0}
            bg={inBottomSheet ? 'transparent' : 'var(--bg-secondary)'}
            borderWidth={inBottomSheet ? '0' : '1px'}
            borderColor="var(--border-color)"
            borderRadius={inBottomSheet ? 'none' : 'xl'}
            overflow="hidden"
        >
            {/* Header matching YouTube's "In this video" */}
            {!inBottomSheet && (
                <Flex
                    align="center"
                    justify="space-between"
                    px={4}
                    pt={3.5}
                    pb={2}
                >
                    <Text fontSize="md" fontWeight="700" color="var(--text-primary)">
                        In this video
                    </Text>
                    {onClose && (
                        <IconButton
                            aria-label="Close panel"
                            size="xs"
                            variant="ghost"
                            color="var(--text-secondary)"
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            onClick={onClose}
                        >
                            <X size={16} />
                        </IconButton>
                    )}
                </Flex>
            )}

            {/* Tabs */}
            <Flex
                gap={2}
                px={inBottomSheet ? 1 : 4}
                pb={3}
                borderBottomWidth="1px"
                borderColor="var(--border-color)"
            >
                {hasChapters && (
                    <Button
                        size="xs"
                        borderRadius="md"
                        px={3}
                        bg={activeTab === 'chapters' ? 'var(--accent)' : 'var(--bg-tertiary)'}
                        color={activeTab === 'chapters' ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                        _hover={{
                            bg: activeTab === 'chapters' ? 'var(--accent-hover)' : 'var(--bg-hover)',
                            color: activeTab === 'chapters' ? 'var(--bg-primary)' : 'var(--text-primary)',
                        }}
                        onClick={() => setSelectedTab('chapters')}
                    >
                        Chapters
                    </Button>
                )}
                {hasLectures && (
                    <Button
                        size="xs"
                        borderRadius="md"
                        px={3}
                        bg={activeTab === 'lectures' ? 'var(--accent)' : 'var(--bg-tertiary)'}
                        color={activeTab === 'lectures' ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                        _hover={{
                            bg: activeTab === 'lectures' ? 'var(--accent-hover)' : 'var(--bg-hover)',
                            color: activeTab === 'lectures' ? 'var(--bg-primary)' : 'var(--text-primary)',
                        }}
                        onClick={() => setSelectedTab('lectures')}
                    >
                        Lectures ({playlistVideos.filter((v) => v.watched).length}/{playlistVideos.length})
                    </Button>
                )}
            </Flex>

            {/* Content list */}
            <Box
                maxH={inBottomSheet ? 'none' : { base: '340px', lg: '540px' }}
                overflowY={inBottomSheet ? 'visible' : 'auto'}
                p={inBottomSheet ? 1 : 2}
                pt={2}
            >
                {activeTab === 'chapters' ? (
                    <Flex direction="column" gap={1}>
                        {chapters.map((ch, idx) => {
                            const isActive = ch.timeSeconds === activeChapterTime;
                            const thumbUrl = getChapterPreviewUrl(
                                videoId,
                                ch.timeSeconds,
                                duration,
                                idx,
                                fallbackThumbnail,
                            );

                            return (
                                <Flex
                                    key={`${ch.timeSeconds}-${ch.title}`}
                                    as="button"
                                    w="100%"
                                    textAlign="left"
                                    align="center"
                                    gap={3}
                                    p={2}
                                    borderRadius="lg"
                                    bg={isActive ? 'var(--bg-active)' : 'transparent'}
                                    _hover={{ bg: isActive ? 'var(--bg-active)' : 'var(--bg-hover)' }}
                                    onClick={() => onSeek(ch.timeSeconds)}
                                    transition="background 0.15s"
                                >
                                    <Box
                                        w="104px"
                                        h="58px"
                                        borderRadius="md"
                                        overflow="hidden"
                                        bg="var(--bg-tertiary)"
                                        flexShrink={0}
                                    >
                                        <Image
                                            src={toGridThumbnailUrl(thumbUrl)}
                                            alt={ch.title}
                                            width={104}
                                            height={58}
                                            loading="lazy"
                                            decoding="async"
                                            w="100%"
                                            h="100%"
                                            objectFit="cover"
                                        />
                                    </Box>
                                    <Flex direction="column" align="flex-start" gap={1.5} minW={0} flex={1}>
                                        <Text
                                            fontSize="sm"
                                            fontWeight={isActive ? '600' : '500'}
                                            color="var(--text-primary)"
                                            lineClamp={2}
                                        >
                                            {ch.title}
                                        </Text>
                                        <Text
                                            fontSize="xs"
                                            fontFamily="mono"
                                            fontWeight="600"
                                            color="#3ea6ff"
                                            bg="rgba(62, 166, 255, 0.14)"
                                            px={1.5}
                                            py={0.5}
                                            borderRadius="sm"
                                        >
                                            {formatDuration(ch.timeSeconds)}
                                        </Text>
                                    </Flex>
                                </Flex>
                            );
                        })}
                    </Flex>
                ) : (
                    <Flex direction="column" gap={1}>
                        {playlistVideos.map((item, idx) => {
                            const isCurrent = item.id === videoId;
                            return (
                                <Flex
                                    key={item.id}
                                    as="button"
                                    w="100%"
                                    textAlign="left"
                                    align="center"
                                    gap={2.5}
                                    p={2}
                                    borderRadius="lg"
                                    bg={isCurrent ? 'var(--bg-active)' : 'transparent'}
                                    borderWidth="1px"
                                    borderColor={isCurrent ? 'var(--border-hover)' : 'transparent'}
                                    _hover={{ bg: 'var(--bg-hover)' }}
                                    onClick={() => {
                                        if (!isCurrent) onSelectLecture(item.id);
                                    }}
                                    transition="all 0.15s"
                                >
                                    <Text fontSize="xs" color="var(--text-muted)" fontFamily="mono" w="20px" flexShrink={0}>
                                        {idx + 1}
                                    </Text>
                                    <Box w="84px" h="47px" borderRadius="md" overflow="hidden" bg="var(--bg-tertiary)" flexShrink={0}>
                                        <Image
                                            src={toGridThumbnailUrl(item.thumbnailUrl)}
                                            alt={item.title}
                                            width={84}
                                            height={47}
                                            loading="lazy"
                                            decoding="async"
                                            w="100%"
                                            h="100%"
                                            objectFit="cover"
                                        />
                                    </Box>
                                    <Box flex={1} minW={0}>
                                        <Text
                                            fontSize="xs"
                                            fontWeight={isCurrent ? '600' : '500'}
                                            color={
                                                isCurrent
                                                    ? 'var(--text-primary)'
                                                    : item.watched
                                                      ? 'var(--text-muted)'
                                                      : 'var(--text-secondary)'
                                            }
                                            lineClamp={2}
                                        >
                                            {item.title}
                                        </Text>
                                    </Box>
                                    {item.watched && (
                                        <CheckCircle2 size={14} color="var(--green)" style={{ flexShrink: 0 }} />
                                    )}
                                </Flex>
                            );
                        })}
                    </Flex>
                )}
            </Box>
        </Box>
    );
}
