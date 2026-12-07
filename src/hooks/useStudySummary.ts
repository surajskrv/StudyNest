import { useState, useEffect, useCallback, useRef } from 'react';
import { getDailyStats, SESSION_SAVED_EVENT } from '../db/db';
import { selectDailyStudySummary } from '../db/dailyStats';
import { subscribeCrossTabDbChange } from '../services/crossTab';
import { toDateString } from '../utils/date';
import {
    DAILY_GOAL_CHANGED_EVENT,
    getDailyGoalMinutes,
} from '../utils/studyStats';

const SUMMARY_WINDOW_DAYS = 400;
const FOCUS_REFRESH_THROTTLE_MS = 60_000;

function getSummaryCutoffDate(): string {
    const d = new Date();
    d.setDate(d.getDate() - SUMMARY_WINDOW_DAYS);
    return toDateString(d);
}

export function useStudySummary() {
    const [currentStreak, setCurrentStreak] = useState(0);
    const [todaySeconds, setTodaySeconds] = useState(0);
    const [dailyGoalMinutes, setDailyGoalMinutesState] = useState<number>(() =>
        getDailyGoalMinutes(),
    );
    const lastLoadedAtRef = useRef<number>(0);

    const refreshSummary = useCallback(async () => {
        try {
            const stats = await getDailyStats(getSummaryCutoffDate());
            const summary = selectDailyStudySummary(stats);
            lastLoadedAtRef.current = Date.now();
            setCurrentStreak(summary.currentStreak);
            setTodaySeconds(summary.todaySeconds);
        } catch {
            // Non-blocking summary read
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        void getDailyStats(getSummaryCutoffDate())
            .then((stats) => {
                if (cancelled) return;
                const summary = selectDailyStudySummary(stats);
                lastLoadedAtRef.current = Date.now();
                setCurrentStreak(summary.currentStreak);
                setTodaySeconds(summary.todaySeconds);
            })
            .catch(() => {
                // Non-blocking summary read
            });
        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        const handleGoalChanged = () => {
            setDailyGoalMinutesState(getDailyGoalMinutes());
        };
        const handleSessionSaved = () => {
            void refreshSummary();
        };
        const handleFocus = () => {
            if (Date.now() - lastLoadedAtRef.current >= FOCUS_REFRESH_THROTTLE_MS) {
                void refreshSummary();
            }
        };
        const unsubCrossTab = subscribeCrossTabDbChange((topic) => {
            if (topic === 'sessions' || topic === 'backup') {
                void refreshSummary();
            }
        });

        window.addEventListener(DAILY_GOAL_CHANGED_EVENT, handleGoalChanged);
        window.addEventListener(SESSION_SAVED_EVENT, handleSessionSaved);
        window.addEventListener('focus', handleFocus);
        return () => {
            unsubCrossTab();
            window.removeEventListener(DAILY_GOAL_CHANGED_EVENT, handleGoalChanged);
            window.removeEventListener(SESSION_SAVED_EVENT, handleSessionSaved);
            window.removeEventListener('focus', handleFocus);
        };
    }, [refreshSummary]);

    return {
        currentStreak,
        todaySeconds,
        dailyGoalMinutes,
    };
}
