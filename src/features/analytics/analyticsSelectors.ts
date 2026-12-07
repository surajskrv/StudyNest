import type { DailyStat, Playlist, StudySession, Video } from '../../db/db';
import { localDateKey, toDateString } from '../../utils/date';
import { formatDurationHuman } from '../../utils/duration';
import { safeGetStorage, safeSetStorage } from '../../utils/storage';
import { splitSessionByLocalDay } from '../../utils/studyStats';

export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

export const ANALYTICS_RANGE_STORAGE_KEY = 'studynest_analytics_range';

const VALID_RANGES: ReadonlySet<string> = new Set<AnalyticsRange>(['7d', '30d', '90d', 'all']);

export function loadAnalyticsRange(): AnalyticsRange {
    const raw = safeGetStorage(ANALYTICS_RANGE_STORAGE_KEY);
    return raw && VALID_RANGES.has(raw) ? (raw as AnalyticsRange) : '30d';
}

export function saveAnalyticsRange(range: AnalyticsRange): void {
    safeSetStorage(ANALYTICS_RANGE_STORAGE_KEY, range);
}

export interface DeltaSummary {
    current: number;
    previous: number;
    diff: number;
    percentChange: number | null; // null when previous === 0
}

export interface SubjectBreakdownItem {
    key: string;
    label: string;
    color: string;
    seconds: number;
    percent: number;
}

export interface DailyGoalDayItem {
    date: string;
    seconds: number;
    met: boolean;
}

export interface PlaylistCompletionItem {
    id: string;
    title: string;
    watchedCount: number;
    totalCount: number;
    percent: number;
    remainingSeconds: number;
    estimatedFinishLabel: string;
}

export interface AnalyticsSnapshot {
    totalSeconds: number;
    activeDays: number;
    sessionCount: number;
    currentStreak: number;
    weekSummary: {
        totalSeconds: number;
        activeDays: number;
        playlistsProgressed: number;
        longestSessionSeconds: number;
        text: string;
    };
    weekOverWeek: {
        seconds: DeltaSummary;
        activeDays: DeltaSummary;
        sessions: DeltaSummary;
    };
    subjectBreakdown: SubjectBreakdownItem[];
    hourlySeconds: number[]; // length 24
    bestStudyWindowLabel: string;
    dailyGoalHistory: {
        daysMet: number;
        totalDays: number;
        goalMinutes: number;
        days: DailyGoalDayItem[];
    };
    playlistCompletions: PlaylistCompletionItem[];
    heatmapDays: { date: string; totalMinutes: number }[];
}

const SUBJECT_META: Record<string, { label: string; color: string }> = {
    physics: { label: 'Physics', color: '#6366f1' },
    chemistry: { label: 'Chemistry', color: '#10b981' },
    maths: { label: 'Mathematics', color: '#f59e0b' },
    custom: { label: 'Custom', color: '#f65ca4' },
    untagged: { label: 'Untagged', color: '#64748b' },
};

function makeLocalNoon(d: Date): Date {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0, 0);
}

function addLocalDays(baseNoon: Date, deltaDays: number): Date {
    const d = new Date(baseNoon);
    d.setDate(d.getDate() + deltaDays);
    return d;
}

/**
 * Returns local Monday of the week containing `referenceDate`.
 */
export function getLocalWeekStart(referenceDate: Date): Date {
    const noon = makeLocalNoon(referenceDate);
    const day = noon.getDay(); // 0=Sun..6=Sat
    const diffToMonday = day === 0 ? -6 : 1 - day;
    return addLocalDays(noon, diffToMonday);
}

export function computeDeltaSummary(current: number, previous: number): DeltaSummary {
    const diff = current - previous;
    const percentChange =
        previous > 0 ? Math.round((diff / previous) * 100) : null;
    return { current, previous, diff, percentChange };
}

export function formatHourLabel(hour24: number): string {
    const h = ((hour24 % 24) + 24) % 24;
    if (h === 0) return '12 am';
    if (h < 12) return `${h} am`;
    if (h === 12) return '12 pm';
    return `${h - 12} pm`;
}

