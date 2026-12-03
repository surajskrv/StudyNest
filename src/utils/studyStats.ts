import type { StudySession } from '../db/db';
import { today } from './date';
import { safeGetStorage, safeSetStorage } from './storage';

export const DAILY_GOAL_MINUTES_STORAGE_KEY = 'studynest_daily_goal_minutes';
export const DAILY_GOAL_CHANGED_EVENT = 'studynest:daily-goal-changed';
export const DAILY_GOAL_OPTIONS = [0, 30, 60, 90, 120] as const;
const DEFAULT_DAILY_GOAL_MINUTES = 60;

export function getDailyGoalMinutes(): number {
    const raw = safeGetStorage(DAILY_GOAL_MINUTES_STORAGE_KEY);
    if (raw === null) return DEFAULT_DAILY_GOAL_MINUTES;
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed) || parsed < 0) return DEFAULT_DAILY_GOAL_MINUTES;
    return parsed;
}

export function setDailyGoalMinutes(minutes: number): void {
    const clamped = Math.max(0, Math.round(minutes));
    safeSetStorage(DAILY_GOAL_MINUTES_STORAGE_KEY, String(clamped));
    window.dispatchEvent(new CustomEvent(DAILY_GOAL_CHANGED_EVENT, { detail: clamped }));
}

export function computeCurrentStreak(sessions: StudySession[]): number {
    const daySet = new Set(sessions.map((s) => s.startTime.slice(0, 10)));
    let currentStreak = 0;
    const cursor = new Date();
    if (!daySet.has(cursor.toISOString().slice(0, 10))) {
        cursor.setDate(cursor.getDate() - 1);
    }
    while (daySet.has(cursor.toISOString().slice(0, 10))) {
        currentStreak += 1;
        cursor.setDate(cursor.getDate() - 1);
    }
    return currentStreak;
}

export function computeTodayFocusedSeconds(sessions: StudySession[]): number {
    const todayKey = today();
    const isoTodayKey = new Date().toISOString().slice(0, 10);
    return sessions
        .filter((s) => {
            const key = s.startTime.slice(0, 10);
            return key === todayKey || key === isoTodayKey;
        })
        .reduce((sum, s) => sum + s.focusedDurationSeconds, 0);
}
