import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Heading, Text, Flex, Badge, IconButton, Button } from '@chakra-ui/react';
import {
    ArrowLeft,
    Clock,
    FlaskConical,
    Atom,
    Pi,
    Tag,
    ChevronLeft,
    ChevronRight,
    ShieldCheck,
    RotateCcw,
    RotateCw,
    CheckCircle2,
    Play,
    Pause,
    Maximize2,
    Minimize2,
    ListVideo,
} from 'lucide-react';
import {
    getVideoById,
    getSessionsByVideoId,
    updateVideoLastPosition,
    updateVideoTag,
    setVideoWatched,
    toggleVideoWatched,
    getVideosByPlaylist,
    getVideos,
    type Video,
    type VideoTag,
} from '../db/db';
import { PlayerEmbed, type YouTubePlayer } from '../features/player/PlayerEmbed';
import { VideoNotesPanel } from '../features/player/VideoNotesPanel';
import { useSessionTracker } from '../hooks/useSessionTracker';
import { queueVideoWatchEntry } from '../services/videoLogSync';
import { isSubjectTag } from '../services/videoLogTypes';
import { today } from '../utils/date';
import { formatDuration } from '../utils/duration';

const TAG_OPTIONS: { value: NonNullable<VideoTag>; label: string; icon: typeof Atom }[] = [
    { value: 'physics', label: 'Physics', icon: Atom },
    { value: 'chemistry', label: 'Chemistry', icon: FlaskConical },
    { value: 'maths', label: 'Mathematics', icon: Pi },
    { value: 'custom', label: 'Custom', icon: Tag },
];

const TAG_COLORS: Record<string, string> = {
    physics: '#6366f1',
    chemistry: '#10b981',
    maths: '#f59e0b',
    custom: '#f65ca4',
};

const PLAYER_STATE_ENDED = 0;
const PLAYER_STATE_PLAYING = 1;
const RESUME_SAVE_INTERVAL_MS = 5000;
const VIDEO_END_RESET_THRESHOLD_SECONDS = 2;
const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2];
const QUICK_SPEEDS = [0.75, 1, 1.25, 1.5, 2];
const STRICT_FOCUS_STORAGE_KEY = 'studynest_strict_focus';
const THEATER_MODE_STORAGE_KEY = 'studynest_theater_mode';