export function formatBestHourInsight(hourlySeconds: number[]): string {
    let bestStart = 0;
    let bestSum = -1;
    for (let h = 0; h < 24; h++) {
        const pairSum = (hourlySeconds[h] ?? 0) + (hourlySeconds[(h + 1) % 24] ?? 0);
        if (pairSum > bestSum) {
            bestSum = pairSum;
            bestStart = h;
        }
    }
    if (bestSum <= 0) return '';
    const endHour = (bestStart + 2) % 24;
    const startPeriod = bestStart < 12 ? 'am' : 'pm';
    const endPeriod = endHour < 12 ? 'am' : 'pm';
    const startNum = bestStart % 12 === 0 ? 12 : bestStart % 12;
    const endNum = endHour % 12 === 0 ? 12 : endHour % 12;

    if (startPeriod === endPeriod) {
        return `You focus best between ${startNum} and ${endNum} ${endPeriod}.`;
    }
    return `You focus best between ${startNum} ${startPeriod} and ${endNum} ${endPeriod}.`;
}

export function formatDurationCompact(seconds: number): string {
    if (seconds <= 0) return '0m';
    return formatDurationHuman(Math.round(seconds));
}

function finalizeAnalyticsSnapshot(params: {
    todayNoon: Date;
    todayKey: string;
    rangeDaysCount: number | null;
    dailyGoalMinutes: number;
    videos: Video[];
    playlists: Playlist[];
    allTimeDaySeconds: Map<string, number>;
    rangeDaySeconds: Map<string, number>;
    subjectTotals: Record<string, number>;
    hourlySeconds: number[];
    rangeTotalSeconds: number;
    rangeSessionCount: number;
    last14TotalSeconds: number;
    thisWeekSeconds: number;
    thisWeekSessionCount: number;
    thisWeekDays: Set<string>;
    thisWeekPlaylists: Set<string>;
    thisWeekLongestSession: number;
    lastWeekSeconds: number;
    lastWeekSessionCount: number;
    lastWeekDays: Set<string>;
}): AnalyticsSnapshot {
    const {
        todayNoon,
        todayKey,
        rangeDaysCount,
        dailyGoalMinutes,
        videos,
        playlists,
        allTimeDaySeconds,
        rangeDaySeconds,
        subjectTotals,
        hourlySeconds,
        rangeTotalSeconds,
        rangeSessionCount,
        last14TotalSeconds,
        thisWeekSeconds,
        thisWeekSessionCount,
        thisWeekDays,
        thisWeekPlaylists,
        thisWeekLongestSession,
        lastWeekSeconds,
        lastWeekSessionCount,
        lastWeekDays,
    } = params;

    const videosByPlaylist = new Map<string, Video[]>();
    for (const v of videos) {
        if (v.playlistId) {
            const list = videosByPlaylist.get(v.playlistId);
            if (list) list.push(v);
            else videosByPlaylist.set(v.playlistId, [v]);
        }
    }

    // Current streak from allTimeDaySeconds
    let currentStreak = 0;
    const streakCursor = new Date(todayNoon);
    if ((allTimeDaySeconds.get(toDateString(streakCursor)) ?? 0) <= 0) {
        streakCursor.setDate(streakCursor.getDate() - 1);
    }
    while ((allTimeDaySeconds.get(toDateString(streakCursor)) ?? 0) > 0) {
        currentStreak += 1;
        streakCursor.setDate(streakCursor.getDate() - 1);
    }

    const heatmapDays = Array.from(allTimeDaySeconds.entries())
        .map(([date, secs]) => ({ date, totalMinutes: Math.round(secs / 60) }))
        .sort((a, b) => a.date.localeCompare(b.date));

    const subjectBreakdown: SubjectBreakdownItem[] = Object.entries(subjectTotals)
        .map(([key, seconds]) => ({
            key,
            label: SUBJECT_META[key]?.label ?? key,
            color: SUBJECT_META[key]?.color ?? '#64748b',
            seconds,
            percent: rangeTotalSeconds > 0 ? Math.round((seconds / rangeTotalSeconds) * 100) : 0,
        }))
        .sort((a, b) => b.seconds - a.seconds);

    const goalThresholdSec = Math.max(0, dailyGoalMinutes) * 60;
    let goalDaysSpan = rangeDaysCount ?? 30;
    if (rangeDaysCount === null && heatmapDays.length > 0) {
        const firstKey = heatmapDays[0]?.date ?? todayKey;
        const firstMs = Date.parse(`${firstKey}T12:00:00`);
        const todayMs = todayNoon.getTime();
        if (!Number.isNaN(firstMs)) {
            const diffDays = Math.max(1, Math.round((todayMs - firstMs) / (24 * 60 * 60 * 1000)) + 1);
            goalDaysSpan = Math.min(90, diffDays);
        }
    }

    const goalDays: DailyGoalDayItem[] = [];
    let daysMet = 0;
    for (let offset = goalDaysSpan - 1; offset >= 0; offset--) {
        const dKey = toDateString(addLocalDays(todayNoon, -offset));
        const secs = allTimeDaySeconds.get(dKey) ?? 0;
        const met = goalThresholdSec > 0 && secs >= goalThresholdSec;
        if (met) daysMet += 1;
        goalDays.push({ date: dKey, seconds: secs, met });
    }

    const avgDailySeconds = last14TotalSeconds / 14;
    const playlistCompletions: PlaylistCompletionItem[] = playlists.map((pl) => {
        const plVideos = videosByPlaylist.get(pl.id) ?? [];
        const totalCount = plVideos.length;
        const watchedCount = pl.watched
            ? totalCount
            : plVideos.filter((v) => v.watched).length;
        const percent = totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0;
        const remainingSeconds = pl.watched
            ? 0
            : plVideos.reduce((sum, v) => (v.watched ? sum : sum + (v.durationSeconds || 0)), 0);

        let estimatedFinishLabel = 'Not enough data yet';
        if (pl.watched || (totalCount > 0 && watchedCount >= totalCount)) {
            estimatedFinishLabel = 'Completed';
        } else if (remainingSeconds > 0 && avgDailySeconds >= 60) {
            const daysNeeded = Math.ceil(remainingSeconds / avgDailySeconds);
            if (daysNeeded <= 365 * 5) {
                const finishDate = addLocalDays(todayNoon, daysNeeded);
                estimatedFinishLabel = `Est. finish ${finishDate.toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year:
                        finishDate.getFullYear() !== todayNoon.getFullYear()
                            ? 'numeric'
                            : undefined,
                })}`;
            }
        }

        return {
            id: pl.id,
            title: pl.title,
            watchedCount,
            totalCount,
            percent,
            remainingSeconds,
            estimatedFinishLabel,
        };
    });

    const dayWord = thisWeekDays.size === 1 ? 'day' : 'days';
    const plWord = thisWeekPlaylists.size === 1 ? 'playlist' : 'playlists';
    const weekSummaryText =
        thisWeekSeconds > 0
            ? `This week: ${formatDurationCompact(thisWeekSeconds)} across ${thisWeekDays.size} ${dayWord}, ${thisWeekPlaylists.size} ${plWord} progressed, longest session ${formatDurationCompact(thisWeekLongestSession)}.`
            : 'This week: No study sessions logged yet. Start a lecture to build your weekly momentum.';

    return {
        totalSeconds: rangeTotalSeconds,
        activeDays: rangeDaySeconds.size,
        sessionCount: rangeSessionCount,
        currentStreak,
        weekSummary: {
            totalSeconds: thisWeekSeconds,
            activeDays: thisWeekDays.size,
            playlistsProgressed: thisWeekPlaylists.size,
            longestSessionSeconds: thisWeekLongestSession,
            text: weekSummaryText,
        },
        weekOverWeek: {
            seconds: computeDeltaSummary(thisWeekSeconds, lastWeekSeconds),
            activeDays: computeDeltaSummary(thisWeekDays.size, lastWeekDays.size),
            sessions: computeDeltaSummary(thisWeekSessionCount, lastWeekSessionCount),
        },
        subjectBreakdown,
        hourlySeconds,
        bestStudyWindowLabel: formatBestHourInsight(hourlySeconds),
        dailyGoalHistory: {
            daysMet,
            totalDays: goalDays.length,
            goalMinutes: dailyGoalMinutes,
            days: goalDays,
        },
        playlistCompletions,
        heatmapDays,
    };
}

