import { useState, useEffect, useCallback } from 'react';
import { getStudySessions } from '../db/db';
import {
    computeCurrentStreak,
    computeTodayFocusedSeconds,
    DAILY_GOAL_CHANGED_EVENT,
    getDailyGoalMinutes,
} from '../utils/studyStats';

export function useStudySummary(refreshKey?: string) {
    const [currentStreak, setCurrentStreak] = useState(0);
    const [todaySeconds, setTodaySeconds] = useState(0);
    const [dailyGoalMinutes, setDailyGoalMinutesState] = useState<number>(() =>
        getDailyGoalMinutes(),
    );

    const refreshSummary = useCallback(async () => {
        try {
            const sessions = await getStudySessions();
            setCurrentStreak(computeCurrentStreak(sessions));
            setTodaySeconds(Math.max(0, Math.round(computeTodayFocusedSeconds(sessions))));
        } catch {
            // Non-blocking summary read
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        void getStudySessions()
            .then((sessions) => {
                if (cancelled) return;
                setCurrentStreak(computeCurrentStreak(sessions));
                setTodaySeconds(Math.max(0, Math.round(computeTodayFocusedSeconds(sessions))));
            })
            .catch(() => {
                // Non-blocking summary read
            });
        return () => {
            cancelled = true;
        };
    }, [refreshKey]);

    useEffect(() => {
        const handleGoalChanged = () => {
            setDailyGoalMinutesState(getDailyGoalMinutes());
        };
        const handleFocus = () => {
            void refreshSummary();
        };
        window.addEventListener(DAILY_GOAL_CHANGED_EVENT, handleGoalChanged);
        window.addEventListener('focus', handleFocus);
        return () => {
            window.removeEventListener(DAILY_GOAL_CHANGED_EVENT, handleGoalChanged);
            window.removeEventListener('focus', handleFocus);
        };
    }, [refreshSummary]);

    return {
        currentStreak,
        todaySeconds,
        dailyGoalMinutes,
    };
}
