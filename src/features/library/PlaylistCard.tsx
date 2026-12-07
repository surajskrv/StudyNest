import { memo, useState } from 'react';
import { Box, Text, Image, IconButton, Flex } from '@chakra-ui/react';
import { Trash2, Star, CheckCircle, ListVideo, ChevronRight, Play } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { Playlist, Video } from '../../db/db';
import {
    deletePlaylistKeepVideos,
    deletePlaylistWithVideos,
    togglePlaylistFavorite,
    togglePlaylistWatched,
} from '../../db/db';
import { formatDurationHuman } from '../../utils/duration';
import { toGridThumbnailUrl } from '../../utils/thumbnail';
import { isVideoNewFromSync } from '../../services/playlistAutoSyncLogic';
import { PlaylistDeleteDialog } from './PlaylistDeleteDialog';
import { showErrorToast, showSuccessToast } from '../../utils/toast';

interface PlaylistCardProps {
    playlist: Playlist;
    videos: Video[];
    onUpdate: () => void;
    onToggleFavorite?: (playlistId: string) => void | Promise<void>;
    onToggleWatched?: (playlistId: string) => void | Promise<void>;
    onDelete?: (
        playlistId: string,
        title: string,
        mode?: 'all' | 'keep_videos',
    ) => void | Promise<void>;
}

