import type { StudySession } from '../db/db';
import { localDateKey, toDateString } from './date';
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

export interface LocalDaySlice {
    date: string;
    seconds: number;
}

/**
 * Split a session's focusedDurationSeconds across local calendar days
 * proportionally when startTime and endTime cross local midnight.
 */
export function splitSessionByLocalDay(
    session: Pick<StudySession, 'startTime' | 'endTime' | 'focusedDurationSeconds'>,
): LocalDaySlice[] {
    const focused = Math.max(0, session.focusedDurationSeconds);
    if (focused <= 0) return [];

    const startMs = Date.parse(session.startTime);
    const endMs = Date.parse(session.endTime);

    if (Number.isNaN(startMs)) {
        const fallbackKey = localDateKey(session.endTime);
        return fallbackKey ? [{ date: fallbackKey, seconds: focused }] : [];
    }

    const startKey = toDateString(new Date(startMs));
    if (Number.isNaN(endMs) || endMs <= startMs) {
        return [{ date: startKey, seconds: focused }];
    }

    const endKey = toDateString(new Date(endMs));
    if (startKey === endKey) {
        return [{ date: startKey, seconds: focused }];
    }

    const totalSpanMs = endMs - startMs;
    const rawSlices: LocalDaySlice[] = [];
    let cursorMs = startMs;

    while (cursorMs < endMs) {
        const cursorDate = new Date(cursorMs);
        const dayKey = toDateString(cursorDate);
        const nextMidnightMs = new Date(
            cursorDate.getFullYear(),
            cursorDate.getMonth(),
            cursorDate.getDate() + 1,
            0,
            0,
            0,
            0,
        ).getTime();

        const segmentEndMs =
            nextMidnightMs > cursorMs ? Math.min(endMs, nextMidnightMs) : endMs;
        const ratio = (segmentEndMs - cursorMs) / totalSpanMs;
        rawSlices.push({ date: dayKey, seconds: focused * ratio });
        cursorMs = segmentEndMs;
    }

    if (Number.isInteger(focused) && rawSlices.length > 1) {
        const floors = rawSlices.map((slice) => Math.floor(slice.seconds));
        let remainder = focused - floors.reduce((sum, val) => sum + val, 0);
        const ranked = rawSlices
            .map((slice, idx) => ({ idx, frac: slice.seconds - (floors[idx] ?? 0) }))
            .sort((a, b) => b.frac - a.frac);
        for (let i = 0; i < ranked.length && remainder > 0; i++) {
            const targetIdx = ranked[i]?.idx;
            if (targetIdx !== undefined) {
                floors[targetIdx] = (floors[targetIdx] ?? 0) + 1;
                remainder -= 1;
            }
        }
        return rawSlices.map((slice, idx) => ({
            date: slice.date,
            seconds: floors[idx] ?? 0,
        }));
    }

    return rawSlices;
}

/**
 * Aggregate focused study seconds keyed by local YYYY-MM-DD date.
 */
export function bucketSessionsByLocalDay(
    sessions: Pick<StudySession, 'startTime' | 'endTime' | 'focusedDurationSeconds'>[],
): Map<string, number> {
    const dayMap = new Map<string, number>();
    for (const session of sessions) {
        for (const slice of splitSessionByLocalDay(session)) {
            if (slice.seconds <= 0) continue;
            dayMap.set(slice.date, (dayMap.get(slice.date) ?? 0) + slice.seconds);
        }
    }
    return dayMap;
}

export function computeCurrentStreak(
    sessions: Pick<StudySession, 'startTime' | 'endTime' | 'focusedDurationSeconds'>[],
    referenceDate: Date = new Date(),
): number {
    const dayMap = bucketSessionsByLocalDay(sessions);
    let currentStreak = 0;
    const cursor = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate(),
        12,
        0,
        0,
        0,
    );

    if ((dayMap.get(toDateString(cursor)) ?? 0) <= 0) {
        cursor.setDate(cursor.getDate() - 1);
    }

    while ((dayMap.get(toDateString(cursor)) ?? 0) > 0) {
        currentStreak += 1;
        cursor.setDate(cursor.getDate() - 1);
    }

    return currentStreak;
}

export function computeTodayFocusedSeconds(
    sessions: Pick<StudySession, 'startTime' | 'endTime' | 'focusedDurationSeconds'>[],
    referenceDate: Date = new Date(),
): number {
    const dayMap = bucketSessionsByLocalDay(sessions);
    return dayMap.get(toDateString(referenceDate)) ?? 0;
}
