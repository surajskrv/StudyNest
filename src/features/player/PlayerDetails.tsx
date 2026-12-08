import { useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Flex, Heading, Input, Text } from '@chakra-ui/react';
import { AlertCircle, CheckCircle2, Plus, Tag, X } from 'lucide-react';
import type { Video, VideoChapter, VideoTag } from '../../db/db';
import {
    createCustomSubjectTag,
    CUSTOM_TAG_PALETTE,
    deleteCustomSubjectTag,
    useSubjectTags,
} from '../../utils/subjectTags';
import { PlayerStudyTools } from './PlayerStudyTools';
import { SessionDetailsClockGroup } from './SessionClockBadge';
import { TAG_OPTIONS } from './playerConstants';

interface PlayerDetailsProps {
    video: Video | null;
    loading: boolean;
    loadError: string | null;
    activeTag: VideoTag;
    isTrackingActive: boolean;
    todayBaselineSeconds: number;
    dailyGoalMinutes: number;
    getFocusedSeconds: () => number;
    loopA: number | null;
    loopB: number | null;
    chapters?: VideoChapter[];
    currentTime?: number;
    onToggleWatched: () => void;
    onSelectTag: (tag: NonNullable<VideoTag>) => void;
    onSetLoopA: () => void;
    onSetLoopB: () => void;
    onClearLoop: () => void;
    onSeekToLoopA?: () => void;
    onPrevChapter?: () => void;
    onNextChapter?: () => void;
}

export function PlayerDetails({
    video,
    loading,
    loadError,
    activeTag,
    isTrackingActive,
    todayBaselineSeconds,
    dailyGoalMinutes,
    getFocusedSeconds,
    loopA,
    loopB,
    chapters = [],
    currentTime = 0,
    onToggleWatched,
    onSelectTag,
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
    onSeekToLoopA,
    onPrevChapter,
    onNextChapter,
}: PlayerDetailsProps) {
    const subjectTags = useSubjectTags([activeTag]);
    const [creatingTag, setCreatingTag] = useState(false);
    const [newTagLabel, setNewTagLabel] = useState('');
    const [newTagColor, setNewTagColor] = useState<string>(CUSTOM_TAG_PALETTE[0] ?? '#38bdf8');

    const handleCreateTag = (e: React.FormEvent) => {
        e.preventDefault();
        const created = createCustomSubjectTag(newTagLabel, newTagColor);
        if (!created) return;
        setNewTagLabel('');
        setCreatingTag(false);
        onSelectTag(created.value);
    };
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
                            <Text color="var(--text-secondary)" fontSize="sm">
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
                    <SessionDetailsClockGroup
                        videoId={video?.id}
                        isTrackingActive={isTrackingActive}
                        todayBaselineSeconds={todayBaselineSeconds}
                        dailyGoalMinutes={dailyGoalMinutes}
                        getFocusedSeconds={getFocusedSeconds}
                    />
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
                onSeekToLoopA={onSeekToLoopA}
                onPrevChapter={onPrevChapter}
                onNextChapter={onNextChapter}
            />

            {video && (
                <Flex gap={2} mt={3} flexWrap="wrap" align="center">
                    {subjectTags.map(({ value, label, color, isCustom }) => {
                        const isSelected = activeTag === value;
                        const builtinIcon = TAG_OPTIONS.find((opt) => opt.value === value)?.icon ?? Tag;
                        const Icon = builtinIcon;
                        return (
                            <Flex
                                key={value}
                                align="center"
                                gap={1}
                                borderRadius="full"
                                borderWidth="1px"
                                borderColor={isSelected ? color : 'var(--border-color)'}
                                bg={isSelected ? color : 'transparent'}
                                color={isSelected ? 'white' : 'var(--text-secondary)'}
                                transition="all 0.15s"
                                _hover={{
                                    borderColor: color,
                                    color: isSelected ? 'white' : color,
                                }}
                                pr={isCustom && value !== 'custom' ? 1.5 : 0}
                            >
                                <Flex
                                    asChild
                                    align="center"
                                    gap={1.5}
                                    pl={3}
                                    pr={isCustom && value !== 'custom' ? 1 : 3}
                                    py={1}
                                    cursor="pointer"
                                    fontSize="xs"
                                    fontWeight="500"
                                >
                                    <button type="button" onClick={() => onSelectTag(value)}>
                                        <Icon size={13} />
                                        {label}
                                    </button>
                                </Flex>
                                {isCustom && value !== 'custom' && (
                                    <Box
                                        asChild
                                        aria-label={`Delete custom tag ${label}`}
                                        title={`Remove ${label} tag`}
                                        cursor="pointer"
                                        p={0.5}
                                        borderRadius="full"
                                        opacity={0.75}
                                        _hover={{ opacity: 1 }}
                                    >
                                        <button
                                            type="button"
                                            onClick={() => {
                                                if (activeTag === value) {
                                                    onSelectTag(value);
                                                }
                                                deleteCustomSubjectTag(value);
                                            }}
                                        >
                                            <X size={11} />
                                        </button>
                                    </Box>
                                )}
                            </Flex>
                        );
                    })}

                    {!creatingTag ? (
                        <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            borderStyle="dashed"
                            borderColor="var(--border-color)"
                            color="var(--text-secondary)"
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            borderRadius="full"
                            px={3}
                            gap={1}
                            onClick={() => setCreatingTag(true)}
                        >
                            <Plus size={12} />
                            New tag
                        </Button>
                    ) : (
                        <Flex
                            as="form"
                            onSubmit={handleCreateTag}
                            align="center"
                            gap={1.5}
                            p={1}
                            bg="var(--bg-secondary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="full"
                        >
                            <Input
                                size="xs"
                                w="135px"
                                borderRadius="full"
                                bg="var(--bg-primary)"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                placeholder="Tag name..."
                                value={newTagLabel}
                                onChange={(e) => setNewTagLabel(e.target.value)}
                                maxLength={28}
                                autoFocus
                            />
                            <Flex align="center" gap={1} px={1}>
                                {CUSTOM_TAG_PALETTE.slice(0, 5).map((swatch) => (
                                    <Box
                                        key={swatch}
                                        asChild
                                        aria-label={`Pick color ${swatch}`}
                                        w="14px"
                                        h="14px"
                                        borderRadius="full"
                                        bg={swatch}
                                        borderWidth="2px"
                                        borderColor={newTagColor === swatch ? 'white' : 'transparent'}
                                        cursor="pointer"
                                    >
                                        <button
                                            type="button"
                                            onClick={() => setNewTagColor(swatch)}
                                        />
                                    </Box>
                                ))}
                            </Flex>
                            <Button
                                type="submit"
                                size="xs"
                                borderRadius="full"
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                disabled={!newTagLabel.trim()}
                                px={2.5}
                            >
                                Add
                            </Button>
                            <Box
                                asChild
                                aria-label="Cancel new tag"
                                p={1}
                                color="var(--text-secondary)"
                                _hover={{ color: 'var(--text-primary)' }}
                                cursor="pointer"
                            >
                                <button
                                    type="button"
                                    onClick={() => {
                                        setCreatingTag(false);
                                        setNewTagLabel('');
                                    }}
                                >
                                    <X size={13} />
                                </button>
                            </Box>
                        </Flex>
                    )}
                </Flex>
            )}

            <Text fontSize="xs" color="var(--text-secondary)" mt={3}>
                Shortcuts: Space/K play-pause • J/L or ←/→ ±10s • [/] speed • 1 (1x) • 0 (0:00) • A/B/R loop • P/N chapters • F fullscreen • Shift+F focus mode
            </Text>
        </>
    );
}