/**
 * Computes analytics snapshot directly from pre-aggregated `dailyStats` rows (O(days) instead of O(sessions)).
 */
export function selectAnalyticsFromDailyStats({
    dailyStats,
    videos,
    playlists,
    range,
    dailyGoalMinutes,
    referenceDate = new Date(),
}: {
    dailyStats: DailyStat[];
    videos: Video[];
    playlists: Playlist[];
    range: AnalyticsRange;
    dailyGoalMinutes: number;
    referenceDate?: Date;
}): AnalyticsSnapshot {
    const todayNoon = makeLocalNoon(referenceDate);
    const todayKey = toDateString(todayNoon);

    const thisWeekStartNoon = getLocalWeekStart(todayNoon);
    const thisWeekStartKey = toDateString(thisWeekStartNoon);
    const lastWeekStartKey = toDateString(addLocalDays(thisWeekStartNoon, -7));
    const lastWeekEndKey = toDateString(addLocalDays(thisWeekStartNoon, -1));
    const recent14StartKey = toDateString(addLocalDays(todayNoon, -13));

    const rangeDaysCount =
        range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : null;
    const rangeStartKey =
        rangeDaysCount !== null
            ? toDateString(addLocalDays(todayNoon, -(rangeDaysCount - 1)))
            : null;

    const allTimeDaySeconds = new Map<string, number>();
    const rangeDaySeconds = new Map<string, number>();
    const subjectTotals: Record<string, number> = {};
    const hourlySeconds = new Array<number>(24).fill(0);

    let rangeTotalSeconds = 0;
    let rangeSessionCount = 0;
    let last14TotalSeconds = 0;

    let thisWeekSeconds = 0;
    let thisWeekSessionCount = 0;
    const thisWeekDays = new Set<string>();
    const thisWeekPlaylists = new Set<string>();
    let thisWeekLongestSession = 0;

    let lastWeekSeconds = 0;
    let lastWeekSessionCount = 0;
    const lastWeekDays = new Set<string>();

    for (const stat of dailyStats) {
        const secs = Math.max(0, stat.focusedSeconds);
        const sessionsOnDay = Math.max(0, stat.sessionCount);

        for (let h = 0; h < 24; h++) {
            hourlySeconds[h] = (hourlySeconds[h] ?? 0) + Math.max(0, stat.hourly[h] ?? 0);
        }

        if (secs > 0) {
            allTimeDaySeconds.set(stat.date, (allTimeDaySeconds.get(stat.date) ?? 0) + secs);
        }

        if (stat.date >= recent14StartKey && stat.date <= todayKey) {
            last14TotalSeconds += secs;
        }

        if (rangeStartKey === null || (stat.date >= rangeStartKey && stat.date <= todayKey)) {
            rangeTotalSeconds += secs;
            rangeSessionCount += sessionsOnDay;
            if (secs > 0) {
                rangeDaySeconds.set(stat.date, (rangeDaySeconds.get(stat.date) ?? 0) + secs);
            }
            for (const [subj, val] of Object.entries(stat.bySubject ?? {})) {
                subjectTotals[subj] = (subjectTotals[subj] ?? 0) + Math.max(0, val);
            }
        }

        if (stat.date >= thisWeekStartKey && stat.date <= todayKey && secs > 0) {
            thisWeekSeconds += secs;
            thisWeekSessionCount += sessionsOnDay;
            thisWeekDays.add(stat.date);
            for (const plId of stat.playlistIds ?? []) {
                thisWeekPlaylists.add(plId);
            }
            thisWeekLongestSession = Math.max(
                thisWeekLongestSession,
                stat.longestSessionSeconds ?? 0,
            );
        } else if (stat.date >= lastWeekStartKey && stat.date <= lastWeekEndKey && secs > 0) {
            lastWeekSeconds += secs;
            lastWeekSessionCount += sessionsOnDay;
            lastWeekDays.add(stat.date);
        }
    }

    return finalizeAnalyticsSnapshot({
        todayNoon,
        todayKey,
        rangeDaysCount,
        dailyGoalMinutes,
        videos,
        playlists,
        allTimeDaySeconds,
        rangeDaySeconds,
        subjectTotals,
        hourlySeconds,
        rangeTotalSeconds,
        rangeSessionCount,
        last14TotalSeconds,
        thisWeekSeconds,
        thisWeekSessionCount,
        thisWeekDays,
        thisWeekPlaylists,
        thisWeekLongestSession,
        lastWeekSeconds,
        lastWeekSessionCount,
        lastWeekDays,
    });
}

