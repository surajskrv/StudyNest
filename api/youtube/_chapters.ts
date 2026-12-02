export interface VideoChapter {
    title: string;
    timeSeconds: number;
}

const TIMESTAMP_LINE_REGEX = /(?:^|\s)((?:\d{1,2}:)?\d{1,2}:\d{2})(?:\s*[-–—:|]?\s*(.+))?$/;

function parseTimestampToSeconds(ts: string): number {
    const parts = ts.split(':').map((p) => parseInt(p, 10));
    if (parts.some((n) => Number.isNaN(n))) return -1;
    if (parts.length === 2) {
        const [m = 0, s = 0] = parts;
        return m * 60 + s;
    }
    if (parts.length === 3) {
        const [h = 0, m = 0, s = 0] = parts;
        return h * 3600 + m * 60 + s;
    }
    return -1;
}

/**
 * Extracts YouTube chapter timestamps from a video's description text.
 */
export function parseVideoChapters(description: string | undefined): VideoChapter[] {
    if (!description) return [];

    const chapters: VideoChapter[] = [];
    const seenTimes = new Set<number>();

    for (const rawLine of description.split('\n')) {
        const line = rawLine.trim();
        if (!line) continue;

        const match = TIMESTAMP_LINE_REGEX.exec(line);
        if (!match?.[1]) continue;

        const timeSeconds = parseTimestampToSeconds(match[1]);
        if (timeSeconds < 0 || seenTimes.has(timeSeconds)) continue;

        let title = (match[2] ?? '').trim();
        if (!title) {
            const before = line.slice(0, match.index).replace(/[-–—:|]+$/, '').trim();
            title = before;
        }
        title = title.replace(/^[-–—:|•\s]+/, '').trim();
        if (!title) continue;

        seenTimes.add(timeSeconds);
        chapters.push({ title, timeSeconds });
    }

    return chapters.sort((a, b) => a.timeSeconds - b.timeSeconds);
}
