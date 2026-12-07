import type { Playlist, SessionEvent, StudySession, Video, VideoChapter, VideoNote, VideoTag } from './db';

export const MAX_SANITIZED_SESSION_SECONDS = 24 * 60 * 60; // 24h upper bound for legacy/corrupt rows
export const MAX_VIDEO_DURATION_SECONDS = 7 * 24 * 60 * 60;

const VALID_TAGS = new Set<VideoTag>(['physics', 'chemistry', 'maths', 'custom', null]);
const VALID_EVENT_TYPES = new Set(['play', 'pause', 'focus_lost', 'focus_gained', 'rate_change']);

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function safeFiniteNumber(value: unknown, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function safeNonNegativeInt(value: unknown, fallback = 0, max = Number.MAX_SAFE_INTEGER): number {
    const num = safeFiniteNumber(value, fallback);
    if (num < 0) return 0;
    return Math.min(max, Math.floor(num));
}

function safeIsoString(value: unknown, fallback: string): string {
    if (typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Date.parse(value))) {
        return value;
    }
    return fallback;
}

function sanitizeChapters(raw: unknown): VideoChapter[] | undefined {
    if (!Array.isArray(raw)) return undefined;
    const result: VideoChapter[] = [];
    for (const item of raw) {
        if (!isRecord(item)) continue;
        if (typeof item.title !== 'string') continue;
        const t = safeNonNegativeInt(item.timeSeconds, -1);
        if (t < 0) continue;
        result.push({ title: item.title, timeSeconds: t });
    }
    return result;
}

export function sanitizeVideo(raw: unknown): Video | null {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim()) return null;

    const nowIso = new Date().toISOString();
    const durationSeconds = safeNonNegativeInt(raw.durationSeconds, 0, MAX_VIDEO_DURATION_SECONDS);
    const maxPosition = durationSeconds > 0 ? durationSeconds : MAX_VIDEO_DURATION_SECONDS;
    const rawPos = raw.lastPositionSeconds;
    const lastPositionSeconds =
        rawPos === undefined ? undefined : safeNonNegativeInt(rawPos, 0, maxPosition);

    const tagCandidate = raw.tag as VideoTag;
    const tag: VideoTag = VALID_TAGS.has(tagCandidate) ? tagCandidate : null;

    const rawRate = raw.playbackRate;
    const playbackRate =
        typeof rawRate === 'number' && Number.isFinite(rawRate) && rawRate >= 0.25 && rawRate <= 4
            ? rawRate
            : undefined;

    const chapters = sanitizeChapters(raw.chapters);

    return {
        id: raw.id,
        title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Untitled video',
        channelName: typeof raw.channelName === 'string' ? raw.channelName : '',
        thumbnailUrl: typeof raw.thumbnailUrl === 'string' ? raw.thumbnailUrl : '',
        durationSeconds,
        addedAt: safeIsoString(raw.addedAt, nowIso),
        sourceType: raw.sourceType === 'playlist' ? 'playlist' : 'manual',
        playlistId: typeof raw.playlistId === 'string' && raw.playlistId ? raw.playlistId : null,
        sortOrder: safeFiniteNumber(raw.sortOrder, 0),
        tag,
        favorite: Boolean(raw.favorite),
        watched: Boolean(raw.watched),
        ...(lastPositionSeconds !== undefined ? { lastPositionSeconds } : {}),
        ...(chapters !== undefined ? { chapters } : {}),
        ...(raw.addedBySync !== undefined ? { addedBySync: Boolean(raw.addedBySync) } : {}),
        ...(playbackRate !== undefined ? { playbackRate } : {}),
        ...(typeof raw.lastStudiedAt === 'string' && !Number.isNaN(Date.parse(raw.lastStudiedAt))
            ? { lastStudiedAt: raw.lastStudiedAt }
            : {}),
    };
}

