import { memo, useState } from 'react';
import { Box, Text, Image, IconButton, Flex, Input, Button } from '@chakra-ui/react';
import { Trash2, Play, Star, CheckCircle, Video as VideoIcon, Tag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Video, VideoTag } from '../../db/db';
import {
    deleteVideo,
    toggleVideoFavorite,
    toggleVideoWatched,
    updateVideoTag,
} from '../../db/db';
import { formatDuration } from '../../utils/duration';
import { toGridThumbnailUrl } from '../../utils/thumbnail';
import {
    createCustomSubjectTag,
    getSubjectTagMeta,
    useSubjectTags,
} from '../../utils/subjectTags';
import { isVideoNewFromSync } from '../../services/playlistAutoSyncLogic';
import { schedulePendingDelete, undoPendingDelete } from '../../services/pendingDeletes';
import { showErrorToast, showUndoToast } from '../../utils/toast';

interface VideoCardProps {
    video: Video;
    onUpdate: () => void;
    onToggleFavorite?: (videoId: string) => void | Promise<void>;
    onToggleWatched?: (videoId: string) => void | Promise<void>;
    onUpdateTag?: (videoId: string, tag: VideoTag) => void | Promise<void>;
    onDelete?: (videoId: string, title: string) => void | Promise<void>;
}

