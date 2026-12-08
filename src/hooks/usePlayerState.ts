import { useState, useEffect, useRef, useCallback, type RefObject } from 'react';
import { updateVideoPlaybackRate, type Video, type VideoChapter } from '../db/db';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import {
    MUTED_STORAGE_KEY,
    PLAYBACK_RATE_STORAGE_KEY,
    PLAYER_STATE_ENDED,
    PLAYER_STATE_PLAYING,
    RESUME_SAVE_INTERVAL_MS,
    VOLUME_STORAGE_KEY,
} from '../features/player/playerConstants';
import {
    applySetLoopA,
    applySetLoopB,
    findCurrentChapterIndex,
    getNextChapterTarget,
    getPreviousChapterTarget,
} from '../features/player/playbackControlsLogic';
import { usePlayerKeyboard } from './usePlayerKeyboard';
import { getSafeResumePosition } from './usePlayerVideo';
import { setPlaybackActive } from '../services/appActivity';
import { formatDuration } from '../utils/duration';
import { safeGetStorage, safeSetStorage } from '../utils/storage';

function readStoredPlaybackRate(): number {
    const raw = safeGetStorage(PLAYBACK_RATE_STORAGE_KEY);
    if (!raw) return 1;
    const parsed = Number.parseFloat(raw);
    return !Number.isNaN(parsed) && parsed >= 0.25 && parsed <= 4 ? parsed : 1;
}

function resolveInitialPlaybackRate(loaded: Video | null): number {
    const perVideo = loaded?.playbackRate;
    if (typeof perVideo === 'number' && Number.isFinite(perVideo) && perVideo >= 0.25 && perVideo <= 4) {
        return perVideo;
    }
    return readStoredPlaybackRate();
}

function readStoredVolume(): number {
    const raw = safeGetStorage(VOLUME_STORAGE_KEY);
    if (!raw) return 100;
    const parsed = Number.parseInt(raw, 10);
    return !Number.isNaN(parsed) && parsed >= 0 && parsed <= 100 ? parsed : 100;
}

interface UsePlayerStateOptions {
    videoId: string | undefined;
    video: Video | null;
    chapters?: VideoChapter[];
    playerRef: RefObject<YouTubePlayer | null>;
    playerWrapperRef: RefObject<HTMLDivElement | null>;
    focusMode?: boolean;
    onToggleFocusMode?: () => void;
    onExitFocusMode?: () => void;
    onToggleShortcutsHelp?: () => void;
    onPlaybackRateTracked: (rate: number) => void;
    onSavePosition: (player: YouTubePlayer | null) => Promise<void>;
    onResetPositionOnEnd: () => void;
    onSyncSavedPosition: (seconds: number) => void;
}