export function sanitizePlaylist(raw: unknown): Playlist | null {
    if (!isRecord(raw) || typeof raw.id !== 'string' || !raw.id.trim()) return null;
    const nowIso = new Date().toISOString();

    const removedVideoIds = Array.isArray(raw.removedVideoIds)
        ? raw.removedVideoIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
        : [];

    const syncIntervalRaw = safeFiniteNumber(raw.syncIntervalMinutes, 360);
    const syncIntervalMinutes = Math.max(15, Math.min(10080, Math.round(syncIntervalRaw)));

    return {
        id: raw.id,
        title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Untitled playlist',
        channelName: typeof raw.channelName === 'string' ? raw.channelName : '',
        thumbnailUrl: typeof raw.thumbnailUrl === 'string' ? raw.thumbnailUrl : '',
        lastSyncedAt: safeIsoString(raw.lastSyncedAt, nowIso),
        autoSync: raw.autoSync !== false,
        syncIntervalMinutes,
        sortOrder: safeFiniteNumber(raw.sortOrder, 0),
        favorite: Boolean(raw.favorite),
        watched: Boolean(raw.watched),
        removedVideoIds,
        unavailable: Boolean(raw.unavailable),
    };
}

export function sanitizeStudySession(raw: unknown): StudySession | null {
    if (
        !isRecord(raw) ||
        typeof raw.id !== 'string' ||
        !raw.id.trim() ||
        typeof raw.videoId !== 'string' ||
        !raw.videoId.trim()
    ) {
        return null;
    }

    const startMsRaw = typeof raw.startTime === 'string' ? Date.parse(raw.startTime) : Number.NaN;
    const endMsRaw = typeof raw.endTime === 'string' ? Date.parse(raw.endTime) : Number.NaN;
    if (Number.isNaN(startMsRaw) && Number.isNaN(endMsRaw)) {
        return null;
    }

    const focusedDurationSeconds = safeNonNegativeInt(
        raw.focusedDurationSeconds,
        0,
        MAX_SANITIZED_SESSION_SECONDS,
    );

    const startMs = !Number.isNaN(startMsRaw)
        ? startMsRaw
        : endMsRaw - focusedDurationSeconds * 1000;
    const rawEndMs = !Number.isNaN(endMsRaw)
        ? endMsRaw
        : startMs + focusedDurationSeconds * 1000;
    const endMs = rawEndMs < startMs ? startMs + focusedDurationSeconds * 1000 : rawEndMs;

    const rate =
        typeof raw.playbackRate === 'number' &&
        Number.isFinite(raw.playbackRate) &&
        raw.playbackRate >= 0.25 &&
        raw.playbackRate <= 4
            ? raw.playbackRate
            : 1;

    return {
        id: raw.id,
        videoId: raw.videoId,
        startTime: new Date(startMs).toISOString(),
        endTime: new Date(endMs).toISOString(),
        focusedDurationSeconds,
        playbackRate: rate,
    };
}

export function sanitizeVideoNote(raw: unknown): VideoNote | null {
    if (
        !isRecord(raw) ||
        typeof raw.id !== 'string' ||
        !raw.id.trim() ||
        typeof raw.videoId !== 'string' ||
        !raw.videoId.trim() ||
        typeof raw.content !== 'string'
    ) {
        return null;
    }

    return {
        id: raw.id,
        videoId: raw.videoId,
        timestampSeconds: safeNonNegativeInt(raw.timestampSeconds, 0, MAX_VIDEO_DURATION_SECONDS),
        content: raw.content,
        createdAt: safeIsoString(raw.createdAt, new Date().toISOString()),
    };
}

export function sanitizeSessionEvent(raw: unknown): SessionEvent | null {
    if (
        !isRecord(raw) ||
        typeof raw.sessionId !== 'string' ||
        !raw.sessionId.trim() ||
        typeof raw.eventType !== 'string' ||
        !VALID_EVENT_TYPES.has(raw.eventType)
    ) {
        return null;
    }

    const rate =
        typeof raw.playbackRate === 'number' &&
        Number.isFinite(raw.playbackRate) &&
        raw.playbackRate > 0
            ? raw.playbackRate
            : 1;

    return {
        ...(typeof raw.id === 'number' && Number.isFinite(raw.id) ? { id: raw.id } : {}),
        sessionId: raw.sessionId,
        eventType: raw.eventType as SessionEvent['eventType'],
        timestamp: safeIsoString(raw.timestamp, new Date().toISOString()),
        playbackRate: rate,
    };
}