export function PlayerPage() {
    const { videoId } = useParams<{ videoId: string }>();
    const navigate = useNavigate();
    const [video, setVideo] = useState<Video | null>(null);
    const [loading, setLoading] = useState(true);
    const [displaySeconds, setDisplaySeconds] = useState(0);
    const [todayBaselineSeconds, setTodayBaselineSeconds] = useState(0);
    const [activeTag, setActiveTag] = useState<VideoTag>(null);
    const [siblingVideos, setSiblingVideos] = useState<Video[]>([]);
    const [isEnded, setIsEnded] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [strictFocus, setStrictFocus] = useState<boolean>(() => {
        return localStorage.getItem(STRICT_FOCUS_STORAGE_KEY) === '1';
    });
    const [theaterMode, setTheaterMode] = useState<boolean>(() => {
        return localStorage.getItem(THEATER_MODE_STORAGE_KEY) === '1';
    });
    const playerRef = useRef<YouTubePlayer | null>(null);
    const lastSavedPositionRef = useRef(0);
    const autoWatchedRef = useRef(false);

    const { onPlaybackRateChange, getFocusedSeconds, isActive } = useSessionTracker(
        videoId ?? null,
        playerRef,
    );

    const getSafeResumePosition = useCallback((position: number | undefined, duration?: number) => {
        const resume = Math.max(0, Math.floor(position ?? 0));
        if (!duration || duration <= 0) return resume;
        if (resume >= duration - VIDEO_END_RESET_THRESHOLD_SECONDS) return 0;
        return resume;
    }, []);

    useEffect(() => {
        const interval = setInterval(() => {
            setDisplaySeconds(Math.round(getFocusedSeconds()));
        }, 1000);
        return () => clearInterval(interval);
    }, [getFocusedSeconds]);

    useEffect(() => {
        lastSavedPositionRef.current = 0;
        autoWatchedRef.current = false;
    }, [videoId]);

    useEffect(() => {
        if (!videoId) return;
        void Promise.all([getVideoById(videoId), getSessionsByVideoId(videoId)]).then(
            ([v, sessions]) => {
                const todayKey = today();
                const baseline = sessions
                    .filter((session) => session.startTime.slice(0, 10) === todayKey)
                    .reduce((sum, session) => sum + session.focusedDurationSeconds, 0);

                setVideo(v ?? null);
                autoWatchedRef.current = Boolean(v?.watched);
                setIsEnded(false);
                setActiveTag(v?.tag ?? null);
                setTodayBaselineSeconds(Math.max(0, Math.floor(baseline)));
                setLoading(false);

                // Load sibling videos for navigation
                if (v?.playlistId) {
                    // Video is from a playlist - get playlist videos
                    void getVideosByPlaylist(v.playlistId).then((playlistVideos) => {
                        const sorted = [...playlistVideos].sort((a, b) => a.sortOrder - b.sortOrder);
                        setSiblingVideos(sorted);
                    });
                } else {
                    // Standalone video - get all standalone videos from library
                    void getVideos().then((allVideos) => {
                        const standalone = allVideos
                            .filter((vid) => vid.sourceType === 'manual' || !vid.playlistId)
                            .sort((a, b) => {
                                // Same sorting as library: favorites first, then by sortOrder desc
                                if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
                                if (a.watched !== b.watched) return a.watched ? 1 : -1;
                                return b.sortOrder - a.sortOrder;
                            });
                        setSiblingVideos(standalone);
                    });
                }
            },
        );
    }, [videoId]);

    const markWatchedIfNeeded = useCallback(async () => {
        if (!videoId || autoWatchedRef.current) return;
        autoWatchedRef.current = true;
        await setVideoWatched(videoId, true);
        setVideo((prev) => (prev ? { ...prev, watched: true } : prev));
    }, [videoId]);

    const saveCurrentPosition = useCallback(async () => {
        const player = playerRef.current;
        if (!videoId || !player) return;

        const currentTime = Math.floor(player.getCurrentTime?.() ?? 0);
        const duration = Math.floor(player.getDuration?.() ?? 0);

        if (duration > 0 && currentTime / duration >= 0.9) {
            void markWatchedIfNeeded();
        }

        const resumeTime = getSafeResumePosition(currentTime, duration);

        if (resumeTime === lastSavedPositionRef.current) return;
        lastSavedPositionRef.current = resumeTime;
        await updateVideoLastPosition(videoId, resumeTime);
    }, [videoId, getSafeResumePosition, markWatchedIfNeeded]);

    const handleTagClick = useCallback(async (tag: NonNullable<VideoTag>) => {
        if (!videoId) return;
        const newTag = activeTag === tag ? null : tag;
        setActiveTag(newTag);
        await updateVideoTag(videoId, newTag);
    }, [videoId, activeTag]);

    const handlePlayerReady = useCallback((player: YouTubePlayer) => {
        playerRef.current = player;

        const duration = Math.floor(player.getDuration?.() ?? 0);
        const resumeTime = getSafeResumePosition(video?.lastPositionSeconds, duration);
        if (resumeTime > 0) {
            player.seekTo(resumeTime, true);
        }
        lastSavedPositionRef.current = resumeTime;
    }, [video?.lastPositionSeconds, getSafeResumePosition]);

    const handleStateChange = useCallback((state: number) => {
        if (!videoId) return;
        setIsPlaying(state === PLAYER_STATE_PLAYING);
        if (state === PLAYER_STATE_PLAYING) {
            setIsEnded(false);
        }
        if (state === PLAYER_STATE_ENDED) {
            setIsEnded(true);
            void updateVideoLastPosition(videoId, 0);
            void markWatchedIfNeeded();
            lastSavedPositionRef.current = 0;
            return;
        }
        void saveCurrentPosition();
    }, [saveCurrentPosition, markWatchedIfNeeded, videoId]);

    const handleTogglePlayPause = useCallback(() => {
        const player = playerRef.current;
        if (!player) return;
        if (player.getPlayerState?.() === PLAYER_STATE_PLAYING) {
            player.pauseVideo?.();
        } else {
            setIsEnded(false);
            player.playVideo?.();
        }
    }, []);

    const handleSeekRelative = useCallback((deltaSeconds: number) => {
        const player = playerRef.current;
        if (!player) return;
        const current = player.getCurrentTime?.() ?? 0;
        const duration = player.getDuration?.() ?? current + Math.max(0, deltaSeconds);
        const target = Math.min(duration, Math.max(0, current + deltaSeconds));
        setIsEnded(false);
        player.seekTo(target, true);
    }, []);

    const handleSetSpeed = useCallback((rate: number) => {
        const player = playerRef.current;
        if (!player) return;
        player.setPlaybackRate?.(rate);
        setPlaybackRate(rate);
        onPlaybackRateChange(rate);
    }, [onPlaybackRateChange]);

    const handleToggleWatched = useCallback(async () => {
        if (!videoId) return;
        const nextVal = await toggleVideoWatched(videoId);
        autoWatchedRef.current = nextVal;
        setVideo((prev) => (prev ? { ...prev, watched: nextVal } : prev));
        setSiblingVideos((prev) =>
            prev.map((item) => (item.id === videoId ? { ...item, watched: nextVal } : item)),
        );
    }, [videoId]);

    const toggleTheaterMode = useCallback(() => {
        setTheaterMode((prev) => {
            const next = !prev;
            localStorage.setItem(THEATER_MODE_STORAGE_KEY, next ? '1' : '0');
            return next;
        });
    }, []);

    const handlePlaybackRateChange = useCallback(
        (rate: number) => {
            setPlaybackRate(rate);
            onPlaybackRateChange(rate);
        },
        [onPlaybackRateChange],
    );

    const toggleStrictFocus = useCallback(() => {
        setStrictFocus((prev) => {
            const next = !prev;
            localStorage.setItem(STRICT_FOCUS_STORAGE_KEY, next ? '1' : '0');
            return next;
        });
    }, []);

    useEffect(() => {
        if (!strictFocus) return;
        const handleVisibility = () => {
            if (document.visibilityState === 'hidden') {
                const player = playerRef.current;
                if (player && player.getPlayerState?.() === PLAYER_STATE_PLAYING) {
                    player.pauseVideo();
                }
            }
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => document.removeEventListener('visibilitychange', handleVisibility);
    }, [strictFocus]);

    const handleSeekTo = useCallback((seconds: number) => {
        const player = playerRef.current;
        if (!player) return;
        setIsEnded(false);
        player.seekTo(Math.max(0, seconds), true);
        player.playVideo?.();
    }, []);

    const handleReplay = useCallback(() => {
        handleSeekTo(0);
    }, [handleSeekTo]);

    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            ) {
                return;
            }

            const player = playerRef.current;
            if (!player) return;

            if (e.key === ' ' || e.key.toLowerCase() === 'k') {
                e.preventDefault();
                if (player.getPlayerState?.() === PLAYER_STATE_PLAYING) {
                    player.pauseVideo?.();
                } else {
                    setIsEnded(false);
                    player.playVideo?.();
                }
            } else if (e.key.toLowerCase() === 'j' || e.key === 'ArrowLeft') {
                e.preventDefault();
                const current = player.getCurrentTime?.() ?? 0;
                player.seekTo(Math.max(0, current - 10), true);
            } else if (e.key.toLowerCase() === 'l' || e.key === 'ArrowRight') {
                e.preventDefault();
                const current = player.getCurrentTime?.() ?? 0;
                const duration = player.getDuration?.() ?? current + 10;
                player.seekTo(Math.min(duration, current + 10), true);
            } else if (e.key === '[' || e.key === ']') {
                e.preventDefault();
                const currentRate = player.getPlaybackRate?.() ?? 1;
                const idx = PLAYBACK_RATES.indexOf(currentRate);
                const nextIdx =
                    e.key === ']'
                        ? Math.min(PLAYBACK_RATES.length - 1, idx === -1 ? 3 : idx + 1)
                        : Math.max(0, idx === -1 ? 1 : idx - 1);
                const nextRate = PLAYBACK_RATES[nextIdx] ?? 1;
                player.setPlaybackRate?.(nextRate);
                setPlaybackRate(nextRate);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    useEffect(() => {
        if (!videoId) return;

        const intervalId = window.setInterval(() => {
            void saveCurrentPosition();
        }, RESUME_SAVE_INTERVAL_MS);

        const handleBeforeUnload = () => {
            void saveCurrentPosition();
        };

        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            clearInterval(intervalId);
            window.removeEventListener('beforeunload', handleBeforeUnload);
            void saveCurrentPosition();
        };
    }, [videoId, saveCurrentPosition]);

    useEffect(() => {
        if (!videoId || !video || !isSubjectTag(activeTag)) return;

        const pushLog = () => {
            const focusedSeconds = Math.round(getFocusedSeconds());
            const watchedSeconds = Math.max(0, todayBaselineSeconds + focusedSeconds);
            queueVideoWatchEntry({
                video_id: videoId,
                video_name: video.title,
                subject: activeTag,
                watched_seconds: watchedSeconds,
                watched_date: today(),
            });
        };

        const intervalId = window.setInterval(pushLog, 5000);
        pushLog();

        return () => {
            clearInterval(intervalId);
            pushLog();
        };
    }, [videoId, video, activeTag, todayBaselineSeconds, getFocusedSeconds]);

    // Navigation helpers
    const currentIndex = useMemo(() => {
        if (!videoId || siblingVideos.length === 0) return -1;
        return siblingVideos.findIndex((v) => v.id === videoId);
    }, [videoId, siblingVideos]);

    const prevVideo = useMemo(() => {
        if (currentIndex <= 0) return null;
        return siblingVideos[currentIndex - 1];
    }, [currentIndex, siblingVideos]);

    const nextVideo = useMemo(() => {
        if (currentIndex < 0 || currentIndex >= siblingVideos.length - 1) return null;
        return siblingVideos[currentIndex + 1];
    }, [currentIndex, siblingVideos]);

    const goToPrev = useCallback(() => {
        if (prevVideo) {
            void saveCurrentPosition();
            navigate(`/watch/${prevVideo.id}`);
        }
    }, [prevVideo, navigate, saveCurrentPosition]);

    const goToNext = useCallback(() => {
        if (nextVideo) {
            void saveCurrentPosition();
            navigate(`/watch/${nextVideo.id}`);
        }
    }, [nextVideo, navigate, saveCurrentPosition]);

    if (!videoId) {
        return (
            <Box maxW="960px" mx="auto" py={{ base: 5, md: 8 }} px={{ base: 3, md: 4 }}>
                <Text color="var(--text-muted)">No video selected.</Text>
            </Box>
        );
    }

    const showPlaylistSidebar = Boolean(video?.playlistId && siblingVideos.length > 1);

    return (
        <Box maxW={theaterMode || showPlaylistSidebar ? '1280px' : '980px'} mx="auto" py={{ base: 3, md: 5 }} px={{ base: 3, md: 6 }}>
            {/* Top navigation bar */}
            <Flex align="center" justify="space-between" mb={3} gap={2} wrap="wrap">
                <RouterLink to={video?.playlistId ? `/playlist/${video.playlistId}` : '/'}>
                    <Flex
                        align="center"
                        gap={1.5}
                        color="var(--text-secondary)"
                        _hover={{ color: 'var(--text-primary)' }}
                    >
                        <ArrowLeft size={16} />
                        <Text fontSize="sm" fontWeight="500">{video?.playlistId ? 'Back to Playlist' : 'Back to Library'}</Text>
                    </Flex>
                </RouterLink>

                <Flex align="center" gap={2} wrap="wrap">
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
                        onClick={toggleStrictFocus}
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
                        onClick={toggleTheaterMode}
                        display={{ base: 'none', md: 'inline-flex' }}
                        px={2.5}
                        gap={1.5}
                    >
                        {theaterMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                        <Text fontSize="xs">{theaterMode ? 'Default View' : 'Theater'}</Text>
                    </Button>

                    {/* Prev/Next controls */}
                    {siblingVideos.length > 1 && (
                        <Flex align="center" gap={1} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="md" px={1}>
                            <IconButton
                                aria-label="Previous video"
                                size="xs"
                                variant="ghost"
                                color={prevVideo ? 'var(--text-secondary)' : 'var(--text-muted)'}
                                _hover={prevVideo ? { bg: 'var(--bg-hover)', color: 'var(--text-primary)' } : {}}
                                disabled={!prevVideo}
                                onClick={goToPrev}
                            >
                                <ChevronLeft size={16} />
                            </IconButton>
                            <Text fontSize="xs" color="var(--text-secondary)" minW="46px" textAlign="center" fontFamily="mono">
                                {currentIndex + 1}/{siblingVideos.length}
                            </Text>
                            <IconButton
                                aria-label="Next video"
                                size="xs"
                                variant="ghost"
                                color={nextVideo ? 'var(--text-secondary)' : 'var(--text-muted)'}
                                _hover={nextVideo ? { bg: 'var(--bg-hover)', color: 'var(--text-primary)' } : {}}
                                disabled={!nextVideo}
                                onClick={goToNext}
                            >
                                <ChevronRight size={16} />
                            </IconButton>
                        </Flex>
                    )}
                </Flex>
            </Flex>

            <Flex
                direction={{ base: 'column', lg: showPlaylistSidebar && !theaterMode ? 'row' : 'column' }}
                gap={5}
                align="flex-start"
            >
                {/* Main player & notes column */}
                <Box flex={1} w="100%" minW={0}>
                    <Box position="relative">
                        <PlayerEmbed
                            videoId={videoId}
                            onPlayerReady={handlePlayerReady}
                            onStateChange={handleStateChange}
                            onPlaybackRateChange={handlePlaybackRateChange}
                        />

                        {/* End-screen distraction shield */}
                        {isEnded && (
                            <Flex
                                position="absolute"
                                inset={0}
                                bg="rgba(10, 10, 14, 0.92)"
                                backdropFilter="blur(6px)"
                                direction="column"
                                align="center"
                                justify="center"
                                gap={4}
                                p={6}
                                zIndex={5}
                                borderRadius="xl"
                            >
                                <Flex align="center" gap={2} color="var(--green)">
                                    <CheckCircle2 size={24} />
                                    <Text fontSize="lg" fontWeight="700" color="var(--text-primary)">
                                        Lecture Complete
                                    </Text>
                                </Flex>
                                <Text fontSize="sm" color="var(--text-secondary)" textAlign="center" maxW="420px">
                                    {video?.title ?? 'Video finished'} — marked as watched.
                                </Text>
                                <Flex gap={3} wrap="wrap" justify="center">
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        borderColor="var(--border-color)"
                                        color="var(--text-primary)"
                                        _hover={{ bg: 'var(--bg-hover)' }}
                                        onClick={handleReplay}
                                        px={4}
                                        gap={1.5}
                                    >
                                        <RotateCcw size={14} />
                                        Replay
                                    </Button>
                                    {nextVideo && (
                                        <Button
                                            size="sm"
                                            bg="var(--accent)"
                                            color="var(--bg-primary)"
                                            _hover={{ bg: 'var(--accent-hover)' }}
                                            onClick={goToNext}
                                            px={4}
                                            gap={1.5}
                                        >
                                            Next Lecture
                                            <ChevronRight size={14} />
                                        </Button>
                                    )}
                                </Flex>
                            </Flex>
                        )}
                    </Box>

                    {/* Study Control Bar */}
                    <Flex
                        mt={3}
                        p={2.5}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="lg"
                        align="center"
                        justify="space-between"
                        gap={2}
                        wrap="wrap"
                    >
                        <Flex align="center" gap={1.5}>
                            <Button
                                size="xs"
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                onClick={handleTogglePlayPause}
                                px={3}
                                gap={1}
                            >
                                {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                                {isPlaying ? 'Pause' : 'Play'}
                            </Button>
                            <Button
                                size="xs"
                                variant="outline"
                                borderColor="var(--border-color)"
                                color="var(--text-secondary)"
                                _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                                onClick={() => handleSeekRelative(-10)}
                                px={2.5}
                                gap={1}
                            >
                                <RotateCcw size={12} />
                                10s
                            </Button>
                            <Button
                                size="xs"
                                variant="outline"
                                borderColor="var(--border-color)"
                                color="var(--text-secondary)"
                                _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                                onClick={() => handleSeekRelative(10)}
                                px={2.5}
                                gap={1}
                            >
                                10s
                                <RotateCw size={12} />
                            </Button>
                        </Flex>

                        <Flex align="center" gap={1.5} wrap="wrap">
                            <Flex align="center" gap={1} bg="var(--bg-tertiary)" p={0.5} borderRadius="md" borderWidth="1px" borderColor="var(--border-color)">
                                {QUICK_SPEEDS.map((rate) => {
                                    const active = playbackRate === rate;
                                    return (
                                        <Button
                                            key={rate}
                                            size="xs"
                                            h="24px"
                                            minW="38px"
                                            px={1.5}
                                            fontSize="xs"
                                            fontFamily="mono"
                                            bg={active ? 'var(--accent)' : 'transparent'}
                                            color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                            _hover={{ bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)', color: active ? 'var(--bg-primary)' : 'var(--text-primary)' }}
                                            onClick={() => handleSetSpeed(rate)}
                                        >
                                            {rate}x
                                        </Button>
                                    );
                                })}
                            </Flex>

                            {video && (
                                <Button
                                    size="xs"
                                    variant="outline"
                                    borderColor={video.watched ? 'rgba(34, 197, 94, 0.4)' : 'var(--border-color)'}
                                    bg={video.watched ? 'rgba(34, 197, 94, 0.15)' : 'transparent'}
                                    color={video.watched ? 'var(--green)' : 'var(--text-secondary)'}
                                    _hover={{ bg: video.watched ? 'rgba(34, 197, 94, 0.25)' : 'var(--bg-hover)' }}
                                    onClick={() => void handleToggleWatched()}
                                    px={2.5}
                                    gap={1.5}
                                >
                                    <CheckCircle2 size={13} />
                                    {video.watched ? 'Watched' : 'Mark Watched'}
                                </Button>
                            )}
                        </Flex>
                    </Flex>

                    <Flex
                        justify="space-between"
                        align={{ base: 'flex-start', md: 'center' }}
                        mt={4}
                        direction={{ base: 'column', md: 'row' }}
                        gap={{ base: 3, md: 0 }}
                    >
                        <Box minW={0}>
                            {loading ? (
                                <Text color="var(--text-muted)">Loading...</Text>
                            ) : video ? (
                                <>
                                    <Heading size="md" color="var(--text-primary)">{video.title}</Heading>
                                    <Text fontSize="sm" color="var(--text-secondary)" mt={1}>
                                        {video.channelName}
                                    </Text>
                                </>
                            ) : (
                                <Text color="var(--text-muted)">Video not in library</Text>
                            )}
                        </Box>

                        <Flex align="center" gap={2} wrap="wrap" flexShrink={0}>
                            <Badge
                                bg={isActive() ? 'rgba(34,197,94,0.15)' : 'var(--bg-tertiary)'}
                                color={isActive() ? 'var(--green)' : 'var(--text-muted)'}
                                variant="subtle"
                                fontSize="xs"
                                px={2.5}
                                py={0.5}
                                borderRadius="md"
                            >
                                {isActive() ? 'Tracking' : 'Paused'}
                            </Badge>
                            <Flex align="center" gap={1.5} color="var(--text-secondary)" bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" px={2.5} py={0.5} borderRadius="md">
                                <Clock size={13} />
                                <Text fontSize="xs" fontFamily="mono">
                                    {formatDuration(displaySeconds)}
                                </Text>
                            </Flex>
                        </Flex>
                    </Flex>

                    {/* Tag Picker */}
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
                                        onClick={() => void handleTagClick(value)}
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

                    {/* Keyboard shortcuts hint */}
                    <Text fontSize="xs" color="var(--text-muted)" mt={3}>
                        Shortcuts: Space/K play-pause • J/L or ←/→ seek ±10s • [/] speed
                    </Text>

                    {/* Timestamped Notes */}
                    <VideoNotesPanel
                        videoId={videoId}
                        getCurrentTime={() => playerRef.current?.getCurrentTime?.() ?? 0}
                        onSeek={handleSeekTo}
                    />
                </Box>

                {/* Course Lectures / Playlist Sidebar */}
                {showPlaylistSidebar && (
                    <Box
                        w={{ base: '100%', lg: theaterMode ? '100%' : '340px' }}
                        flexShrink={0}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="xl"
                        overflow="hidden"
                    >
                        <Flex
                            align="center"
                            justify="space-between"
                            px={4}
                            py={3}
                            borderBottomWidth="1px"
                            borderColor="var(--border-color)"
                            bg="var(--bg-tertiary)"
                        >
                            <Flex align="center" gap={2}>
                                <ListVideo size={16} color="var(--text-primary)" />
                                <Text fontSize="sm" fontWeight="600" color="var(--text-primary)">
                                    Course Lectures
                                </Text>
                            </Flex>
                            <Text fontSize="xs" color="var(--text-muted)" fontFamily="mono">
                                {siblingVideos.filter((v) => v.watched).length}/{siblingVideos.length} done
                            </Text>
                        </Flex>

                        <Box maxH={{ base: '320px', lg: '560px' }} overflowY="auto" p={2}>
                            <Flex direction="column" gap={1.5}>
                                {siblingVideos.map((item, idx) => {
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
                                                if (!isCurrent) {
                                                    void saveCurrentPosition();
                                                    navigate(`/watch/${item.id}`);
                                                }
                                            }}
                                            transition="all 0.15s"
                                        >
                                            <Text fontSize="xs" color="var(--text-muted)" fontFamily="mono" w="20px" flexShrink={0}>
                                                {idx + 1}
                                            </Text>
                                            <Box flex={1} minW={0}>
                                                <Text
                                                    fontSize="xs"
                                                    fontWeight={isCurrent ? '600' : '500'}
                                                    color={isCurrent ? 'var(--text-primary)' : item.watched ? 'var(--text-muted)' : 'var(--text-secondary)'}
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
                        </Box>
                    </Box>
                )}
            </Flex>
        </Box>
    );
}