export function usePlayerState({
    videoId,
    video,
    chapters = [],
    playerRef,
    playerWrapperRef,
    focusMode = false,
    onToggleFocusMode,
    onExitFocusMode,
    onToggleShortcutsHelp,
    onPlaybackRateTracked,
    onSavePosition,
    onResetPositionOnEnd,
    onSyncSavedPosition,
}: UsePlayerStateOptions) {
    const [isEnded, setIsEnded] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [playbackRate, setPlaybackRate] = useState<number>(() => readStoredPlaybackRate());
    const [volume, setVolume] = useState<number>(() => readStoredVolume());
    const [isMuted, setIsMuted] = useState<boolean>(() => safeGetStorage(MUTED_STORAGE_KEY) === '1');
    const [currentTime, setCurrentTime] = useState(0);
    const [videoDuration, setVideoDuration] = useState(0);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [captionsEnabled, setCaptionsEnabled] = useState(false);
    const [hudMessage, setHudMessage] = useState<string | null>(null);
    const [hudControlsVisible, setHudControlsVisible] = useState(true);
    const [loopA, setLoopA] = useState<number | null>(null);
    const [loopB, setLoopB] = useState<number | null>(null);
    const [isTabVisible, setIsTabVisible] = useState<boolean>(
        () => typeof document === 'undefined' || document.visibilityState !== 'hidden',
    );

    useEffect(() => {
        const handleVisibility = () => {
            setIsTabVisible(document.visibilityState !== 'hidden');
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => document.removeEventListener('visibilitychange', handleVisibility);
    }, []);

    const hudTimerRef = useRef<number | null>(null);
    const fullscreenIdleTimerRef = useRef<number | null>(null);
    const speedSaveTimerRef = useRef<number | null>(null);
    const pendingSpeedSaveRef = useRef<{ videoId: string; rate: number } | null>(null);
    const captionsEnforcedRef = useRef(false);
    const captionsEnabledRef = useRef(false);

    useEffect(() => {
        setPlaybackActive(isPlaying);
        return () => {
            setPlaybackActive(false);
        };
    }, [isPlaying]);

    useEffect(() => {
        captionsEnforcedRef.current = false;
        return () => {
            if (speedSaveTimerRef.current !== null) {
                window.clearTimeout(speedSaveTimerRef.current);
                speedSaveTimerRef.current = null;
            }
            if (pendingSpeedSaveRef.current) {
                const { videoId: pendingId, rate } = pendingSpeedSaveRef.current;
                pendingSpeedSaveRef.current = null;
                void updateVideoPlaybackRate(pendingId, rate);
            }
        };
    }, [videoId]);

    const applyLoadedVideoState = useCallback(
        (loaded: Video | null, metadataDuration?: number) => {
            if (metadataDuration !== undefined) {
                if (metadataDuration > 0) setVideoDuration(metadataDuration);
                return;
            }
            setIsEnded(false);
            setLoopA(null);
            setLoopB(null);
            setCurrentTime(loaded?.lastPositionSeconds ?? 0);
            setVideoDuration(loaded?.durationSeconds ?? 0);
            const resolvedRate = resolveInitialPlaybackRate(loaded);
            setPlaybackRate(resolvedRate);
            onPlaybackRateTracked(resolvedRate);
            try {
                playerRef.current?.setPlaybackRate?.(resolvedRate);
            } catch {
                // Ignore if previous player iframe is tearing down or not ready
            }
        },
        [onPlaybackRateTracked, playerRef],
    );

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
        if (fullscreenIdleTimerRef.current !== null) {
            window.clearTimeout(fullscreenIdleTimerRef.current);
        }
        fullscreenIdleTimerRef.current = window.setTimeout(() => {
            setHudControlsVisible(false);
            fullscreenIdleTimerRef.current = null;
        }, 2600);
    }, []);

    const disablePlayerCaptions = useCallback((player: YouTubePlayer) => {
        try {
            player.setOption?.('captions', 'track', {});
            player.setOption?.('cc', 'track', {});
            player.unloadModule?.('captions');
            player.unloadModule?.('cc');
        } catch {
            // Ignore if captions module is unavailable
        }
    }, []);

    const handlePlayerDestroy = useCallback(() => {
        playerRef.current = null;
        setIsPlaying(false);
    }, [playerRef]);

    const handlePlayerReady = useCallback(
        (player: YouTubePlayer) => {
            playerRef.current = player;
            if (!captionsEnabledRef.current) {
                disablePlayerCaptions(player);
            }

            const savedRate = resolveInitialPlaybackRate(video);
            player.setPlaybackRate?.(savedRate);
            setPlaybackRate(savedRate);
            onPlaybackRateTracked(savedRate);

            const savedVolume = readStoredVolume();
            const savedMuted = safeGetStorage(MUTED_STORAGE_KEY) === '1';
            player.setVolume?.(savedVolume);
            setVolume(savedVolume);
            if (savedMuted) {
                player.mute?.();
                setIsMuted(true);
            } else {
                player.unMute?.();
                setIsMuted(false);
            }

            const duration = Math.floor(player.getDuration?.() ?? 0);
            if (duration > 0) setVideoDuration(duration);
            const resumeTime = getSafeResumePosition(video?.lastPositionSeconds, duration);
            if (resumeTime > 0) player.seekTo(resumeTime, true);
            setCurrentTime(resumeTime);
            onSyncSavedPosition(resumeTime);
        },
        [playerRef, video, disablePlayerCaptions, onSyncSavedPosition, onPlaybackRateTracked],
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
                if (state === PLAYER_STATE_PLAYING && !captionsEnforcedRef.current) {
                    captionsEnforcedRef.current = true;
                    if (!captionsEnabledRef.current) {
                        disablePlayerCaptions(player);
                    }
                }
            }
            setIsPlaying(state === PLAYER_STATE_PLAYING);
            if (state === PLAYER_STATE_PLAYING) setIsEnded(false);
            if (state === PLAYER_STATE_ENDED) {
                setIsEnded(true);
                onResetPositionOnEnd();
                return;
            }
            void onSavePosition(playerRef.current);
        },
        [videoId, playerRef, disablePlayerCaptions, onResetPositionOnEnd, onSavePosition],
    );

    const handleTogglePlayPause = useCallback(() => {
        const player = playerRef.current;
        if (!player) return;
        try {
            if (player.getPlayerState?.() === PLAYER_STATE_PLAYING) {
                player.pauseVideo?.();
            } else {
                setIsEnded(false);
                player.playVideo?.();
            }
        } catch {
            // Player not ready yet
        }
    }, [playerRef]);

    const handleSeekRelative = useCallback(
        (deltaSeconds: number) => {
            const player = playerRef.current;
            if (!player) return;
            try {
                const current = player.getCurrentTime?.() ?? 0;
                const duration = player.getDuration?.() ?? current + Math.max(0, deltaSeconds);
                const target = Math.min(duration, Math.max(0, current + deltaSeconds));
                setIsEnded(false);
                player.seekTo(target, true);
                setCurrentTime(target);
                showHudMessage(deltaSeconds > 0 ? `+${deltaSeconds}s` : `${deltaSeconds}s`);
            } catch {
                // Player not ready yet
            }
        },
        [playerRef, showHudMessage],
    );

    const handleSeekTo = useCallback(
        (seconds: number) => {
            const player = playerRef.current;
            if (!player) return;
            const target = Math.max(0, seconds);
            setIsEnded(false);
            setCurrentTime(target);
            try {
                player.seekTo(target, true);
                player.playVideo?.();
            } catch {
                // Player not ready yet
            }
        },
        [playerRef],
    );

    const handleSetSpeed = useCallback(
        (rate: number) => {
            const player = playerRef.current;
            if (!player) return;
            try {
                player.setPlaybackRate?.(rate);
            } catch {
                // Player not ready yet
            }
            setPlaybackRate(rate);
            safeSetStorage(PLAYBACK_RATE_STORAGE_KEY, String(rate));
            onPlaybackRateTracked(rate);
            showHudMessage(`${rate}x`);

            if (videoId) {
                pendingSpeedSaveRef.current = { videoId, rate };
                if (speedSaveTimerRef.current !== null) {
                    window.clearTimeout(speedSaveTimerRef.current);
                }
                speedSaveTimerRef.current = window.setTimeout(() => {
                    speedSaveTimerRef.current = null;
                    const pending = pendingSpeedSaveRef.current;
                    pendingSpeedSaveRef.current = null;
                    if (pending) {
                        void updateVideoPlaybackRate(pending.videoId, pending.rate);
                    }
                }, 400);
            }
        },
        [playerRef, videoId, onPlaybackRateTracked, showHudMessage],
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
            safeSetStorage(VOLUME_STORAGE_KEY, String(clamped));
            safeSetStorage(MUTED_STORAGE_KEY, clamped === 0 ? '1' : '0');
            showHudMessage(clamped === 0 ? 'Muted' : `Volume: ${clamped}%`);
        },
        [playerRef, showHudMessage],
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
        [playerRef, volume, isMuted, handleVolumeChange],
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
                safeSetStorage(VOLUME_STORAGE_KEY, String(restored));
            }
            setIsMuted(false);
            safeSetStorage(MUTED_STORAGE_KEY, '0');
            showHudMessage(`Volume: ${nextVol}%`);
        } else {
            player.mute?.();
            setIsMuted(true);
            safeSetStorage(MUTED_STORAGE_KEY, '1');
            showHudMessage('Muted');
        }
    }, [playerRef, isMuted, volume, showHudMessage]);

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
    }, [playerWrapperRef]);

    const handleSetLoopA = useCallback(() => {
        const t = Math.floor(playerRef.current?.getCurrentTime?.() ?? 0);
        const next = applySetLoopA(loopB, t);
        setLoopA(next.loopA);
        setLoopB(next.loopB);
        if (next.swapped && next.loopB !== null) {
            showHudMessage(`Loop: ${formatDuration(next.loopA)} – ${formatDuration(next.loopB)}`);
        } else {
            showHudMessage(`Loop A: ${formatDuration(next.loopA)}`);
        }
    }, [playerRef, loopB, showHudMessage]);

    const handleSetLoopB = useCallback(() => {
        const t = Math.floor(playerRef.current?.getCurrentTime?.() ?? 0);
        const next = applySetLoopB(loopA, t);
        if (!next) {
            showHudMessage('Loop must be at least 1s');
            return;
        }
        setLoopA(next.loopA);
        setLoopB(next.loopB);
        showHudMessage(`Loop: ${formatDuration(next.loopA)} – ${formatDuration(next.loopB)}`);
    }, [playerRef, loopA, showHudMessage]);

    const handleClearLoop = useCallback(() => {
        setLoopA(null);
        setLoopB(null);
        showHudMessage('Loop cleared');
    }, [showHudMessage]);

    const handleSeekToLoopA = useCallback(() => {
        if (loopA === null) return;
        handleSeekTo(loopA);
        showHudMessage(`Loop A: ${formatDuration(loopA)}`);
    }, [loopA, handleSeekTo, showHudMessage]);

    const handleSeekToStart = useCallback(() => {
        handleSeekTo(0);
        showHudMessage('0:00');
    }, [handleSeekTo, showHudMessage]);

    const handlePrevChapter = useCallback(() => {
        if (chapters.length === 0) return;
        const current = playerRef.current?.getCurrentTime?.() ?? currentTime;
        const target = getPreviousChapterTarget(chapters, current);
        if (target === null) return;
        handleSeekTo(target);
        const targetIdx = findCurrentChapterIndex(chapters, target);
        const title = targetIdx >= 0 ? chapters[targetIdx]?.title : undefined;
        showHudMessage(title ? `Chapter: ${title}` : `Chapter ${formatDuration(target)}`);
    }, [chapters, playerRef, currentTime, handleSeekTo, showHudMessage]);

    const handleNextChapter = useCallback(() => {
        if (chapters.length === 0) return;
        const current = playerRef.current?.getCurrentTime?.() ?? currentTime;
        const target = getNextChapterTarget(chapters, current);
        if (target === null) {
            showHudMessage('Last chapter');
            return;
        }
        handleSeekTo(target);
        const targetIdx = findCurrentChapterIndex(chapters, target);
        const title = targetIdx >= 0 ? chapters[targetIdx]?.title : undefined;
        showHudMessage(title ? `Chapter: ${title}` : `Chapter ${formatDuration(target)}`);
    }, [chapters, playerRef, currentTime, handleSeekTo, showHudMessage]);

    const handleToggleCaptions = useCallback(() => {
        const player = playerRef.current;
        if (!player) return;
        setCaptionsEnabled((prev) => {
            const next = !prev;
            captionsEnabledRef.current = next;
            if (next) {
                player.loadModule?.('captions');
            } else {
                disablePlayerCaptions(player);
            }
            showHudMessage(next ? 'Captions On' : 'Captions Off');
            return next;
        });
    }, [playerRef, showHudMessage, disablePlayerCaptions]);

    useEffect(() => {
        if (!isPlaying || !isTabVisible || loopA === null || loopB === null || loopB - loopA < 1) {
            return;
        }
        const interval = window.setInterval(() => {
            const player = playerRef.current;
            if (!player) return;
            try {
                if (player.getPlayerState?.() !== PLAYER_STATE_PLAYING) return;
                if ((player.getCurrentTime?.() ?? 0) >= loopB) player.seekTo(loopA, true);
            } catch {
                // Ignore mid-teardown reads
            }
        }, 250);
        return () => window.clearInterval(interval);
    }, [isPlaying, isTabVisible, loopA, loopB, playerRef]);

    useEffect(() => {
        if (!isPlaying || !isTabVisible) return;
        const interval = window.setInterval(() => {
            const player = playerRef.current;
            if (!player) return;
            try {
                const t = player.getCurrentTime?.() ?? 0;
                const d = player.getDuration?.() ?? 0;
                setCurrentTime(t);
                if (d > 0) setVideoDuration(d);
            } catch {
                // Ignore mid-teardown reads
            }
        }, 500);
        return () => window.clearInterval(interval);
    }, [isPlaying, isTabVisible, playerRef]);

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
    }, [playerWrapperRef, bumpFullscreenHud]);

    useEffect(() => {
        return () => {
            if (hudTimerRef.current !== null) window.clearTimeout(hudTimerRef.current);
            if (fullscreenIdleTimerRef.current !== null) {
                window.clearTimeout(fullscreenIdleTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!videoId) return;
        const intervalId = isTabVisible
            ? window.setInterval(
                  () => void onSavePosition(playerRef.current),
                  RESUME_SAVE_INTERVAL_MS,
              )
            : null;
        const handleBeforeUnload = () => void onSavePosition(playerRef.current);
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => {
            if (intervalId !== null) clearInterval(intervalId);
            window.removeEventListener('beforeunload', handleBeforeUnload);
            void onSavePosition(playerRef.current);
        };
    }, [videoId, isTabVisible, playerRef, onSavePosition]);

    usePlayerKeyboard({
        playerRef,
        isFullscreen,
        focusMode,
        hasActiveLoop: loopA !== null || loopB !== null,
        onActivity: bumpFullscreenHud,
        onTogglePlayPause: handleTogglePlayPause,
        onSeekRelative: handleSeekRelative,
        onStepVolume: handleStepVolume,
        onToggleMute: handleToggleMute,
        onToggleFullscreen: () => void toggleFullscreen(),
        onToggleFocusMode,
        onExitFocusMode,
        onToggleShortcutsHelp,
        onSetSpeed: handleSetSpeed,
        onSetLoopA: handleSetLoopA,
        onSetLoopB: handleSetLoopB,
        onClearLoop: handleClearLoop,
        onSeekToLoopA: handleSeekToLoopA,
        onSeekToStart: handleSeekToStart,
        onPrevChapter: handlePrevChapter,
        onNextChapter: handleNextChapter,
    });

    return {
        isEnded,
        isPlaying,
        playbackRate,
        setPlaybackRate,
        volume,
        isMuted,
        currentTime,
        videoDuration,
        isFullscreen,
        captionsEnabled,
        hudMessage,
        hudControlsVisible,
        setHudControlsVisible,
        loopA,
        loopB,
        applyLoadedVideoState,
        bumpFullscreenHud,
        handlePlayerDestroy,
        handlePlayerReady,
        handleStateChange,
        handleTogglePlayPause,
        handleSeekRelative,
        handleSeekTo,
        handleSetSpeed,
        handleVolumeChange,
        handleStepVolume,
        handleToggleMute,
        toggleFullscreen,
        handleSetLoopA,
        handleSetLoopB,
        handleClearLoop,
        handleSeekToLoopA,
        handleSeekToStart,
        handlePrevChapter,
        handleNextChapter,
        handleToggleCaptions,
    };
}
