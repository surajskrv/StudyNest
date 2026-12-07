import type { StudySession, Video } from './db';
import { localDateKey, toDateString } from '../utils/date';
import { splitSessionByLocalDay } from '../utils/studyStats';

export interface DailyStat {
    date: string; // local YYYY-MM-DD (primary key)
    focusedSeconds: number;
    sessionCount: number;
    hourly: number[]; // length 24
    bySubject: Record<string, number>;
    playlistIds?: string[];
    longestSessionSeconds?: number;
}

export interface SessionVideoMeta {
    tag: string | null;
    playlistId: string | null;
}

function emptyHourly(): number[] {
    return new Array<number>(24).fill(0);
}

export function createEmptyDailyStat(date: string): DailyStat {
    return {
        date,
        focusedSeconds: 0,
        sessionCount: 0,
        hourly: emptyHourly(),
        bySubject: {},
        playlistIds: [],
        longestSessionSeconds: 0,
    };
}

function cloneStat(stat: DailyStat): DailyStat {
    const hourly = emptyHourly();
    for (let i = 0; i < 24; i++) {
        hourly[i] = Math.max(0, stat.hourly[i] ?? 0);
    }
    return {
        date: stat.date,
        focusedSeconds: Math.max(0, stat.focusedSeconds),
        sessionCount: Math.max(0, stat.sessionCount),
        hourly,
        bySubject: { ...stat.bySubject },
        playlistIds: [...(stat.playlistIds ?? [])],
        longestSessionSeconds: Math.max(0, stat.longestSessionSeconds ?? 0),
    };
}

/**
 * Applies (+1) or subtracts (-1) a single session's contribution into a date-keyed DailyStat map.
 * Used identically for both full backfill/rebuild and incremental updates.
 */
export function applySessionToDailyStatMap(
    map: Map<string, DailyStat>,
    session: Pick<StudySession, 'videoId' | 'startTime' | 'endTime' | 'focusedDurationSeconds'>,
    meta: SessionVideoMeta | undefined,
    sign: 1 | -1,
): Set<string> {
    const touchedDates = new Set<string>();
    const focused = Math.max(0, session.focusedDurationSeconds);
    const startDate = new Date(session.startTime);
    const startHour = Number.isNaN(startDate.getTime()) ? null : startDate.getHours();
    const startKey = localDateKey(session.startTime);
    const subjectKey = meta?.tag ?? 'untagged';

    const slices = splitSessionByLocalDay(session);
    for (let i = 0; i < slices.length; i++) {
        const slice = slices[i];
        if (!slice || slice.seconds <= 0) continue;

        const existing = map.get(slice.date);
        const stat = existing ? cloneStat(existing) : createEmptyDailyStat(slice.date);

        stat.focusedSeconds = Math.max(0, stat.focusedSeconds + sign * slice.seconds);
        stat.sessionCount = Math.max(0, stat.sessionCount + sign);

        const prevSubject = stat.bySubject[subjectKey] ?? 0;
        const nextSubject = prevSubject + sign * slice.seconds;
        if (nextSubject <= 0.0001) {
            delete stat.bySubject[subjectKey];
        } else {
            stat.bySubject[subjectKey] = nextSubject;
        }

        // Attribute session hours to its startTime hour on the start day (matches analyticsSelectors)
        if (i === 0 && startHour !== null && focused > 0) {
            stat.hourly[startHour] = Math.max(0, (stat.hourly[startHour] ?? 0) + sign * focused);
        }

        if (sign === 1) {
            if (meta?.playlistId) {
                const set = new Set(stat.playlistIds ?? []);
                set.add(meta.playlistId);
                stat.playlistIds = Array.from(set);
            }
            stat.longestSessionSeconds = Math.max(stat.longestSessionSeconds ?? 0, focused);
        }

        map.set(slice.date, stat);
        touchedDates.add(slice.date);
    }

    // Edge case: 0-second session in slices — match startKey tracking only when >0s
    if (slices.length === 0 && startKey && focused > 0) {
        const existing = map.get(startKey);
        const stat = existing ? cloneStat(existing) : createEmptyDailyStat(startKey);
        stat.sessionCount = Math.max(0, stat.sessionCount + sign);
        map.set(startKey, stat);
        touchedDates.add(startKey);
    }

    return touchedDates;
}

export function recomputeDailyStats(
    sessions: StudySession[],
    videos: Pick<Video, 'id' | 'tag' | 'playlistId'>[],
): DailyStat[] {
    const videoMeta = new Map<string, SessionVideoMeta>();
    for (const v of videos) {
        videoMeta.set(v.id, { tag: v.tag ?? null, playlistId: v.playlistId ?? null });
    }

    const map = new Map<string, DailyStat>();
    for (const s of sessions) {
        applySessionToDailyStatMap(map, s, videoMeta.get(s.videoId), 1);
    }

    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function selectDailyStudySummary(
    dailyStats: Pick<DailyStat, 'date' | 'focusedSeconds'>[],
    referenceDate: Date = new Date(),
): { currentStreak: number; todaySeconds: number } {
    const dayMap = new Map<string, number>();
    for (const stat of dailyStats) {
        if (stat.focusedSeconds > 0) {
            dayMap.set(stat.date, stat.focusedSeconds);
        }
    }

    const todayKey = toDateString(referenceDate);
    const todaySeconds = Math.max(0, Math.round(dayMap.get(todayKey) ?? 0));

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

    return { currentStreak, todaySeconds };
}