/**
 * Single-pass analytics computation over raw sessions, videos, and playlists.
 */
export function selectAnalyticsSnapshot({
    sessions,
    videos,
    playlists,
    range,
    dailyGoalMinutes,
    referenceDate = new Date(),
}: {
    sessions: StudySession[];
    videos: Video[];
    playlists: Playlist[];
    range: AnalyticsRange;
    dailyGoalMinutes: number;
    referenceDate?: Date;
}): AnalyticsSnapshot {
    const todayNoon = makeLocalNoon(referenceDate);
    const todayKey = toDateString(todayNoon);

    const thisWeekStartNoon = getLocalWeekStart(todayNoon);
    const thisWeekStartKey = toDateString(thisWeekStartNoon);
    const lastWeekStartKey = toDateString(addLocalDays(thisWeekStartNoon, -7));
    const lastWeekEndKey = toDateString(addLocalDays(thisWeekStartNoon, -1));
    const recent14StartKey = toDateString(addLocalDays(todayNoon, -13));

    const rangeDaysCount =
        range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : null;
    const rangeStartKey =
        rangeDaysCount !== null
            ? toDateString(addLocalDays(todayNoon, -(rangeDaysCount - 1)))
            : null;

    const videoMap = new Map<string, Video>();
    for (const v of videos) {
        videoMap.set(v.id, v);
    }

    const allTimeDaySeconds = new Map<string, number>();
    const rangeDaySeconds = new Map<string, number>();
    const subjectTotals: Record<string, number> = {};
    const hourlySeconds = new Array<number>(24).fill(0);

    let rangeTotalSeconds = 0;
    let rangeSessionCount = 0;
    let last14TotalSeconds = 0;

    let thisWeekSeconds = 0;
    let thisWeekSessionCount = 0;
    const thisWeekDays = new Set<string>();
    const thisWeekPlaylists = new Set<string>();
    let thisWeekLongestSession = 0;

    let lastWeekSeconds = 0;
    let lastWeekSessionCount = 0;
    const lastWeekDays = new Set<string>();

    // Single pass over all sessions
    for (const session of sessions) {
        const focused = Math.max(0, session.focusedDurationSeconds);
        const startDate = new Date(session.startTime);
        const startHour = Number.isNaN(startDate.getTime()) ? null : startDate.getHours();
        const startKey = localDateKey(session.startTime);

        if (startHour !== null && focused > 0) {
            hourlySeconds[startHour] = (hourlySeconds[startHour] ?? 0) + focused;
        }

        const slices = splitSessionByLocalDay(session);
        let touchesRange = false;
        let touchesThisWeek = false;
        let touchesLastWeek = false;

        for (const slice of slices) {
            if (slice.seconds <= 0) continue;

            allTimeDaySeconds.set(
                slice.date,
                (allTimeDaySeconds.get(slice.date) ?? 0) + slice.seconds,
            );

            if (slice.date >= recent14StartKey && slice.date <= todayKey) {
                last14TotalSeconds += slice.seconds;
            }

            if (rangeStartKey === null || (slice.date >= rangeStartKey && slice.date <= todayKey)) {
                rangeTotalSeconds += slice.seconds;
                rangeDaySeconds.set(
                    slice.date,
                    (rangeDaySeconds.get(slice.date) ?? 0) + slice.seconds,
                );
                const tag = videoMap.get(session.videoId)?.tag ?? 'untagged';
                subjectTotals[tag] = (subjectTotals[tag] ?? 0) + slice.seconds;
                touchesRange = true;
            }

            if (slice.date >= thisWeekStartKey && slice.date <= todayKey) {
                thisWeekSeconds += slice.seconds;
                thisWeekDays.add(slice.date);
                touchesThisWeek = true;
            } else if (slice.date >= lastWeekStartKey && slice.date <= lastWeekEndKey) {
                lastWeekSeconds += slice.seconds;
                lastWeekDays.add(slice.date);
                touchesLastWeek = true;
            }
        }

        if (touchesRange || (rangeStartKey === null && startKey !== '')) {
            rangeSessionCount += 1;
        }
        if (touchesThisWeek) {
            thisWeekSessionCount += 1;
            const vid = videoMap.get(session.videoId);
            if (vid?.playlistId) thisWeekPlaylists.add(vid.playlistId);
            if (focused > thisWeekLongestSession) thisWeekLongestSession = focused;
        }
        if (touchesLastWeek) {
            lastWeekSessionCount += 1;
        }
    }

    return finalizeAnalyticsSnapshot({
        todayNoon,
        todayKey,
        rangeDaysCount,
        dailyGoalMinutes,
        videos,
        playlists,
        allTimeDaySeconds,
        rangeDaySeconds,
        subjectTotals,
        hourlySeconds,
        rangeTotalSeconds,
        rangeSessionCount,
        last14TotalSeconds,
        thisWeekSeconds,
        thisWeekSessionCount,
        thisWeekDays,
        thisWeekPlaylists,
        thisWeekLongestSession,
        lastWeekSeconds,
        lastWeekSessionCount,
        lastWeekDays,
    });
}
