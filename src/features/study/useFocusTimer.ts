import { useState, useEffect, useRef, useCallback } from 'react';
import { safeGetStorage, safeSetStorage } from '../../utils/storage';
import { showSuccessToast } from '../../utils/toast';

const TIMER_MINUTES_KEY = 'studynest_focus_timer_minutes';
const TIMER_PAUSE_VIDEO_KEY = 'studynest_focus_timer_pause_video';
export const FOCUS_TIMER_PRESETS = [25, 50] as const;

function readInitialMinutes(): number {
    const raw = safeGetStorage(TIMER_MINUTES_KEY);
    if (!raw) return 25;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 1 || parsed > 180) return 25;
    return parsed;
}

function playGentleChime() {
    try {
        const AudioCtx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(523.25, ctx.currentTime); // C5
        osc.frequency.exponentialRampToValueAtTime(659.25, ctx.currentTime + 0.18); // E5
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.65);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.7);
    } catch {
        // Ignore if audio context is blocked
    }
}

interface UseFocusTimerOptions {
    onTimerComplete?: (pauseVideo: boolean) => void;
}

export function useFocusTimer({ onTimerComplete }: UseFocusTimerOptions = {}) {
    const [durationMinutes, setDurationMinutes] = useState<number>(() => readInitialMinutes());
    const [secondsLeft, setSecondsLeft] = useState<number>(() => readInitialMinutes() * 60);
    const [isRunning, setIsRunning] = useState(false);
    const [isCompleted, setIsCompleted] = useState(false);
    const [pauseVideoOnEnd, setPauseVideoOnEnd] = useState<boolean>(
        () => safeGetStorage(TIMER_PAUSE_VIDEO_KEY) !== '0',
    );

    const targetEndTimeRef = useRef<number | null>(null);
    const onCompleteRef = useRef(onTimerComplete);
    useEffect(() => {
        onCompleteRef.current = onTimerComplete;
    });

    const start = useCallback(() => {
        setSecondsLeft((prev) => {
            const base = prev <= 0 ? durationMinutes * 60 : prev;
            targetEndTimeRef.current = Date.now() + base * 1000;
            return base;
        });
        setIsCompleted(false);
        setIsRunning(true);
    }, [durationMinutes]);

    const pause = useCallback(() => {
        if (targetEndTimeRef.current !== null) {
            const remaining = Math.max(
                0,
                Math.ceil((targetEndTimeRef.current - Date.now()) / 1000),
            );
            setSecondsLeft(remaining);
        }
        targetEndTimeRef.current = null;
        setIsRunning(false);
    }, []);

    const reset = useCallback(() => {
        targetEndTimeRef.current = null;
        setIsRunning(false);
        setIsCompleted(false);
        setSecondsLeft(durationMinutes * 60);
    }, [durationMinutes]);

    const selectMinutes = useCallback((minutes: number) => {
        const clamped = Math.max(1, Math.min(180, Math.round(minutes)));
        safeSetStorage(TIMER_MINUTES_KEY, String(clamped));
        targetEndTimeRef.current = null;
        setIsRunning(false);
        setIsCompleted(false);
        setDurationMinutes(clamped);
        setSecondsLeft(clamped * 60);
    }, []);

    const togglePauseVideoOnEnd = useCallback(() => {
        setPauseVideoOnEnd((prev) => {
            const next = !prev;
            safeSetStorage(TIMER_PAUSE_VIDEO_KEY, next ? '1' : '0');
            return next;
        });
    }, []);

    useEffect(() => {
        if (!isRunning) return;

        const interval = window.setInterval(() => {
            const endAt = targetEndTimeRef.current;
            if (endAt === null) return;
            const remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
            setSecondsLeft(remaining);
            if (remaining <= 0) {
                targetEndTimeRef.current = null;
                setIsRunning(false);
                setIsCompleted(true);
                playGentleChime();
                showSuccessToast(
                    'Focus timer complete',
                    `${durationMinutes}m study block finished.`,
                );
                onCompleteRef.current?.(pauseVideoOnEnd);
            }
        }, 500);

        return () => window.clearInterval(interval);
    }, [isRunning, durationMinutes, pauseVideoOnEnd]);

    const totalSeconds = durationMinutes * 60;
    const progressPercent =
        totalSeconds > 0
            ? Math.min(100, Math.max(0, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100)))
            : 0;

    return {
        durationMinutes,
        secondsLeft,
        isRunning,
        isCompleted,
        pauseVideoOnEnd,
        progressPercent,
        start,
        pause,
        reset,
        selectMinutes,
        togglePauseVideoOnEnd,
    };
}
