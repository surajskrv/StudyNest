import { toDateString } from '../utils/date';
import { sanitizeStoredVideoTag } from '../utils/subjectTags';

type SubjectTag = string;

export interface VideoWatchEntry {
    video_id: string;
    video_name: string;
    subject: SubjectTag;
    watched_seconds: number;
    watched_date: string; // YYYY-MM-DD
}

const MAX_DAILY_SECONDS = 24 * 60 * 60;

export function isSubjectTag(value: string | null | undefined): value is SubjectTag {
    return sanitizeStoredVideoTag(value) !== null;
}

export function clampVideoWatchEntry(
    entry: VideoWatchEntry,
    referenceDate: Date = new Date(),
): VideoWatchEntry {
    const todayStr = toDateString(referenceDate);
    const tomorrow = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate() + 1,
        12,
        0,
        0,
        0,
    );
    const tomorrowStr = toDateString(tomorrow);

    const safeDate =
        /^\d{4}-\d{2}-\d{2}$/.test(entry.watched_date) && entry.watched_date <= tomorrowStr
            ? entry.watched_date
            : todayStr;

    const rawSeconds = Number.isFinite(entry.watched_seconds) ? entry.watched_seconds : 0;
    const watched_seconds = Math.max(0, Math.min(MAX_DAILY_SECONDS, Math.floor(rawSeconds)));

    return {
        ...entry,
        watched_date: safeDate,
        watched_seconds,
    };
}

export function isValidVideoWatchEntry(entry: Partial<VideoWatchEntry>): entry is VideoWatchEntry {
    return (
        typeof entry.video_id === 'string' &&
        entry.video_id.length > 0 &&
        typeof entry.video_name === 'string' &&
        entry.video_name.length > 0 &&
        isSubjectTag(entry.subject) &&
        typeof entry.watched_seconds === 'number' &&
        Number.isFinite(entry.watched_seconds) &&
        entry.watched_seconds >= 0 &&
        typeof entry.watched_date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(entry.watched_date)
    );
}
