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
    Maximize,
    Minimize,
    ListVideo,
    Volume2,
    Volume1,
    VolumeX,
    Wand2,
    Repeat,
    SunMoon,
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
const VOLUME_STEP = 5;
const STRICT_FOCUS_STORAGE_KEY = 'studynest_strict_focus';
const THEATER_MODE_STORAGE_KEY = 'studynest_theater_mode';
const EXTENSION_MODE_STORAGE_KEY = 'studynest_extension_mode';

type VideoFilterKey = 'normal' | 'dark_slides' | 'warm' | 'dim' | 'contrast';

const VIDEO_FILTERS: { key: VideoFilterKey; label: string; css: string }[] = [
    { key: 'normal', label: 'Normal', css: 'none' },
    { key: 'dark_slides', label: 'Dark Slides', css: 'invert(0.92) hue-rotate(180deg)' },
    { key: 'warm', label: 'Warm', css: 'sepia(0.28) brightness(0.95)' },
    { key: 'dim', label: 'Dim 75%', css: 'brightness(0.75)' },
    { key: 'contrast', label: 'Sharp', css: 'contrast(1.2) saturate(1.1)' },
];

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
    const [volume, setVolume] = useState(100);
    const [isMuted, setIsMuted] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [hudMessage, setHudMessage] = useState<string | null>(null);
    const [hudControlsVisible, setHudControlsVisible] = useState(true);
    const [videoFilter, setVideoFilter] = useState<VideoFilterKey>('normal');
    const [loopA, setLoopA] = useState<number | null>(null);
    const [loopB, setLoopB] = useState<number | null>(null);
    const [strictFocus, setStrictFocus] = useState<boolean>(() => {
        return localStorage.getItem(STRICT_FOCUS_STORAGE_KEY) === '1';
    });
    const [theaterMode, setTheaterMode] = useState<boolean>(() => {
        return localStorage.getItem(THEATER_MODE_STORAGE_KEY) === '1';
    });
    const [extensionMode, setExtensionMode] = useState<boolean>(() => {
        return localStorage.getItem(EXTENSION_MODE_STORAGE_KEY) === '1';
    });
    const playerRef = useRef<YouTubePlayer | null>(null);
    const playerWrapperRef = useRef<HTMLDivElement | null>(null);
    const hudTimerRef = useRef<number | null>(null);
    const fullscreenIdleTimerRef = useRef<number | null>(null);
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
                setLoopA(null);
                setLoopB(null);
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

    const showHudMessage = useCallback((message: string) => {
        setHudMessage(message);
        if (hudTimerRef.current !== null) {
            window.clearTimeout(hudTimerRef.current);
        }
        hudTimerRef.current = window.setTimeout(() => {
            setHudMessage(null);
            hudTimerRef.current = null;
        }, 1200);
    }, []);

    const bumpFullscreenHud = useCallback(() => {
        setHudControlsVisible(true);
        if (fullscreenIdleTimerRef.current !== null) {
            window.clearTimeout(fullscreenIdleTimerRef.current);
        }
        fullscreenIdleTimerRef.current = window.setTimeout(() => {
            setHudControlsVisible(false);
            fullscreenIdleTimerRef.current = null;
        }, 2600);
    }, []);

    const handlePlayerReady = useCallback((player: YouTubePlayer) => {
        playerRef.current = player;

        const initialVol = player.getVolume?.();
        if (typeof initialVol === 'number' && !Number.isNaN(initialVol)) {
            setVolume(Math.round(initialVol));
        }
        setIsMuted(Boolean(player.isMuted?.()));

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
        showHudMessage(deltaSeconds > 0 ? `+${deltaSeconds}s` : `${deltaSeconds}s`);
    }, [showHudMessage]);

    const handleSetSpeed = useCallback((rate: number) => {
        const player = playerRef.current;
        if (!player) return;
        player.setPlaybackRate?.(rate);
        setPlaybackRate(rate);
        onPlaybackRateChange(rate);
        showHudMessage(`${rate}x`);
    }, [onPlaybackRateChange, showHudMessage]);

    const handleVolumeChange = useCallback((nextVolume: number) => {
        const clamped = Math.max(0, Math.min(100, Math.round(nextVolume)));
        const player = playerRef.current;
        if (player) {
            if (clamped > 0 && player.isMuted?.()) {
                player.unMute?.();
            }
            player.setVolume?.(clamped);
            if (clamped === 0) {
                player.mute?.();
            }
        }
        setVolume(clamped);
        setIsMuted(clamped === 0);
        showHudMessage(clamped === 0 ? 'Muted' : `Volume: ${clamped}%`);
    }, [showHudMessage]);

    const handleStepVolume = useCallback((delta: number) => {
        const player = playerRef.current;
        const baseVolume = player?.getVolume?.() ?? volume;
        const currentMuted = player?.isMuted?.() ?? isMuted;
        const next = currentMuted && delta > 0
            ? Math.min(100, delta)
            : Math.max(0, Math.min(100, Math.round(baseVolume + delta)));
        handleVolumeChange(next);
    }, [volume, isMuted, handleVolumeChange]);

    const handleToggleMute = useCallback(() => {
        const player = playerRef.current;
        if (!player) return;
        const currentlyMuted = player.isMuted?.() ?? isMuted;
        if (currentlyMuted) {
            player.unMute?.();
            const restored = Math.max(10, Math.round(player.getVolume?.() ?? volume));
            if (volume === 0) {
                player.setVolume?.(restored);
                setVolume(restored);
            }
            setIsMuted(false);
            showHudMessage(`Volume: ${volume === 0 ? restored : volume}%`);
        } else {
            player.mute?.();
            setIsMuted(true);
            showHudMessage('Muted');
        }
    }, [isMuted, volume, showHudMessage]);

    const toggleFullscreen = useCallback(async () => {
        const wrapper = playerWrapperRef.current;
        if (!wrapper) return;
        try {
            if (document.fullscreenElement === wrapper) {
                await document.exitFullscreen();
            } else {
                await wrapper.requestFullscreen();
            }
        } catch {
            // Fullscreen may be blocked by browser policy
        }
    }, []);

    const toggleExtensionMode = useCallback(() => {
        setExtensionMode((prev) => {
            const next = !prev;
            localStorage.setItem(EXTENSION_MODE_STORAGE_KEY, next ? '1' : '0');
            return next;
        });
    }, []);

    const handleSetLoopA = useCallback(() => {
        const t = Math.floor(playerRef.current?.getCurrentTime?.() ?? 0);
        setLoopA(t);
        if (loopB !== null && loopB <= t) {
            setLoopB(null);
        }
        showHudMessage(`Loop A: ${formatDuration(t)}`);
    }, [loopB, showHudMessage]);

    const handleSetLoopB = useCallback(() => {
        const t = Math.floor(playerRef.current?.getCurrentTime?.() ?? 0);
        if (loopA !== null && t <= loopA) {
            showHudMessage('Loop B must be after A');
            return;
        }
        if (loopA === null) {
            setLoopA(0);
        }
        setLoopB(t);
        showHudMessage(`Loop B: ${formatDuration(t)}`);
    }, [loopA, showHudMessage]);

    const handleClearLoop = useCallback(() => {
        setLoopA(null);
        setLoopB(null);
        showHudMessage('Loop cleared');
    }, [showHudMessage]);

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
        if (loopA === null || loopB === null || loopB <= loopA) return;
        const interval = window.setInterval(() => {
            const player = playerRef.current;
            if (!player || player.getPlayerState?.() !== PLAYER_STATE_PLAYING) return;
            const current = player.getCurrentTime?.() ?? 0;
            if (current >= loopB) {
                player.seekTo(loopA, true);
            }
        }, 250);
        return () => window.clearInterval(interval);
    }, [loopA, loopB]);

    useEffect(() => {
        const handleFullscreenChange = () => {
            const active = document.fullscreenElement === playerWrapperRef.current;
            setIsFullscreen(active);
            if (active) {
                bumpFullscreenHud();
            } else {
                setHudControlsVisible(true);
            }
        };
        document.addEventListener('fullscreenchange', handleFullscreenChange);
        return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
    }, [bumpFullscreenHud]);

    useEffect(() => {
        return () => {
            if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
            if (fullscreenIdleTimerRef.current !== null) window.clearTimeout(fullscreenIdleTimerRef.current);
        };
    }, []);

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

            if (isFullscreen) {
                bumpFullscreenHud();
            }

            if (e.key === ' ' || e.key.toLowerCase() === 'k') {
                e.preventDefault();
                handleTogglePlayPause();
            } else if (e.key.toLowerCase() === 'j' || e.key === 'ArrowLeft') {
                e.preventDefault();
                handleSeekRelative(-10);
            } else if (e.key.toLowerCase() === 'l' || e.key === 'ArrowRight') {
                e.preventDefault();
                handleSeekRelative(10);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                handleStepVolume(VOLUME_STEP);
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                handleStepVolume(-VOLUME_STEP);
            } else if (e.key.toLowerCase() === 'm') {
                e.preventDefault();
                handleToggleMute();
            } else if (e.key.toLowerCase() === 'f') {
                e.preventDefault();
                void toggleFullscreen();
            } else if (e.key === '[' || e.key === ']') {
                e.preventDefault();
                const currentRate = player.getPlaybackRate?.() ?? 1;
                const idx = PLAYBACK_RATES.indexOf(currentRate);
                const nextIdx =
                    e.key === ']'
                        ? Math.min(PLAYBACK_RATES.length - 1, idx === -1 ? 3 : idx + 1)
                        : Math.max(0, idx === -1 ? 1 : idx - 1);
                const nextRate = PLAYBACK_RATES[nextIdx] ?? 1;
                handleSetSpeed(nextRate);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [
        isFullscreen,
        bumpFullscreenHud,
        handleTogglePlayPause,
        handleSeekRelative,
        handleStepVolume,
        handleToggleMute,
        toggleFullscreen,
        handleSetSpeed,
    ]);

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
    const activeFilterCss = VIDEO_FILTERS.find((f) => f.key === videoFilter)?.css ?? 'none';
    const VolumeIcon = isMuted || volume === 0 ? VolumeX : volume < 50 ? Volume1 : Volume2;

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
                        variant={extensionMode ? 'solid' : 'outline'}
                        bg={extensionMode ? '#dc2626' : 'var(--bg-secondary)'}
                        color={extensionMode ? 'white' : 'var(--text-secondary)'}
                        borderColor={extensionMode ? '#dc2626' : 'var(--border-color)'}
                        _hover={{
                            bg: extensionMode ? '#b91c1c' : 'var(--bg-hover)',
                            color: extensionMode ? 'white' : 'var(--text-primary)',
                        }}
                        onClick={toggleExtensionMode}
                        title="Use standard youtube.com embed so Enhancer for YouTube™ extension can attach"
                        px={2.5}
                        gap={1.5}
                    >
                        <Wand2 size={13} />
                        <Text fontSize="xs">Extension Mode</Text>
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

            {extensionMode && (
                <Flex
                    mb={3}
                    px={3}
                    py={2}
                    bg="rgba(220, 38, 38, 0.1)"
                    borderWidth="1px"
                    borderColor="rgba(220, 38, 38, 0.3)"
                    borderRadius="lg"
                    align="center"
                    gap={2}
                >
                    <Wand2 size={14} color="#f87171" />
                    <Text fontSize="xs" color="var(--text-secondary)">
                        Extension Mode active (<Text as="span" fontFamily="mono" color="var(--text-primary)">youtube.com</Text> embed). In{' '}
                        <Text as="span" fontWeight="600" color="var(--text-primary)">Enhancer for YouTube™</Text> settings, enable{' '}
                        <Text as="span" fontWeight="600" color="var(--text-primary)">Control embedded videos</Text> so extension controls appear on the player.
                    </Text>
                </Flex>
            )}

            <Flex
                direction={{ base: 'column', lg: showPlaylistSidebar && !theaterMode ? 'row' : 'column' }}
                gap={5}
                align="flex-start"
            >
                {/* Main player & notes column */}
                <Box flex={1} w="100%" minW={0}>
                    <Box
                        ref={playerWrapperRef}
                        position="relative"
                        w="100%"
                        h={isFullscreen ? '100vh' : 'auto'}
                        bg="black"
                        borderRadius={isFullscreen ? 'none' : 'xl'}
                        overflow="hidden"
                        onMouseMove={() => {
                            if (isFullscreen) bumpFullscreenHud();
                        }}
                    >
                        <PlayerEmbed
                            videoId={videoId}
                            hostMode={extensionMode ? 'youtube' : 'nocookie'}
                            cssFilter={activeFilterCss}
                            isFullscreen={isFullscreen}
                            onPlayerReady={handlePlayerReady}
                            onStateChange={handleStateChange}
                            onPlaybackRateChange={handlePlaybackRateChange}
                        />

                        {/* On-screen HUD toast (Volume, Seek, Speed, Loop) */}
                        {hudMessage && (
                            <Flex
                                position="absolute"
                                top={4}
                                left="50%"
                                transform="translateX(-50%)"
                                bg="rgba(14, 14, 18, 0.88)"
                                color="white"
                                borderWidth="1px"
                                borderColor="rgba(255, 255, 255, 0.15)"
                                backdropFilter="blur(8px)"
                                px={3.5}
                                py={1.5}
                                borderRadius="full"
                                align="center"
                                gap={2}
                                zIndex={8}
                                pointerEvents="none"
                            >
                                <Text fontSize="xs" fontWeight="600" fontFamily="mono">
                                    {hudMessage}
                                </Text>
                            </Flex>
                        )}

                        {/* Fullscreen auto-hiding Study HUD */}
                        {isFullscreen && (
                            <Flex
                                position="absolute"
                                bottom={4}
                                left="50%"
                                transform="translateX(-50%)"
                                w={{ base: 'calc(100% - 24px)', md: 'min(920px, calc(100% - 48px))' }}
                                bg="rgba(16, 16, 20, 0.9)"
                                borderWidth="1px"
                                borderColor="rgba(255, 255, 255, 0.14)"
                                backdropFilter="blur(12px)"
                                borderRadius="xl"
                                px={3}
                                py={2}
                                align="center"
                                justify="space-between"
                                gap={2}
                                wrap="wrap"
                                zIndex={9}
                                opacity={hudControlsVisible ? 1 : 0}
                                pointerEvents={hudControlsVisible ? 'auto' : 'none'}
                                transition="opacity 0.2s ease"
                            >
                                <Flex align="center" gap={1.5}>
                                    <Button
                                        size="xs"
                                        bg="var(--accent)"
                                        color="var(--bg-primary)"
                                        _hover={{ bg: 'var(--accent-hover)' }}
                                        onClick={handleTogglePlayPause}
                                        px={2.5}
                                        gap={1}
                                    >
                                        {isPlaying ? <Pause size={13} /> : <Play size={13} />}
                                        {isPlaying ? 'Pause' : 'Play'}
                                    </Button>
                                    <Button
                                        size="xs"
                                        variant="outline"
                                        borderColor="rgba(255,255,255,0.2)"
                                        color="white"
                                        _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                        onClick={() => handleSeekRelative(-10)}
                                        px={2}
                                    >
                                        -10s
                                    </Button>
                                    <Button
                                        size="xs"
                                        variant="outline"
                                        borderColor="rgba(255,255,255,0.2)"
                                        color="white"
                                        _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                        onClick={() => handleSeekRelative(10)}
                                        px={2}
                                    >
                                        +10s
                                    </Button>

                                    <Flex align="center" gap={1.5} ml={1}>
                                        <IconButton
                                            aria-label={isMuted ? 'Unmute' : 'Mute'}
                                            size="xs"
                                            variant="ghost"
                                            color="white"
                                            _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                            onClick={handleToggleMute}
                                        >
                                            <VolumeIcon size={15} />
                                        </IconButton>
                                        <input
                                            type="range"
                                            min={0}
                                            max={100}
                                            value={isMuted ? 0 : volume}
                                            onChange={(e) => handleVolumeChange(Number(e.target.value))}
                                            aria-label="Volume"
                                            style={{ width: '72px', accentColor: '#ffffff', cursor: 'pointer' }}
                                        />
                                        <Text fontSize="xs" color="white" fontFamily="mono" minW="32px">
                                            {isMuted ? 0 : volume}%
                                        </Text>
                                    </Flex>
                                </Flex>

                                <Flex align="center" gap={1.5} wrap="wrap">
                                    <Flex align="center" gap={0.5} bg="rgba(255,255,255,0.08)" p={0.5} borderRadius="md">
                                        {QUICK_SPEEDS.map((rate) => {
                                            const active = playbackRate === rate;
                                            return (
                                                <Button
                                                    key={rate}
                                                    size="xs"
                                                    h="22px"
                                                    minW="34px"
                                                    px={1}
                                                    fontSize="xs"
                                                    fontFamily="mono"
                                                    bg={active ? 'white' : 'transparent'}
                                                    color={active ? 'black' : 'white'}
                                                    _hover={{ bg: active ? '#e5e5e5' : 'rgba(255,255,255,0.12)' }}
                                                    onClick={() => handleSetSpeed(rate)}
                                                >
                                                    {rate}x
                                                </Button>
                                            );
                                        })}
                                    </Flex>

                                    {loopA !== null && loopB !== null && (
                                        <Button
                                            size="xs"
                                            bg="rgba(34, 197, 94, 0.2)"
                                            color="#4ade80"
                                            borderWidth="1px"
                                            borderColor="rgba(34, 197, 94, 0.4)"
                                            onClick={handleClearLoop}
                                            px={2}
                                            gap={1}
                                        >
                                            <Repeat size={12} />
                                            {formatDuration(loopA)}–{formatDuration(loopB)}
                                        </Button>
                                    )}

                                    <Button
                                        size="xs"
                                        variant="outline"
                                        borderColor="rgba(255,255,255,0.2)"
                                        color="white"
                                        _hover={{ bg: 'rgba(255,255,255,0.1)' }}
                                        onClick={() => void toggleFullscreen()}
                                        px={2.5}
                                        gap={1}
                                    >
                                        <Minimize size={13} />
                                        Exit
                                    </Button>
                                </Flex>
                            </Flex>
                        )}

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
                                zIndex={10}
                                borderRadius={isFullscreen ? 'none' : 'xl'}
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
                        <Flex align="center" gap={1.5} wrap="wrap">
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

                            {/* Volume control */}
                            <Flex
                                align="center"
                                gap={1.5}
                                bg="var(--bg-tertiary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                borderRadius="md"
                                px={2}
                                h="26px"
                            >
                                <IconButton
                                    aria-label={isMuted ? 'Unmute (M)' : 'Mute (M)'}
                                    size="xs"
                                    variant="ghost"
                                    h="20px"
                                    w="20px"
                                    minW="20px"
                                    p={0}
                                    color="var(--text-secondary)"
                                    _hover={{ color: 'var(--text-primary)' }}
                                    onClick={handleToggleMute}
                                >
                                    <VolumeIcon size={14} />
                                </IconButton>
                                <input
                                    type="range"
                                    min={0}
                                    max={100}
                                    value={isMuted ? 0 : volume}
                                    onChange={(e) => handleVolumeChange(Number(e.target.value))}
                                    aria-label="Volume"
                                    style={{ width: '68px', accentColor: 'var(--accent)', cursor: 'pointer' }}
                                />
                                <Text fontSize="xs" color="var(--text-muted)" fontFamily="mono" minW="30px">
                                    {isMuted ? 0 : volume}%
                                </Text>
                            </Flex>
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

                            <Button
                                size="xs"
                                variant="outline"
                                borderColor="var(--border-color)"
                                color="var(--text-secondary)"
                                _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                                onClick={() => void toggleFullscreen()}
                                title="Study Fullscreen (F)"
                                px={2.5}
                                gap={1.5}
                            >
                                <Maximize size={13} />
                                Fullscreen
                            </Button>
                        </Flex>
                    </Flex>

                    {/* Enhancer-Style Study Tools: A-B Loop & Video Filters */}
                    <Flex
                        mt={2}
                        p={2}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="lg"
                        align="center"
                        justify="space-between"
                        gap={2}
                        wrap="wrap"
                    >
                        <Flex align="center" gap={1.5} wrap="wrap">
                            <Flex align="center" gap={1} color="var(--text-muted)" mr={1}>
                                <Repeat size={13} />
                                <Text fontSize="xs" fontWeight="500">A–B Loop:</Text>
                            </Flex>
                            <Button
                                size="xs"
                                variant="outline"
                                borderColor={loopA !== null ? 'var(--accent)' : 'var(--border-color)'}
                                color={loopA !== null ? 'var(--text-primary)' : 'var(--text-secondary)'}
                                _hover={{ bg: 'var(--bg-hover)' }}
                                onClick={handleSetLoopA}
                                px={2}
                                fontFamily="mono"
                            >
                                {loopA !== null ? `A: ${formatDuration(loopA)}` : 'Set A'}
                            </Button>
                            <Button
                                size="xs"
                                variant="outline"
                                borderColor={loopB !== null ? 'var(--green)' : 'var(--border-color)'}
                                color={loopB !== null ? 'var(--green)' : 'var(--text-secondary)'}
                                _hover={{ bg: 'var(--bg-hover)' }}
                                onClick={handleSetLoopB}
                                px={2}
                                fontFamily="mono"
                            >
                                {loopB !== null ? `B: ${formatDuration(loopB)}` : 'Set B'}
                            </Button>
                            {(loopA !== null || loopB !== null) && (
                                <Button
                                    size="xs"
                                    variant="ghost"
                                    color="var(--text-muted)"
                                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                    onClick={handleClearLoop}
                                    px={2}
                                >
                                    Clear
                                </Button>
                            )}
                        </Flex>

                        <Flex align="center" gap={1} wrap="wrap">
                            <Flex align="center" gap={1} color="var(--text-muted)" mr={1}>
                                <SunMoon size={13} />
                                <Text fontSize="xs" fontWeight="500">Filter:</Text>
                            </Flex>
                            {VIDEO_FILTERS.map((f) => {
                                const active = videoFilter === f.key;
                                return (
                                    <Button
                                        key={f.key}
                                        size="xs"
                                        borderRadius="full"
                                        px={2.5}
                                        h="24px"
                                        bg={active ? 'var(--accent)' : 'var(--bg-tertiary)'}
                                        color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                        borderWidth="1px"
                                        borderColor={active ? 'var(--accent)' : 'var(--border-color)'}
                                        _hover={{
                                            bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)',
                                            color: active ? 'var(--bg-primary)' : 'var(--text-primary)',
                                        }}
                                        onClick={() => setVideoFilter(f.key)}
                                    >
                                        {f.label}
                                    </Button>
                                );
                            })}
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
                        Shortcuts: Space/K play-pause • J/L or ←/→ seek ±10s • ↑/↓ volume • M mute • [/] speed • F fullscreen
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

