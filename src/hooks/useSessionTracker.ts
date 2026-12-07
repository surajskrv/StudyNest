import { useEffect, useRef, useCallback } from 'react';
import { generateId } from '../utils/id';
import {
    saveStudySession,
    type SessionEvent,
    type SessionEventType,
} from '../db/db';
import {
    clearSessionCheckpoint,
    computeElapsedDeltaSeconds,
    enforceSessionSanity,
    writeSessionCheckpoint,
} from './sessionAccounting';

interface PlayerLike {
    getPlayerState(): number;
    getPlaybackRate(): number;
}

// YouTube Player States
const PLAYING = 1;
const BUFFERING = 3;
const TICK_INTERVAL_MS = 1000;
const SAVE_INTERVAL_MS = 10_000;

interface TrackerState {
    sessionId: string;
    videoId: string;
    startTime: string;
    focusedSeconds: number;
    playbackRate: number;
    isActive: boolean;
    lastTickMs: number;
    events: SessionEvent[];
}

export function useSessionTracker(
    videoId: string | null,
    playerRef: React.RefObject<PlayerLike | null>,
) {
    const stateRef = useRef<TrackerState | null>(null);
    const intervalRef = useRef<number | null>(null);

    const logEvent = useCallback((eventType: SessionEventType, playbackRate: number) => {
        const state = stateRef.current;
        if (!state) return;
        state.events.push({
            sessionId: state.sessionId,
            eventType,
            timestamp: new Date().toISOString(),
            playbackRate,
        });
    }, []);

    const checkActive = useCallback((): boolean => {
        const player = playerRef.current;
        if (!player) return false;

        try {
            const playerState = player.getPlayerState();
            const isPlaying = playerState === PLAYING;
            const isNotBuffering = playerState !== BUFFERING;
            const isVisible = document.visibilityState === 'visible';
            const hasFocus = document.hasFocus();

            return isPlaying && isNotBuffering && isVisible && hasFocus;
        } catch {
            return false;
        }
    }, [playerRef]);

    const tick = useCallback(() => {
        const state = stateRef.current;
        if (!state) return;

        const nowMs = Date.now();
        const wasActive = state.isActive;
        const isNowActive = checkActive();

        if (wasActive && isNowActive) {
            state.focusedSeconds += computeElapsedDeltaSeconds(state.lastTickMs, nowMs);
        }

        if (wasActive && !isNowActive) {
            logEvent('pause', state.playbackRate);
        } else if (!wasActive && isNowActive) {
            logEvent('play', state.playbackRate);
        }

        state.isActive = isNowActive;
        state.lastTickMs = nowMs;
    }, [checkActive, logEvent]);

    const saveSession = useCallback(
        async (isFinalClose = false) => {
            tick();
            const state = stateRef.current;
            if (!state) return;

            if (state.focusedSeconds < 1) {
                if (isFinalClose) {
                    clearSessionCheckpoint(state.sessionId);
                }
                return;
            }

            const nowMs = Date.now();
            const checked = enforceSessionSanity({
                id: state.sessionId,
                videoId: state.videoId,
                startTime: state.startTime,
                endTime: new Date(nowMs).toISOString(),
                focusedDurationSeconds: Math.round(state.focusedSeconds),
                playbackRate: state.playbackRate,
            });
            if (!checked) return;

            if (!isFinalClose) {
                writeSessionCheckpoint({
                    sessionId: state.sessionId,
                    videoId: state.videoId,
                    startTime: state.startTime,
                    lastSavedAtMs: nowMs,
                    focusedDurationSeconds: checked.session.focusedDurationSeconds,
                    playbackRate: state.playbackRate,
                });
            }

            const currentEvents = [...state.events];
            state.events = [];

            try {
                await saveStudySession(checked.session, currentEvents);
                if (isFinalClose) {
                    clearSessionCheckpoint(state.sessionId);
                }
            } catch (error) {
                console.error('Failed to save session to DB:', error);
                state.events = [...currentEvents, ...state.events];
            }
        },
        [tick],
    );

    const onPlaybackRateChange = useCallback(
        (rate: number) => {
            const state = stateRef.current;
            if (!state) return;
            tick();
            logEvent('rate_change', rate);
            state.playbackRate = rate;
        },
        [tick, logEvent],
    );

    const onVisibilityChange = useCallback(() => {
        const state = stateRef.current;
        if (!state) return;
        if (document.visibilityState === 'hidden') {
            logEvent('focus_lost', state.playbackRate);
            void saveSession(false);
        } else {
            logEvent('focus_gained', state.playbackRate);
            tick();
        }
    }, [tick, logEvent, saveSession]);

    const onFocus = useCallback(() => {
        const state = stateRef.current;
        if (!state) return;
        logEvent('focus_gained', state.playbackRate);
        tick();
    }, [tick, logEvent]);

    const onBlur = useCallback(() => {
        const state = stateRef.current;
        if (!state) return;
        logEvent('focus_lost', state.playbackRate);
        void saveSession(false);
    }, [logEvent, saveSession]);

    useEffect(() => {
        if (!videoId) return;

        const nowMs = Date.now();
        stateRef.current = {
            sessionId: generateId(),
            videoId,
            startTime: new Date(nowMs).toISOString(),
            focusedSeconds: 0,
            playbackRate: 1,
            isActive: false,
            lastTickMs: nowMs,
            events: [],
        };

        intervalRef.current = window.setInterval(tick, TICK_INTERVAL_MS);
        const saveInterval = window.setInterval(() => void saveSession(false), SAVE_INTERVAL_MS);

        const handleLifecycleFlush = () => {
            void saveSession(false);
        };

        document.addEventListener('visibilitychange', onVisibilityChange);
        document.addEventListener('freeze', handleLifecycleFlush);
        window.addEventListener('pagehide', handleLifecycleFlush);
        window.addEventListener('focus', onFocus);
        window.addEventListener('blur', onBlur);
        window.addEventListener('beforeunload', handleLifecycleFlush);

        return () => {
            void saveSession(true);
            if (intervalRef.current !== null) {
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
            clearInterval(saveInterval);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            document.removeEventListener('freeze', handleLifecycleFlush);
            window.removeEventListener('pagehide', handleLifecycleFlush);
            window.removeEventListener('focus', onFocus);
            window.removeEventListener('blur', onBlur);
            window.removeEventListener('beforeunload', handleLifecycleFlush);
            stateRef.current = null;
        };
    }, [videoId, tick, onVisibilityChange, onFocus, onBlur, saveSession]);

    const getFocusedSeconds = useCallback(() => stateRef.current?.focusedSeconds ?? 0, []);
    const isActive = useCallback(() => stateRef.current?.isActive ?? false, []);

    return {
        onPlaybackRateChange,
        getFocusedSeconds,
        isActive,
    };
}