export const VideoCard = memo(function VideoCard({
    video,
    onUpdate,
    onToggleFavorite,
    onToggleWatched,
    onUpdateTag,
    onDelete,
}: VideoCardProps) {
    const navigate = useNavigate();
    const [tagPickerOpen, setTagPickerOpen] = useState(false);
    const [newTagName, setNewTagName] = useState('');
    const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null);
    const subjectTags = useSubjectTags([video.tag]);
    const activeTagMeta = video.tag ? getSubjectTagMeta(video.tag) : null;
    const showFallbackThumbnail =
        !video.thumbnailUrl || failedThumbnailUrl === video.thumbnailUrl;

    const handleDeleteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onDelete) {
            void onDelete(video.id, video.title);
            return;
        }
        const key = schedulePendingDelete({
            kind: 'video',
            id: video.id,
            delayMs: 6000,
            commit: async () => {
                await deleteVideo(video.id);
                onUpdate();
            },
            onUndo: onUpdate,
            onError: (err) => {
                showErrorToast(
                    'Failed to delete video',
                    err instanceof Error ? err.message : 'Please try again.',
                );
            },
        });
        showUndoToast({
            title: `Removed "${video.title}"`,
            durationMs: 6000,
            onUndo: () => {
                undoPendingDelete(key);
            },
        });
    };

    const handleToggleFavorite = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onToggleFavorite) {
            await onToggleFavorite(video.id);
            return;
        }
        await toggleVideoFavorite(video.id);
        onUpdate();
    };

    const handleToggleWatched = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onToggleWatched) {
            await onToggleWatched(video.id);
            return;
        }
        await toggleVideoWatched(video.id);
        onUpdate();
    };

    const handleSelectTag = async (e: React.MouseEvent, nextTag: VideoTag) => {
        e.stopPropagation();
        setTagPickerOpen(false);
        const resolved = video.tag === nextTag ? null : nextTag;
        if (onUpdateTag) {
            await onUpdateTag(video.id, resolved);
            return;
        }
        await updateVideoTag(video.id, resolved);
        onUpdate();
    };

    const handlePlay = () => {
        navigate(`/watch/${video.id}`);
    };

    const lastPosition = video.lastPositionSeconds ?? 0;
    const hasProgress = !video.watched && lastPosition > 0;
    const progressPercent =
        video.watched
            ? 100
            : video.durationSeconds > 0
              ? Math.min(100, Math.round((lastPosition / video.durationSeconds) * 100))
              : hasProgress
                ? 10
                : 0;

    return (
        <>
            <Box
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="lg"
                overflow="hidden"
                cursor="pointer"
                opacity={video.watched ? 0.75 : 1}
                transition="transform 0.2s, border-color 0.2s, opacity 0.2s, box-shadow 0.2s"
                display="flex"
                flexDirection="column"
                h="100%"
                _hover={{
                    transform: 'translateY(-2px)',
                    borderColor: 'var(--border-hover)',
                    boxShadow: 'lg',
                    opacity: 1,
                    '& .card-overlay': { opacity: 1 },
                    '& .card-play-btn': { transform: 'scale(1)' },
                }}
                onClick={handlePlay}
                role="article"
                aria-label={video.title}
            >
                {/* Thumbnail container */}
                <Box position="relative" paddingTop="56.25%" bg="var(--bg-tertiary)">
                    {showFallbackThumbnail ? (
                        <Flex
                            position="absolute"
                            top={0}
                            left={0}
                            w="100%"
                            h="100%"
                            align="center"
                            justify="center"
                            bg="var(--bg-tertiary)"
                        >
                            <VideoIcon size={36} color="var(--text-muted)" />
                        </Flex>
                    ) : (
                        <Image
                            src={toGridThumbnailUrl(video.thumbnailUrl)}
                            alt={video.title}
                            width={320}
                            height={180}
                            loading="lazy"
                            decoding="async"
                            onError={() => setFailedThumbnailUrl(video.thumbnailUrl)}
                            position="absolute"
                            top={0}
                            left={0}
                            w="100%"
                            h="100%"
                            objectFit="cover"
                        />
                    )}

                    {/* Duration badge */}
                    {video.durationSeconds > 0 && (
                        <Box
                            position="absolute"
                            bottom={2.5}
                            right={2}
                            bg="rgba(0, 0, 0, 0.82)"
                            color="white"
                            fontSize="xs"
                            fontWeight="600"
                            fontVariantNumeric="tabular-nums"
                            px={1.5}
                            py={0.5}
                            borderRadius="sm"
                            zIndex={1}
                        >
                            {formatDuration(video.durationSeconds)}
                        </Box>
                    )}

                    {/* Hover overlay with prominent play button */}
                    <Flex
                        className="card-overlay"
                        position="absolute"
                        top={0}
                        left={0}
                        right={0}
                        bottom={0}
                        bg="blackAlpha.600"
                        opacity={0}
                        transition="opacity 0.2s"
                        align="center"
                        justify="center"
                        zIndex={2}
                    >
                        <Flex
                            className="card-play-btn"
                            bg="white"
                            borderRadius="full"
                            p={3.5}
                            align="center"
                            justify="center"
                            boxShadow="0 4px 18px rgba(0, 0, 0, 0.45)"
                            transform="scale(0.9)"
                            transition="transform 0.2s"
                        >
                            <Play size={24} color="#000" fill="#000" style={{ marginLeft: '2px' }} />
                        </Flex>
                    </Flex>

                    {/* Favorite indicator */}
                    {video.favorite && (
                        <Flex
                            position="absolute"
                            top={2}
                            left={2}
                            bg="rgba(0, 0, 0, 0.72)"
                            p={1}
                            borderRadius="full"
                            zIndex={3}
                        >
                            <Star size={14} color="#facc15" fill="#facc15" />
                        </Flex>
                    )}

                    {/* Watched badge or New sync badge */}
                    {video.watched ? (
                        <Flex
                            position="absolute"
                            top={2}
                            right={2}
                            bg="rgba(0, 0, 0, 0.78)"
                            borderWidth="1px"
                            borderColor="rgba(34, 197, 94, 0.45)"
                            px={2}
                            py={0.5}
                            borderRadius="full"
                            align="center"
                            gap={1}
                            zIndex={3}
                        >
                            <CheckCircle size={12} color="#22c55e" />
                            <Text fontSize="2xs" fontWeight="600" color="#4ade80">
                                Watched
                            </Text>
                        </Flex>
                    ) : isVideoNewFromSync(video) ? (
                        <Box
                            position="absolute"
                            top={2}
                            right={2}
                            bg="#0284c7"
                            color="white"
                            px={2}
                            py={0.5}
                            borderRadius="full"
                            fontSize="2xs"
                            fontWeight="700"
                            letterSpacing="0.02em"
                            zIndex={3}
                        >
                            New
                        </Box>
                    ) : null}

                    {/* Progress bar */}
                    {(video.watched || (video.durationSeconds > 0 && lastPosition > 0) || hasProgress) && (
                        <Box
                            position="absolute"
                            bottom={0}
                            left={0}
                            right={0}
                            h="4px"
                            bg="rgba(0, 0, 0, 0.78)"
                            zIndex={3}
                        >
                            <Box
                                h="100%"
                                bg={video.watched ? 'var(--green)' : 'var(--accent)'}
                                w={`${progressPercent}%`}
                                transition="width 0.2s"
                            />
                        </Box>
                    )}
                </Box>

                {/* Card content */}
                <Flex p={3.5} direction="column" flex={1} justify="space-between" minW={0}>
                    <Box minW={0}>
                        <Text
                            fontSize="sm"
                            fontWeight="600"
                            color="var(--text-primary)"
                            lineClamp={2}
                            minH="2.5em"
                            overflowWrap="anywhere"
                        >
                            {video.title}
                        </Text>
                        <Text fontSize="xs" color="var(--text-secondary)" mt={1} lineClamp={1}>
                            {video.channelName}
                        </Text>
                        <Flex align="center" gap={2} mt={1} wrap="wrap">
                            {activeTagMeta && (
                                <Flex
                                    as="button"
                                    align="center"
                                    gap={1}
                                    px={2}
                                    py={0.5}
                                    borderRadius="full"
                                    bg={`${activeTagMeta.color}22`}
                                    borderWidth="1px"
                                    borderColor={`${activeTagMeta.color}55`}
                                    color={activeTagMeta.color}
                                    fontSize="2xs"
                                    fontWeight="600"
                                    cursor="pointer"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setTagPickerOpen((prev) => !prev);
                                    }}
                                    title="Change subject tag"
                                >
                                    <Box
                                        w="6px"
                                        h="6px"
                                        borderRadius="full"
                                        bg={activeTagMeta.color}
                                    />
                                    {activeTagMeta.label}
                                </Flex>
                            )}
                            {hasProgress && (
                                <Text
                                    fontSize="xs"
                                    color="var(--text-secondary)"
                                    fontVariantNumeric="tabular-nums"
                                >
                                    Resume at {formatDuration(lastPosition)}
                                </Text>
                            )}
                        </Flex>
                        {tagPickerOpen && (
                            <Flex
                                direction="column"
                                gap={1.5}
                                mt={2}
                                p={1.5}
                                bg="var(--bg-tertiary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                borderRadius="md"
                                onClick={(e) => e.stopPropagation()}
                            >
                                <Flex gap={1} wrap="wrap">
                                    {subjectTags.map(({ value, label, color }) => {
                                        const active = video.tag === value;
                                        return (
                                            <Box
                                                key={value}
                                                asChild
                                                px={2}
                                                py={0.5}
                                                borderRadius="full"
                                                fontSize="2xs"
                                                fontWeight="600"
                                                cursor="pointer"
                                                bg={active ? color : 'transparent'}
                                                color={active ? 'white' : 'var(--text-secondary)'}
                                                borderWidth="1px"
                                                borderColor={active ? color : 'var(--border-color)'}
                                                _hover={{ borderColor: color, color: active ? 'white' : color }}
                                            >
                                                <button
                                                    type="button"
                                                    onClick={(e) => void handleSelectTag(e, value)}
                                                >
                                                    {label}
                                                </button>
                                            </Box>
                                        );
                                    })}
                                </Flex>
                                <Flex
                                    as="form"
                                    gap={1}
                                    align="center"
                                    onSubmit={async (e: React.FormEvent) => {
                                        e.preventDefault();
                                        const created = createCustomSubjectTag(newTagName);
                                        if (!created) return;
                                        setNewTagName('');
                                        setTagPickerOpen(false);
                                        if (onUpdateTag) {
                                            await onUpdateTag(video.id, created.value);
                                        } else {
                                            await updateVideoTag(video.id, created.value);
                                            onUpdate();
                                        }
                                    }}
                                >
                                    <Input
                                        size="2xs"
                                        flex={1}
                                        bg="var(--bg-primary)"
                                        borderColor="var(--border-color)"
                                        color="var(--text-primary)"
                                        placeholder="New tag..."
                                        value={newTagName}
                                        onChange={(e) => setNewTagName(e.target.value)}
                                        maxLength={28}
                                    />
                                    <Button
                                        type="submit"
                                        size="2xs"
                                        bg="var(--accent)"
                                        color="var(--bg-primary)"
                                        _hover={{ bg: 'var(--accent-hover)' }}
                                        disabled={!newTagName.trim()}
                                        px={2}
                                    >
                                        Add
                                    </Button>
                                </Flex>
                            </Flex>
                        )}
                    </Box>

                    {/* Action buttons */}
                    <Flex mt={2.5} gap={{ base: 2, sm: 1 }} justify="flex-end">
                        <IconButton
                            aria-label="Set subject tag"
                            size="sm"
                            minW={{ base: '36px', sm: '32px' }}
                            minH={{ base: '36px', sm: '32px' }}
                            variant="ghost"
                            color={
                                activeTagMeta
                                    ? activeTagMeta.color
                                    : 'var(--text-secondary)'
                            }
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            onClick={(e) => {
                                e.stopPropagation();
                                setTagPickerOpen((prev) => !prev);
                            }}
                            title="Subject tag"
                        >
                            <Tag size={14} />
                        </IconButton>
                        <IconButton
                            aria-label={video.favorite ? 'Unpin from favorites' : 'Pin to favorites'}
                            size="sm"
                            minW={{ base: '36px', sm: '32px' }}
                            minH={{ base: '36px', sm: '32px' }}
                            variant="ghost"
                            color={video.favorite ? '#facc15' : 'var(--text-muted)'}
                            _hover={{ bg: 'rgba(250,204,21,0.15)', color: '#facc15' }}
                            onClick={handleToggleFavorite}
                        >
                            <Star size={15} fill={video.favorite ? '#facc15' : 'none'} />
                        </IconButton>
                        <IconButton
                            aria-label={video.watched ? 'Mark as unwatched' : 'Mark as watched'}
                            size="sm"
                            minW={{ base: '36px', sm: '32px' }}
                            minH={{ base: '36px', sm: '32px' }}
                            variant="ghost"
                            color={video.watched ? '#22c55e' : 'var(--text-muted)'}
                            _hover={{ bg: 'rgba(34,197,94,0.15)', color: '#22c55e' }}
                            onClick={handleToggleWatched}
                        >
                            <CheckCircle
                                size={15}
                                fill={video.watched ? '#22c55e' : 'none'}
                                stroke={video.watched ? 'var(--bg-secondary)' : 'currentColor'}
                            />
                        </IconButton>
                        <IconButton
                            aria-label="Delete video"
                            size="sm"
                            minW={{ base: '36px', sm: '32px' }}
                            minH={{ base: '36px', sm: '32px' }}
                            variant="ghost"
                            color="var(--text-muted)"
                            _hover={{ bg: 'rgba(239,68,68,0.15)', color: '#ef4444' }}
                            onClick={handleDeleteClick}
                        >
                            <Trash2 size={15} />
                        </IconButton>
                    </Flex>
                </Flex>
            </Box>
        </>
    );
});