export const PlaylistCard = memo(function PlaylistCard({
    playlist,
    videos,
    onUpdate,
    onToggleFavorite,
    onToggleWatched,
    onDelete,
}: PlaylistCardProps) {
    const navigate = useNavigate();
    const [isDeleteOpen, setIsDeleteOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [failedThumbnailUrl, setFailedThumbnailUrl] = useState<string | null>(null);
    const showFallbackThumbnail =
        !playlist.thumbnailUrl || failedThumbnailUrl === playlist.thumbnailUrl;

    const handleDeleteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsDeleteOpen(true);
    };

    const handleConfirmDelete = async () => {
        if (onDelete) {
            setIsDeleteOpen(false);
            await onDelete(playlist.id, playlist.title, 'all');
            return;
        }
        setIsDeleting(true);
        try {
            await deletePlaylistWithVideos(playlist.id);
            setIsDeleteOpen(false);
            showSuccessToast('Removed from library', playlist.title);
            onUpdate();
        } catch (err) {
            showErrorToast(
                'Failed to delete playlist',
                err instanceof Error ? err.message : 'Please try again.',
            );
        } finally {
            setIsDeleting(false);
        }
    };

    const handleKeepVideos = async () => {
        if (onDelete) {
            setIsDeleteOpen(false);
            await onDelete(playlist.id, playlist.title, 'keep_videos');
            return;
        }
        setIsDeleting(true);
        try {
            await deletePlaylistKeepVideos(playlist.id);
            setIsDeleteOpen(false);
            showSuccessToast('Removed playlist', `Kept videos from "${playlist.title}" as standalone`);
            onUpdate();
        } catch (err) {
            showErrorToast(
                'Failed to remove playlist',
                err instanceof Error ? err.message : 'Please try again.',
            );
        } finally {
            setIsDeleting(false);
        }
    };

    const handleToggleFavorite = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onToggleFavorite) {
            await onToggleFavorite(playlist.id);
            return;
        }
        await togglePlaylistFavorite(playlist.id);
        onUpdate();
    };

    const handleToggleWatched = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onToggleWatched) {
            await onToggleWatched(playlist.id);
            return;
        }
        await togglePlaylistWatched(playlist.id);
        onUpdate();
    };

    const openPlaylist = () => {
        navigate(`/playlist/${playlist.id}`);
    };

    const watchedCount = videos.filter((v) => v.watched).length;
    const progressPercent = videos.length > 0 ? Math.round((watchedCount / videos.length) * 100) : 0;
    const totalDurationSeconds = videos.reduce((sum, v) => sum + (v.durationSeconds || 0), 0);
    const remainingDurationSeconds = videos.reduce(
        (sum, v) => (v.watched ? sum : sum + (v.durationSeconds || 0)),
        0,
    );
    const sortedByOrder = [...videos].sort((a, b) => a.sortOrder - b.sortOrder);
    const resumeVideo =
        sortedByOrder.find((v) => !v.watched && (v.lastPositionSeconds ?? 0) > 0) ??
        sortedByOrder.find((v) => !v.watched);
    const hasProgress = watchedCount > 0 || sortedByOrder.some((v) => (v.lastPositionSeconds ?? 0) > 0);
    const newSyncCount = videos.filter((v) => isVideoNewFromSync(v)).length;

    return (
        <>
            <Box
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="lg"
                overflow="hidden"
                opacity={playlist.watched ? 0.75 : 1}
                transition="transform 0.2s, border-color 0.2s, opacity 0.2s, box-shadow 0.2s"
                cursor="pointer"
                display="flex"
                flexDirection="column"
                h="100%"
                _hover={{
                    transform: 'translateY(-2px)',
                    borderColor: 'var(--border-hover)',
                    boxShadow: 'lg',
                    opacity: 1,
                    '& .card-overlay': { opacity: 1 },
                    '& .card-open-btn': { transform: 'scale(1)' },
                }}
                onClick={openPlaylist}
                role="article"
                aria-label={playlist.title}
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
                            bg="var(--bg-tertiary)"
                            align="center"
                            justify="center"
                        >
                            <ListVideo size={48} color="var(--text-muted)" />
                        </Flex>
                    ) : (
                        <Image
                            src={toGridThumbnailUrl(playlist.thumbnailUrl)}
                            alt={playlist.title}
                            width={320}
                            height={180}
                            loading="lazy"
                            decoding="async"
                            onError={() => setFailedThumbnailUrl(playlist.thumbnailUrl)}
                            position="absolute"
                            top={0}
                            left={0}
                            w="100%"
                            h="100%"
                            objectFit="cover"
                        />
                    )}

                    {/* Video count badge */}
                    <Box
                        position="absolute"
                        bottom={2.5}
                        right={2}
                        bg="rgba(0, 0, 0, 0.82)"
                        color="white"
                        fontSize="xs"
                        fontWeight="600"
                        px={2}
                        py={0.5}
                        borderRadius="sm"
                        display="flex"
                        alignItems="center"
                        gap={1}
                        zIndex={1}
                    >
                        <ListVideo size={12} />
                        {videos.length} {videos.length === 1 ? 'video' : 'videos'}
                    </Box>

                    {/* Hover overlay */}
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
                            className="card-open-btn"
                            bg="white"
                            borderRadius="full"
                            p={3.5}
                            align="center"
                            justify="center"
                            boxShadow="0 4px 18px rgba(0, 0, 0, 0.45)"
                            transform="scale(0.9)"
                            transition="transform 0.2s"
                        >
                            <ChevronRight size={28} color="#000" strokeWidth={2.5} />
                        </Flex>
                    </Flex>

                    {/* Favorite indicator */}
                    {playlist.favorite && (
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
                    {playlist.watched ? (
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
                    ) : newSyncCount > 0 ? (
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
                            {newSyncCount > 1 ? `${newSyncCount} new` : 'New'}
                        </Box>
                    ) : null}

                    {/* Playlist completion progress bar */}
                    {videos.length > 0 && (watchedCount > 0 || playlist.watched) && (
                        <Box
                            position="absolute"
                            bottom={0}
                            left={0}
                            right={0}
                            h="3px"
                            bg="blackAlpha.700"
                            zIndex={3}
                        >
                            <Box
                                h="100%"
                                bg={playlist.watched || progressPercent === 100 ? 'var(--green)' : 'var(--accent)'}
                                w={`${playlist.watched ? 100 : progressPercent}%`}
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
                            {playlist.title}
                        </Text>
                        <Text fontSize="xs" color="var(--text-secondary)" mt={1} lineClamp={1}>
                            {playlist.channelName}
                        </Text>
                        <Text
                            fontSize="xs"
                            color="var(--text-muted)"
                            mt={0.5}
                            lineClamp={1}
                            fontVariantNumeric="tabular-nums"
                        >
                            {videos.length > 0
                                ? `${watchedCount} of ${videos.length} watched · ${progressPercent}%`
                                : 'No videos'}
                            {remainingDurationSeconds > 0 && watchedCount > 0 && watchedCount < videos.length
                                ? ` · ${formatDurationHuman(remainingDurationSeconds)} left`
                                : totalDurationSeconds > 0
                                  ? ` · ${formatDurationHuman(totalDurationSeconds)}`
                                  : ''}
                        </Text>
                        {videos.length > 0 && (
                            <Box
                                mt={2}
                                h="5px"
                                w="100%"
                                bg="var(--bg-active)"
                                borderRadius="full"
                                overflow="hidden"
                            >
                                <Box
                                    h="100%"
                                    bg={
                                        playlist.watched || progressPercent === 100
                                            ? 'var(--green)'
                                            : 'var(--accent)'
                                    }
                                    w={`${playlist.watched ? 100 : progressPercent}%`}
                                    borderRadius="full"
                                    transition="width 0.25s ease"
                                />
                            </Box>
                        )}
                    </Box>

                    {/* Action buttons */}
                    <Flex mt={2.5} gap={{ base: 2, sm: 1 }} justify="space-between" align="center">
                        {resumeVideo && !playlist.watched ? (
                            <Flex
                                as="button"
                                align="center"
                                gap={1}
                                px={2.5}
                                py={1}
                                borderRadius="full"
                                bg="var(--bg-tertiary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                fontSize="2xs"
                                fontWeight="600"
                                cursor="pointer"
                                _hover={{
                                    bg: 'var(--accent)',
                                    color: 'var(--bg-primary)',
                                    borderColor: 'var(--accent)',
                                }}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/watch/${resumeVideo.id}`);
                                }}
                                title={hasProgress ? `Resume: ${resumeVideo.title}` : `Start: ${resumeVideo.title}`}
                            >
                                <Play size={10} fill="currentColor" />
                                {hasProgress ? 'Resume' : 'Start'}
                            </Flex>
                        ) : (
                            <Box />
                        )}

                        <Flex gap={{ base: 2, sm: 1 }} align="center">
                        <IconButton
                            aria-label={playlist.favorite ? 'Unpin from favorites' : 'Pin to favorites'}
                            size="sm"
                            minW={{ base: '36px', sm: '32px' }}
                            minH={{ base: '36px', sm: '32px' }}
                            variant="ghost"
                            color={playlist.favorite ? '#facc15' : 'var(--text-muted)'}
                            _hover={{ bg: 'rgba(250,204,21,0.15)', color: '#facc15' }}
                            onClick={handleToggleFavorite}
                        >
                            <Star size={15} fill={playlist.favorite ? '#facc15' : 'none'} />
                        </IconButton>
                        <IconButton
                            aria-label={playlist.watched ? 'Mark as unwatched' : 'Mark as watched'}
                            size="sm"
                            minW={{ base: '36px', sm: '32px' }}
                            minH={{ base: '36px', sm: '32px' }}
                            variant="ghost"
                            color={playlist.watched ? '#22c55e' : 'var(--text-muted)'}
                            _hover={{ bg: 'rgba(34,197,94,0.15)', color: '#22c55e' }}
                            onClick={handleToggleWatched}
                        >
                            <CheckCircle
                                size={15}
                                fill={playlist.watched ? '#22c55e' : 'none'}
                                stroke={playlist.watched ? 'var(--bg-secondary)' : 'currentColor'}
                            />
                        </IconButton>
                        <IconButton
                            aria-label="Delete playlist"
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
                </Flex>
            </Box>

            <PlaylistDeleteDialog
                open={isDeleteOpen}
                playlistId={playlist.id}
                playlistTitle={playlist.title}
                isLoading={isDeleting}
                onDeleteAll={handleConfirmDelete}
                onKeepVideos={handleKeepVideos}
                onCancel={() => setIsDeleteOpen(false)}
            />
        </>
    );
});
