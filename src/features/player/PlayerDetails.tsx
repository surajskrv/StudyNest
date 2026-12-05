import { Link as RouterLink } from 'react-router-dom';
import { Badge, Box, Button, Flex, Heading, Text } from '@chakra-ui/react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { Video, VideoChapter, VideoTag } from '../../db/db';
import { PlayerStudyTools } from './PlayerStudyTools';
import { TAG_COLORS, TAG_OPTIONS } from './playerConstants';
import { formatDuration, formatDurationHuman } from '../../utils/duration';

interface PlayerDetailsProps {
    video: Video | null;
    loading: boolean;
    loadError: string | null;
    activeTag: VideoTag;
    isTrackingActive: boolean;
    displaySeconds: number;
    todayFocusedSeconds: number;
    dailyGoalMinutes: number;
    loopA: number | null;
    loopB: number | null;
    chapters?: VideoChapter[];
    currentTime?: number;
    onToggleWatched: () => void;
    onSelectTag: (tag: NonNullable<VideoTag>) => void;
    onSetLoopA: () => void;
    onSetLoopB: () => void;
    onClearLoop: () => void;
    onPrevChapter?: () => void;
    onNextChapter?: () => void;
}

export function PlayerDetails({
    video,
    loading,
    loadError,
    activeTag,
    isTrackingActive,
    displaySeconds,
    todayFocusedSeconds,
    dailyGoalMinutes,
    loopA,
    loopB,
    chapters = [],
    currentTime = 0,
    onToggleWatched,
    onSelectTag,
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
    onPrevChapter,
    onNextChapter,
}: PlayerDetailsProps) {
    return (
        <>
            <Flex
                justify="space-between"
                align={{ base: 'flex-start', md: 'center' }}
                mt={4}
                direction={{ base: 'column', md: 'row' }}
                gap={{ base: 3, md: 2 }}
            >
                <Box minW={0} flex={1}>
                    {loading ? (
                        <Box>
                            <Box
                                h="22px"
                                w={{ base: '80%', sm: '320px' }}
                                bg="var(--bg-tertiary)"
                                borderRadius="md"
                                mb={2}
                            />
                            <Box h="14px" w="160px" bg="var(--bg-tertiary)" borderRadius="sm" />
                        </Box>
                    ) : loadError ? (
                        <Flex align="center" gap={2} color="var(--red)">
                            <AlertCircle size={16} />
                            <Text fontSize="sm">{loadError}</Text>
                        </Flex>
                    ) : video ? (
                        <>
                            <Heading size="md" color="var(--text-primary)">
                                {video.title}
                            </Heading>
                            <Text fontSize="sm" color="var(--text-secondary)" mt={1}>
                                {video.channelName}
                            </Text>
                        </>
                    ) : (
                        <Flex align="center" gap={3} wrap="wrap">
                            <Text color="var(--text-muted)" fontSize="sm">
                                Video not found in your library.
                            </Text>
                            <RouterLink to="/">
                                <Text fontSize="xs" color="var(--accent)" textDecoration="underline">
                                    Return to Library
                                </Text>
                            </RouterLink>
                        </Flex>
                    )}
                </Box>

                <Flex align="center" gap={2} wrap="wrap" flexShrink={0}>
                    {video && (
                        <Button
                            size="xs"
                            variant="outline"
                            borderColor={
                                video.watched ? 'rgba(34, 197, 94, 0.4)' : 'var(--border-color)'
                            }
                            bg={video.watched ? 'rgba(34, 197, 94, 0.15)' : 'var(--bg-secondary)'}
                            color={video.watched ? 'var(--green)' : 'var(--text-secondary)'}
                            _hover={{
                                bg: video.watched ? 'rgba(34, 197, 94, 0.25)' : 'var(--bg-hover)',
                            }}
                            onClick={onToggleWatched}
                            px={2.5}
                            gap={1.5}
                        >
                            <CheckCircle2 size={13} />
                            {video.watched ? 'Watched' : 'Mark Watched'}
                        </Button>
                    )}
                    <Badge
                        bg={isTrackingActive ? 'rgba(34,197,94,0.15)' : 'var(--bg-tertiary)'}
                        color={isTrackingActive ? 'var(--green)' : 'var(--text-muted)'}
                        variant="subtle"
                        fontSize="xs"
                        px={2.5}
                        py={0.5}
                        borderRadius="md"
                    >
                        {isTrackingActive ? 'Tracking' : 'Paused'}
                    </Badge>
                    <Flex
                        align="center"
                        gap={1.5}
                        color="var(--text-secondary)"
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        px={2.5}
                        py={0.5}
                        borderRadius="md"
                        title="Current session focused time"
                    >
                        <Clock size={13} />
                        <Text fontSize="xs" fontFamily="mono">
                            {formatDuration(displaySeconds)}
                        </Text>
                    </Flex>
                    {(todayFocusedSeconds >= 60 || dailyGoalMinutes > 0) && (
                        <Flex
                            align="center"
                            gap={1.5}
                            color="var(--text-secondary)"
                            bg="var(--bg-secondary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            px={2.5}
                            py={0.5}
                            borderRadius="md"
                            title={
                                dailyGoalMinutes > 0
                                    ? `Today's study time toward ${dailyGoalMinutes}m goal`
                                    : "Today's focused study time"
                            }
                        >
                            <Text fontSize="xs" fontVariantNumeric="tabular-nums">
                                Today: {todayFocusedSeconds < 60 ? '0m' : formatDurationHuman(todayFocusedSeconds)}
                                {dailyGoalMinutes > 0 && ` / ${dailyGoalMinutes}m`}
                            </Text>
                        </Flex>
                    )}
                </Flex>
            </Flex>

            <PlayerStudyTools
                loopA={loopA}
                loopB={loopB}
                chapters={chapters}
                currentTime={currentTime}
                onSetLoopA={onSetLoopA}
                onSetLoopB={onSetLoopB}
                onClearLoop={onClearLoop}
                onPrevChapter={onPrevChapter}
                onNextChapter={onNextChapter}
            />

            {video && (
                <Flex gap={2} mt={3} flexWrap="wrap">
                    {TAG_OPTIONS.map(({ value, label, icon: Icon }) => {
                        const isSelected = activeTag === value;
                        const tagColor = TAG_COLORS[value];
                        return (
                            <Flex
                                key={value}
                                as="button"
                                align="center"
                                gap={1.5}
                                px={3}
                                py={1}
                                borderRadius="full"
                                borderWidth="1px"
                                borderColor={isSelected ? tagColor : 'var(--border-color)'}
                                bg={isSelected ? tagColor : 'transparent'}
                                color={isSelected ? 'white' : 'var(--text-secondary)'}
                                cursor="pointer"
                                transition="all 0.15s"
                                _hover={{
                                    borderColor: tagColor,
                                    color: isSelected ? 'white' : tagColor,
                                }}
                                onClick={() => onSelectTag(value)}
                                fontSize="xs"
                                fontWeight="500"
                            >
                                <Icon size={13} />
                                {label}
                            </Flex>
                        );
                    })}
                </Flex>
            )}

            <Text fontSize="xs" color="var(--text-secondary)" mt={3}>
                Shortcuts: Space/K play-pause • J/L or ←/→ ±10s • [/] or ,/. speed • A/B loop • P/N chapters • F fullscreen • Shift+F focus mode
            </Text>
        </>
    );
}
