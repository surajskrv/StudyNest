import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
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
} from '../db/db';
import { fetchVideoMetadata } from '../services/youtube';
import { queueVideoWatchEntry } from '../services/videoLogSync';
import { isSubjectTag } from '../services/videoLogTypes';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import { VIDEO_END_RESET_THRESHOLD_SECONDS } from '../features/player/playerConstants';
import { today } from '../utils/date';
import { computeTodayFocusedSeconds } from '../utils/studyStats';
import { showErrorToast } from '../utils/toast';

interface UsePlayerVideoOptions {
    videoId: string | undefined;
    getFocusedSeconds: () => number;
    onVideoLoaded?: (video: Video | null, metadataDuration?: number) => void;
}

export function getSafeResumePosition(position: number | undefined, duration?: number): number {
    const resume = Math.max(0, Math.floor(position ?? 0));
    if (!duration || duration <= 0) return resume;
    if (resume >= duration - VIDEO_END_RESET_THRESHOLD_SECONDS) return 0;
    return resume;
}

export function usePlayerVideo({
    videoId,
    getFocusedSeconds,
    onVideoLoaded,
}: UsePlayerVideoOptions) {
    const [video, setVideo] = useState<Video | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [activeTag, setActiveTag] = useState<VideoTag>(null);
    const [siblingVideos, setSiblingVideos] = useState<Video[]>([]);
    const [chapters, setChapters] = useState<VideoChapter[]>([]);
    const [todayBaselineSeconds, setTodayBaselineSeconds] = useState(0);

    const lastSavedPositionRef = useRef(0);
    const autoWatchedRef = useRef(false);
    const onVideoLoadedRef = useRef(onVideoLoaded);
    useEffect(() => {
        onVideoLoadedRef.current = onVideoLoaded;
    });

    useEffect(() => {
        lastSavedPositionRef.current = 0;
        autoWatchedRef.current = false;
    }, [videoId]);

    const loadVideoRecord = useCallback(async (id: string) => {
        const [v, sessions] = await Promise.all([getVideoById(id), getSessionsByVideoId(id)]);
        const baseline = computeTodayFocusedSeconds(sessions);
        return { v, baseline };
    }, []);

    const reloadVideo = useCallback(async () => {
        if (!videoId) return;
        setLoading(true);
        try {
            const { v, baseline } = await loadVideoRecord(videoId);
            setVideo(v ?? null);
            setLoadError(null);
            autoWatchedRef.current = Boolean(v?.watched);
            setChapters(v?.chapters ?? []);
            setActiveTag(v?.tag ?? null);
            setTodayBaselineSeconds(Math.max(0, Math.floor(baseline)));
            setLoading(false);
            onVideoLoadedRef.current?.(v ?? null);
        } catch (err) {
            setLoadError(
                err instanceof Error ? err.message : 'Failed to load video from your library.',
            );
            setLoading(false);
        }
    }, [videoId, loadVideoRecord]);

    useEffect(() => {
        if (!videoId) return;
        let cancelled = false;

        void loadVideoRecord(videoId)
            .then(({ v, baseline }) => {
                if (cancelled) return;
                setVideo(v ?? null);
                setLoadError(null);
                autoWatchedRef.current = Boolean(v?.watched);
                setChapters(v?.chapters ?? []);
                setActiveTag(v?.tag ?? null);
                setTodayBaselineSeconds(Math.max(0, Math.floor(baseline)));
                setLoading(false);
                onVideoLoadedRef.current?.(v ?? null);

                if (v && v.chapters === undefined) {
                    void fetchVideoMetadata(videoId)
                        .then((meta) => {
                            if (cancelled) return;
                            setChapters(meta.chapters ?? []);
                            if (meta.durationSeconds > 0) {
                                onVideoLoadedRef.current?.(v, meta.durationSeconds);
                            }
                        })
                        .catch(() => {
                            // Chapter backfill is optional
                        });
                }

                if (v?.playlistId) {
                    void getVideosByPlaylist(v.playlistId).then((playlistVideos) => {
                        if (!cancelled) {
                            setSiblingVideos(
                                [...playlistVideos].sort((a, b) => a.sortOrder - b.sortOrder),
                            );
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
            })
            .catch((err) => {
                if (cancelled) return;
                setLoadError(
                    err instanceof Error ? err.message : 'Failed to load video from your library.',
                );
                setLoading(false);
            });

        return () => {
            cancelled = true;
        };
    }, [videoId, loadVideoRecord]);

    const markWatchedIfNeeded = useCallback(async () => {
        if (!videoId || autoWatchedRef.current) return;
        autoWatchedRef.current = true;
        await setVideoWatched(videoId, true);
        setVideo((prev) => (prev ? { ...prev, watched: true } : prev));
    }, [videoId]);

    const saveCurrentPosition = useCallback(
        async (player: YouTubePlayer | null) => {
            if (!videoId || !player) return;

            try {
                const current = Math.floor(player.getCurrentTime?.() ?? 0);
                const duration = Math.floor(player.getDuration?.() ?? 0);

                if (duration > 0 && current / duration >= 0.9) {
                    void markWatchedIfNeeded();
                }

                const resumeTime = getSafeResumePosition(current, duration);
                if (resumeTime === lastSavedPositionRef.current) return;
                lastSavedPositionRef.current = resumeTime;
                await updateVideoLastPosition(videoId, resumeTime);
            } catch {
                // Ignore reads if iframe is tearing down
            }
        },
        [videoId, markWatchedIfNeeded],
    );

    const resetSavedPosition = useCallback(() => {
        if (!videoId) return;
        lastSavedPositionRef.current = 0;
        void updateVideoLastPosition(videoId, 0);
        void markWatchedIfNeeded();
    }, [videoId, markWatchedIfNeeded]);

    const syncLastSavedPosition = useCallback((seconds: number) => {
        lastSavedPositionRef.current = seconds;
    }, []);

    const handleTagClick = useCallback(
        async (tag: NonNullable<VideoTag>) => {
            if (!videoId) return;
            const prevTag = activeTag;
            const newTag = prevTag === tag ? null : tag;
            setActiveTag(newTag);
            try {
                await updateVideoTag(videoId, newTag);
            } catch {
                setActiveTag(prevTag);
                showErrorToast('Could not update subject tag');
            }
        },
        [videoId, activeTag],
    );

    const handleToggleWatched = useCallback(async () => {
        if (!videoId || !video) return;
        const prevWatched = video.watched;
        const nextVal = !prevWatched;
        autoWatchedRef.current = nextVal;
        setVideo((prev) => (prev ? { ...prev, watched: nextVal } : prev));
        setSiblingVideos((prev) =>
            prev.map((item) => (item.id === videoId ? { ...item, watched: nextVal } : item)),
        );
        try {
            await toggleVideoWatched(videoId);
        } catch {
            autoWatchedRef.current = prevWatched;
            setVideo((prev) => (prev ? { ...prev, watched: prevWatched } : prev));
            setSiblingVideos((prev) =>
                prev.map((item) => (item.id === videoId ? { ...item, watched: prevWatched } : item)),
            );
            showErrorToast('Could not update watched status');
        }
    }, [videoId, video]);

    useEffect(() => {
        if (!videoId || !video || !isSubjectTag(activeTag)) return;
        const pushLog = () => {
            const watchedSeconds = Math.max(
                0,
                todayBaselineSeconds + Math.round(getFocusedSeconds()),
            );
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
    const prevVideo = currentIndex > 0 ? (siblingVideos[currentIndex - 1] ?? null) : null;
    const nextVideo =
        currentIndex >= 0 && currentIndex < siblingVideos.length - 1
            ? (siblingVideos[currentIndex + 1] ?? null)
            : null;

    return {
        video,
        loading,
        loadError,
        activeTag,
        siblingVideos,
        chapters,
        todayBaselineSeconds,
        currentIndex,
        prevVideo,
        nextVideo,
        saveCurrentPosition,
        resetSavedPosition,
        syncLastSavedPosition,
        handleTagClick,
        handleToggleWatched,
        reloadVideo,
    };
}
