import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, Link as RouterLink, useNavigate } from 'react-router-dom';
import { Box, Heading, Text, Flex, Badge, IconButton, Button } from '@chakra-ui/react';
import {
    ArrowLeft,
    Clock,
    ChevronLeft,
    ChevronRight,
    ShieldCheck,
    Maximize2,
    Minimize2,
    Wand2,
    CheckCircle2,
    ListOrdered,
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
    type VideoChapter,
    type VideoNote,
} from '../db/db';
import { fetchVideoMetadata } from '../services/youtube';
import { PlayerEmbed, type YouTubePlayer } from '../features/player/PlayerEmbed';
import { PlayerControlBar } from '../features/player/PlayerControlBar';
import { PlayerYouTubeBar } from '../features/player/PlayerYouTubeBar';
import { PlayerStudyTools } from '../features/player/PlayerStudyTools';
import {
    PlayerHudToast,
    PlayerFullscreenHud,
    LectureCompleteOverlay,
} from '../features/player/PlayerOverlays';
import { InThisVideoPanel } from '../features/player/InThisVideoPanel';
import { VideoNotesPanel } from '../features/player/VideoNotesPanel';
import {
    TAG_OPTIONS,
    TAG_COLORS,
    PLAYER_STATE_ENDED,
    PLAYER_STATE_PLAYING,
    RESUME_SAVE_INTERVAL_MS,
    VIDEO_END_RESET_THRESHOLD_SECONDS,
    VOLUME_STEP,
    STRICT_FOCUS_STORAGE_KEY,
    THEATER_MODE_STORAGE_KEY,
    EXTENSION_MODE_STORAGE_KEY,
} from '../features/player/playerConstants';
import { useSessionTracker } from '../hooks/useSessionTracker';
import { usePlayerKeyboard } from '../hooks/usePlayerKeyboard';
import { queueVideoWatchEntry } from '../services/videoLogSync';
import { isSubjectTag } from '../services/videoLogTypes';
import { today } from '../utils/date';
import { formatDuration } from '../utils/duration';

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
    const [currentTime, setCurrentTime] = useState(0);
    const [videoDuration, setVideoDuration] = useState(0);
    const [chapters, setChapters] = useState<VideoChapter[]>([]);
    const [videoNotes, setVideoNotes] = useState<VideoNote[]>([]);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [captionsEnabled, setCaptionsEnabled] = useState(false);
    const [sidePanelOpen, setSidePanelOpen] = useState(true);
    const [hudMessage, setHudMessage] = useState<string | null>(null);
    const [hudControlsVisible, setHudControlsVisible] = useState(true);
    const [loopA, setLoopA] = useState<number | null>(null);
    const [loopB, setLoopB] = useState<number | null>(null);
    const [strictFocus, setStrictFocus] = useState<boolean>(
        () => localStorage.getItem(STRICT_FOCUS_STORAGE_KEY) === '1',
    );
    const [theaterMode, setTheaterMode] = useState<boolean>(
        () => localStorage.getItem(THEATER_MODE_STORAGE_KEY) === '1',
    );
    const [extensionMode, setExtensionMode] = useState<boolean>(
        () => localStorage.getItem(EXTENSION_MODE_STORAGE_KEY) === '1',
    );

    const playerRef = useRef<YouTubePlayer | null>(null);
    const playerWrapperRef = useRef<HTMLDivElement | null>(null);
    const hudTimerRef = useRef<number | null>(null);
    const fullscreenIdleTimerRef = useRef<number | null>(null);
    const clickTimeoutRef = useRef<number | null>(null);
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
        let cancelled = false;

        void Promise.all([getVideoById(videoId), getSessionsByVideoId(videoId)]).then(
            ([v, sessions]) => {
                if (cancelled) return;
                const todayKey = today();
                const baseline = sessions
                    .filter((s) => s.startTime.slice(0, 10) === todayKey)
                    .reduce((sum, s) => sum + s.focusedDurationSeconds, 0);

                setVideo(v ?? null);
                autoWatchedRef.current = Boolean(v?.watched);
                setIsEnded(false);
                setLoopA(null);
                setLoopB(null);
                setCurrentTime(v?.lastPositionSeconds ?? 0);
                setVideoDuration(v?.durationSeconds ?? 0);
                setChapters(v?.chapters ?? []);
                setActiveTag(v?.tag ?? null);
                setTodayBaselineSeconds(Math.max(0, Math.floor(baseline)));
                setLoading(false);

                if (v && v.chapters === undefined) {
                    void fetchVideoMetadata(videoId)
                        .then((meta) => {
                            if (cancelled) return;
                            setChapters(meta.chapters ?? []);
                            if (meta.durationSeconds > 0) setVideoDuration(meta.durationSeconds);
                        })
                        .catch(() => {
                            // Chapter backfill is optional
                        });
                }

                if (v?.playlistId) {
                    void getVideosByPlaylist(v.playlistId).then((playlistVideos) => {
                        if (!cancelled) {
                            setSiblingVideos([...playlistVideos].sort((a, b) => a.sortOrder - b.sortOrder));
                        }
                    });
                } else {
                    void getVideos().then((allVideos) => {
                        if (cancelled) return;
                        const standalone = allVideos
                            .filter((vid) => vid.sourceType === 'manual' || !vid.playlistId)
                            .sort((a, b) => {
                                if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
                                if (a.watched !== b.watched) return a.watched ? 1 : -1;
                                return b.sortOrder - a.sortOrder;
                            });
                        setSiblingVideos(standalone);
                    });
                }
            },
        );

        return () => {
            cancelled = true;
        };
    }, [videoId]);

    const showHudMessage = useCallback((message: string) => {
        setHudMessage(message);
        if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
        hudTimerRef.current = window.setTimeout(() => {
            setHudMessage(null);
            hudTimerRef.current = null;
        }, 1200);
    }, []);

    const bumpFullscreenHud = useCallback(() => {
        setHudControlsVisible(true);
        if (fullscreenIdleTimerRef.current !== null) window.clearTimeout(fullscreenIdleTimerRef.current);
        fullscreenIdleTimerRef.current = window.setTimeout(() => {
            setHudControlsVisible(false);
            fullscreenIdleTimerRef.current = null;
        }, 2600);
    }, []);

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

    const handleTagClick = useCallback(
        async (tag: NonNullable<VideoTag>) => {
            if (!videoId) return;
            const newTag = activeTag === tag ? null : tag;
            setActiveTag(newTag);
            await updateVideoTag(videoId, newTag);
        },
        [videoId, activeTag],
    );

    const handlePlayerReady = useCallback(
        (player: YouTubePlayer) => {
            playerRef.current = player;
            const initialVol = player.getVolume?.();
            if (typeof initialVol === 'number' && !Number.isNaN(initialVol)) {
                setVolume(Math.round(initialVol));
            }
            setIsMuted(Boolean(player.isMuted?.()));

            const duration = Math.floor(player.getDuration?.() ?? 0);
            if (duration > 0) setVideoDuration(duration);
            const resumeTime = getSafeResumePosition(video?.lastPositionSeconds, duration);
            if (resumeTime > 0) player.seekTo(resumeTime, true);
            setCurrentTime(resumeTime);
            lastSavedPositionRef.current = resumeTime;
        },
        [video?.lastPositionSeconds, getSafeResumePosition],
    );

    const handleStateChange = useCallback(
        (state: number) => {
            if (!videoId) return;
            const player = playerRef.current;
            if (player) {
                const t = player.getCurrentTime?.() ?? 0;
                const d = player.getDuration?.() ?? 0;
                setCurrentTime(t);
                if (d > 0) setVideoDuration(d);
            }
            setIsPlaying(state === PLAYER_STATE_PLAYING);
            if (state === PLAYER_STATE_PLAYING) setIsEnded(false);
            if (state === PLAYER_STATE_ENDED) {
                setIsEnded(true);
                void updateVideoLastPosition(videoId, 0);
                void markWatchedIfNeeded();
                lastSavedPositionRef.current = 0;
                return;
            }
            void saveCurrentPosition();
        },
        [saveCurrentPosition, markWatchedIfNeeded, videoId],
    );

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

    const handleSeekRelative = useCallback(
        (deltaSeconds: number) => {
            const player = playerRef.current;
            if (!player) return;
            const current = player.getCurrentTime?.() ?? 0;
            const duration = player.getDuration?.() ?? current + Math.max(0, deltaSeconds);
            const target = Math.min(duration, Math.max(0, current + deltaSeconds));
            setIsEnded(false);
            player.seekTo(target, true);
            setCurrentTime(target);
            showHudMessage(deltaSeconds > 0 ? `+${deltaSeconds}s` : `${deltaSeconds}s`);
        },
        [showHudMessage],
    );

    const handleSetSpeed = useCallback(
        (rate: number) => {
            const player = playerRef.current;
            if (!player) return;
            player.setPlaybackRate?.(rate);
            setPlaybackRate(rate);
            onPlaybackRateChange(rate);
            showHudMessage(`${rate}x`);
        },
        [onPlaybackRateChange, showHudMessage],
    );

    const handleVolumeChange = useCallback(
        (nextVolume: number) => {
            const clamped = Math.max(0, Math.min(100, Math.round(nextVolume)));
            const player = playerRef.current;
            if (player) {
                if (clamped > 0 && player.isMuted?.()) player.unMute?.();
                player.setVolume?.(clamped);
                if (clamped === 0) player.mute?.();
            }
            setVolume(clamped);
            setIsMuted(clamped === 0);
            showHudMessage(clamped === 0 ? 'Muted' : `Volume: ${clamped}%`);
        },
        [showHudMessage],
    );

    const handleStepVolume = useCallback(
        (delta: number) => {
            const player = playerRef.current;
            const baseVolume = player?.getVolume?.() ?? volume;
            const currentMuted = player?.isMuted?.() ?? isMuted;
            const next =
                currentMuted && delta > 0
                    ? Math.min(100, delta)
                    : Math.max(0, Math.min(100, Math.round(baseVolume + delta)));
            handleVolumeChange(next);
        },
        [volume, isMuted, handleVolumeChange],
    );

    const handleToggleMute = useCallback(() => {
        const player = playerRef.current;
        if (!player) return;
        const currentlyMuted = player.isMuted?.() ?? isMuted;
        if (currentlyMuted) {
            player.unMute?.();
            const restored = Math.max(10, Math.round(player.getVolume?.() ?? volume));
            const nextVol = volume === 0 ? restored : volume;
            if (volume === 0) {
                player.setVolume?.(restored);
                setVolume(restored);
            }
            setIsMuted(false);
            showHudMessage(`Volume: ${nextVol}%`);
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

    const handleToggleWatched = useCallback(async () => {
        if (!videoId) return;
        const nextVal = await toggleVideoWatched(videoId);
        autoWatchedRef.current = nextVal;
        setVideo((prev) => (prev ? { ...prev, watched: nextVal } : prev));
        setSiblingVideos((prev) =>
            prev.map((item) => (item.id === videoId ? { ...item, watched: nextVal } : item)),
        );
    }, [videoId]);

    const togglePreference = useCallback(
        (key: string, setter: React.Dispatch<React.SetStateAction<boolean>>) => {
            setter((prev) => {
                const next = !prev;
                localStorage.setItem(key, next ? '1' : '0');
                return next;
            });
        },
        [],
    );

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
        const target = Math.max(0, seconds);
        setIsEnded(false);
        setCurrentTime(target);
        player.seekTo(target, true);
        player.playVideo?.();
    }, []);

    const handleSetLoopA = useCallback(() => {
        const t = Math.floor(playerRef.current?.getCurrentTime?.() ?? 0);
        setLoopA(t);
        if (loopB !== null && loopB <= t) setLoopB(null);
        showHudMessage(`Loop A: ${formatDuration(t)}`);
    }, [loopB, showHudMessage]);

    const handleSetLoopB = useCallback(() => {
        const t = Math.floor(playerRef.current?.getCurrentTime?.() ?? 0);
        if (loopA !== null && t <= loopA) {
            showHudMessage('Loop B must be after A');
            return;
        }
        if (loopA === null) setLoopA(0);
        setLoopB(t);
        showHudMessage(`Loop B: ${formatDuration(t)}`);
    }, [loopA, showHudMessage]);

    const handleClearLoop = useCallback(() => {
        setLoopA(null);
        setLoopB(null);
        showHudMessage('Loop cleared');
    }, [showHudMessage]);

    const handleToggleCaptions = useCallback(() => {
        const player = playerRef.current;
        if (!player) return;
        setCaptionsEnabled((prev) => {
            const next = !prev;
            if (next) {
                player.loadModule?.('captions');
            } else {
                player.unloadModule?.('captions');
            }
            showHudMessage(next ? 'Captions On' : 'Captions Off');
            return next;
        });
    }, [showHudMessage]);

    useEffect(() => {
        if (loopA === null || loopB === null || loopB <= loopA) return;
        const interval = window.setInterval(() => {
            const player = playerRef.current;
            if (!player || player.getPlayerState?.() !== PLAYER_STATE_PLAYING) return;
            if ((player.getCurrentTime?.() ?? 0) >= loopB) player.seekTo(loopA, true);
        }, 250);
        return () => window.clearInterval(interval);
    }, [loopA, loopB]);

    useEffect(() => {
        const interval = window.setInterval(() => {
            const player = playerRef.current;
            if (!player) return;
            const t = player.getCurrentTime?.() ?? 0;
            const d = player.getDuration?.() ?? 0;
            setCurrentTime(t);
            if (d > 0) setVideoDuration(d);
        }, 250);
        return () => window.clearInterval(interval);
    }, []);

    useEffect(() => {
        const onFsChange = () => {
            const active = document.fullscreenElement === playerWrapperRef.current;
            setIsFullscreen(active);
            if (active) {
                bumpFullscreenHud();
                playerWrapperRef.current?.focus({ preventScroll: true });
            } else {
                setHudControlsVisible(true);
                playerWrapperRef.current?.focus({ preventScroll: true });
            }
        };
        document.addEventListener('fullscreenchange', onFsChange);
        return () => document.removeEventListener('fullscreenchange', onFsChange);
    }, [bumpFullscreenHud]);

    useEffect(() => {
        return () => {
            if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
            if (fullscreenIdleTimerRef.current !== null) window.clearTimeout(fullscreenIdleTimerRef.current);
            if (clickTimeoutRef.current !== null) window.clearTimeout(clickTimeoutRef.current);
        };
    }, []);

    usePlayerKeyboard({
        playerRef,
        isFullscreen,
        onActivity: bumpFullscreenHud,
        onTogglePlayPause: handleTogglePlayPause,
        onSeekRelative: handleSeekRelative,
        onStepVolume: handleStepVolume,
        onToggleMute: handleToggleMute,
        onToggleFullscreen: () => void toggleFullscreen(),
        onSetSpeed: handleSetSpeed,
    });

    useEffect(() => {
        if (!videoId) return;
        const intervalId = window.setInterval(() => void saveCurrentPosition(), RESUME_SAVE_INTERVAL_MS);
        const handleBeforeUnload = () => void saveCurrentPosition();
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
            const watchedSeconds = Math.max(0, todayBaselineSeconds + Math.round(getFocusedSeconds()));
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

    const currentIndex = useMemo(
        () => (videoId ? siblingVideos.findIndex((v) => v.id === videoId) : -1),
        [videoId, siblingVideos],
    );
    const prevVideo = currentIndex > 0 ? siblingVideos[currentIndex - 1] ?? null : null;
    const nextVideo =
        currentIndex >= 0 && currentIndex < siblingVideos.length - 1
            ? siblingVideos[currentIndex + 1] ?? null
            : null;

    const navigateToSibling = useCallback(
        (targetId: string) => {
            void saveCurrentPosition();
            navigate(`/watch/${targetId}`);
        },
        [navigate, saveCurrentPosition],
    );

    if (!videoId) {
        return (
            <Box maxW="960px" mx="auto" py={{ base: 5, md: 8 }} px={{ base: 3, md: 4 }}>
                <Text color="var(--text-muted)">No video selected.</Text>
            </Box>
        );
    }

    const hasSideContent = chapters.length > 0 || (Boolean(video?.playlistId) && siblingVideos.length > 1);
    const showSidePanel = hasSideContent && sidePanelOpen;

    return (
        <Box maxW={theaterMode || showSidePanel ? '1280px' : '980px'} mx="auto" py={{ base: 3, md: 5 }} px={{ base: 3, md: 6 }}>
            {/* Top navigation bar */}
            <Flex align="center" justify="space-between" mb={3} gap={2} wrap="wrap">
                <RouterLink to={video?.playlistId ? `/playlist/${video.playlistId}` : '/'}>
                    <Flex align="center" gap={1.5} color="var(--text-secondary)" _hover={{ color: 'var(--text-primary)' }}>
                        <ArrowLeft size={16} />
                        <Text fontSize="sm" fontWeight="500">
                            {video?.playlistId ? 'Back to Playlist' : 'Back to Library'}
                        </Text>
                    </Flex>
                </RouterLink>

                <Flex align="center" gap={2} wrap="wrap">
                    {hasSideContent && !sidePanelOpen && (
                        <Button
                            size="xs"
                            variant="outline"
                            bg="var(--bg-secondary)"
                            color="var(--text-secondary)"
                            borderColor="var(--border-color)"
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            onClick={() => setSidePanelOpen(true)}
                            px={2.5}
                            gap={1.5}
                        >
                            <ListOrdered size={13} />
                            <Text fontSize="xs">In this video</Text>
                        </Button>
                    )}

                    <Button
                        size="xs"
                        variant={extensionMode ? 'solid' : 'outline'}
                        bg={extensionMode ? '#dc2626' : 'var(--bg-secondary)'}
                        color={extensionMode ? 'white' : 'var(--text-secondary)'}
                        borderColor={extensionMode ? '#dc2626' : 'var(--border-color)'}
                        _hover={{ bg: extensionMode ? '#b91c1c' : 'var(--bg-hover)', color: extensionMode ? 'white' : 'var(--text-primary)' }}
                        onClick={() => togglePreference(EXTENSION_MODE_STORAGE_KEY, setExtensionMode)}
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
                        _hover={{ bg: strictFocus ? 'var(--accent-hover)' : 'var(--bg-hover)', color: strictFocus ? 'var(--bg-primary)' : 'var(--text-primary)' }}
                        onClick={() => togglePreference(STRICT_FOCUS_STORAGE_KEY, setStrictFocus)}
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
                        _hover={{ bg: theaterMode ? 'var(--accent-hover)' : 'var(--bg-hover)', color: theaterMode ? 'var(--bg-primary)' : 'var(--text-primary)' }}
                        onClick={() => togglePreference(THEATER_MODE_STORAGE_KEY, setTheaterMode)}
                        display={{ base: 'none', md: 'inline-flex' }}
                        px={2.5}
                        gap={1.5}
                    >
                        {theaterMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
                        <Text fontSize="xs">{theaterMode ? 'Default View' : 'Theater'}</Text>
                    </Button>

                    {siblingVideos.length > 1 && (
                        <Flex align="center" gap={1} bg="var(--bg-secondary)" borderWidth="1px" borderColor="var(--border-color)" borderRadius="md" px={1}>
                            <IconButton
                                aria-label="Previous video"
                                size="xs"
                                variant="ghost"
                                color={prevVideo ? 'var(--text-secondary)' : 'var(--text-muted)'}
                                _hover={prevVideo ? { bg: 'var(--bg-hover)', color: 'var(--text-primary)' } : {}}
                                disabled={!prevVideo}
                                onClick={() => prevVideo && navigateToSibling(prevVideo.id)}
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
                                onClick={() => nextVideo && navigateToSibling(nextVideo.id)}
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
                        Extension Mode active (<Text as="span" fontFamily="mono" color="var(--text-primary)">youtube.com</Text> embed). Enable{' '}
                        <Text as="span" fontWeight="600" color="var(--text-primary)">Control embedded videos</Text> in Enhancer for YouTube™ settings.
                    </Text>
                </Flex>
            )}

            <Flex direction={{ base: 'column', lg: showSidePanel && !theaterMode ? 'row' : 'column' }} gap={5} align="flex-start">
                <Box flex={1} w="100%" minW={0}>
                    <Box
                        ref={playerWrapperRef}
                        tabIndex={-1}
                        position="relative"
                        w="100%"
                        h={isFullscreen ? '100vh' : 'auto'}
                        bg="black"
                        borderRadius={isFullscreen ? 'none' : 'xl'}
                        overflow="hidden"
                        outline="none"
                        onMouseMove={() => bumpFullscreenHud()}
                        onMouseLeave={() => {
                            if (isPlaying) setHudControlsVisible(false);
                        }}
                    >
                        <PlayerEmbed
                            videoId={videoId}
                            hostMode={extensionMode ? 'youtube' : 'nocookie'}
                            isFullscreen={isFullscreen}
                            onPlayerReady={handlePlayerReady}
                            onStateChange={handleStateChange}
                            onPlaybackRateChange={(rate) => {
                                setPlaybackRate(rate);
                                onPlaybackRateChange(rate);
                            }}
                        />

                        {/* Interactive video canvas: keeps focus in StudyNest for arrow/F keys & double-click fullscreen */}
                        <Box
                            position="absolute"
                            top={0}
                            left={0}
                            right={0}
                            bottom={extensionMode ? '52px' : 0}
                            zIndex={4}
                            cursor="pointer"
                            onClick={() => {
                                playerWrapperRef.current?.focus({ preventScroll: true });
                                if (clickTimeoutRef.current !== null) {
                                    window.clearTimeout(clickTimeoutRef.current);
                                }
                                clickTimeoutRef.current = window.setTimeout(() => {
                                    clickTimeoutRef.current = null;
                                    handleTogglePlayPause();
                                }, 200);
                            }}
                            onDoubleClick={(e) => {
                                e.preventDefault();
                                if (clickTimeoutRef.current !== null) {
                                    window.clearTimeout(clickTimeoutRef.current);
                                    clickTimeoutRef.current = null;
                                }
                                playerWrapperRef.current?.focus({ preventScroll: true });
                                void toggleFullscreen();
                            }}
                            onWheel={(e) => {
                                if (!isFullscreen && !e.shiftKey) return;
                                handleStepVolume(e.deltaY < 0 ? VOLUME_STEP : -VOLUME_STEP);
                            }}
                        />

                        {hudMessage && <PlayerHudToast message={hudMessage} />}

                        {/* YouTube-style overlay control bar inside player (Normal & Fullscreen when not in Extension Mode) */}
                        {!extensionMode && (
                            <PlayerYouTubeBar
                                visible={!isPlaying || hudControlsVisible}
                                isPlaying={isPlaying}
                                isFullscreen={isFullscreen}
                                theaterMode={theaterMode}
                                captionsEnabled={captionsEnabled}
                                currentTime={currentTime}
                                duration={videoDuration}
                                chapters={chapters}
                                notes={videoNotes}
                                volume={volume}
                                isMuted={isMuted}
                                playbackRate={playbackRate}
                                hasPrev={Boolean(prevVideo)}
                                hasNext={Boolean(nextVideo)}
                                onTogglePlayPause={handleTogglePlayPause}
                                onPrevVideo={() => prevVideo && navigateToSibling(prevVideo.id)}
                                onNextVideo={() => nextVideo && navigateToSibling(nextVideo.id)}
                                onSeekRelative={handleSeekRelative}
                                onSeekTo={handleSeekTo}
                                onToggleMute={handleToggleMute}
                                onVolumeChange={handleVolumeChange}
                                onSetSpeed={handleSetSpeed}
                                onToggleCaptions={handleToggleCaptions}
                                onOpenChapters={() => {
                                    if (isFullscreen) {
                                        void toggleFullscreen();
                                    }
                                    setSidePanelOpen(true);
                                }}
                                onToggleTheater={() => togglePreference(THEATER_MODE_STORAGE_KEY, setTheaterMode)}
                                onToggleFullscreen={() => void toggleFullscreen()}
                            />
                        )}

                        {/* Fullscreen HUD fallback when Extension Mode uses native bottom bar */}
                        {extensionMode && isFullscreen && (
                            <PlayerFullscreenHud
                                visible={hudControlsVisible}
                                isPlaying={isPlaying}
                                currentTime={currentTime}
                                duration={videoDuration}
                                chapters={chapters}
                                notes={videoNotes}
                                volume={volume}
                                isMuted={isMuted}
                                playbackRate={playbackRate}
                                loopA={loopA}
                                loopB={loopB}
                                onTogglePlayPause={handleTogglePlayPause}
                                onSeekRelative={handleSeekRelative}
                                onSeekTo={handleSeekTo}
                                onToggleMute={handleToggleMute}
                                onVolumeChange={handleVolumeChange}
                                onSetSpeed={handleSetSpeed}
                                onClearLoop={handleClearLoop}
                                onExitFullscreen={() => void toggleFullscreen()}
                            />
                        )}

                        {isEnded && (
                            <LectureCompleteOverlay
                                title={video?.title ?? 'Video finished'}
                                isFullscreen={isFullscreen}
                                hasNext={Boolean(nextVideo)}
                                onReplay={() => handleSeekTo(0)}
                                onNext={() => nextVideo && navigateToSibling(nextVideo.id)}
                            />
                        )}
                    </Box>

                    {extensionMode && (
                        <PlayerControlBar
                            isPlaying={isPlaying}
                            currentTime={currentTime}
                            duration={videoDuration}
                            chapters={chapters}
                            notes={videoNotes}
                            volume={volume}
                            isMuted={isMuted}
                            playbackRate={playbackRate}
                            watched={video?.watched}
                            showWatchedButton={Boolean(video)}
                            onTogglePlayPause={handleTogglePlayPause}
                            onSeekRelative={handleSeekRelative}
                            onSeekTo={handleSeekTo}
                            onToggleMute={handleToggleMute}
                            onVolumeChange={handleVolumeChange}
                            onSetSpeed={handleSetSpeed}
                            onToggleWatched={() => void handleToggleWatched()}
                            onToggleFullscreen={() => void toggleFullscreen()}
                        />
                    )}

                    <Flex justify="space-between" align={{ base: 'flex-start', md: 'center' }} mt={4} direction={{ base: 'column', md: 'row' }} gap={{ base: 3, md: 2 }}>
                        <Box minW={0}>
                            {loading ? (
                                <Text color="var(--text-muted)">Loading...</Text>
                            ) : video ? (
                                <>
                                    <Heading size="md" color="var(--text-primary)">{video.title}</Heading>
                                    <Text fontSize="sm" color="var(--text-secondary)" mt={1}>{video.channelName}</Text>
                                </>
                            ) : (
                                <Text color="var(--text-muted)">Video not in library</Text>
                            )}
                        </Box>

                        <Flex align="center" gap={2} wrap="wrap" flexShrink={0}>
                            {video && (
                                <Button
                                    size="xs"
                                    variant="outline"
                                    borderColor={video.watched ? 'rgba(34, 197, 94, 0.4)' : 'var(--border-color)'}
                                    bg={video.watched ? 'rgba(34, 197, 94, 0.15)' : 'var(--bg-secondary)'}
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
                                <Text fontSize="xs" fontFamily="mono">{formatDuration(displaySeconds)}</Text>
                            </Flex>
                        </Flex>
                    </Flex>

                    <PlayerStudyTools
                        loopA={loopA}
                        loopB={loopB}
                        onSetLoopA={handleSetLoopA}
                        onSetLoopB={handleSetLoopB}
                        onClearLoop={handleClearLoop}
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
                                        _hover={{ borderColor: tagColor, color: isSelected ? 'white' : tagColor }}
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

                    <Text fontSize="xs" color="var(--text-muted)" mt={3}>
                        Shortcuts: Space/K play-pause • J/L or ←/→ seek ±10s • ↑/↓ volume • M mute • [/] speed • F fullscreen
                    </Text>

                    <VideoNotesPanel
                        videoId={videoId}
                        getCurrentTime={() => playerRef.current?.getCurrentTime?.() ?? 0}
                        onSeek={handleSeekTo}
                        onNotesChange={setVideoNotes}
                    />
                </Box>

                {showSidePanel && (
                    <InThisVideoPanel
                        videoId={videoId}
                        fallbackThumbnail={video?.thumbnailUrl}
                        chapters={chapters}
                        currentTime={currentTime}
                        duration={videoDuration}
                        playlistVideos={siblingVideos}
                        fullWidth={theaterMode}
                        onSeek={handleSeekTo}
                        onSelectLecture={navigateToSibling}
                        onClose={() => setSidePanelOpen(false)}
                    />
                )}
            </Flex>
        </Box>
    );
}
