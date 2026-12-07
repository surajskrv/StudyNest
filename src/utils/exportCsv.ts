import { db, type Video } from '../db/db';
import { sanitizeStudySession } from '../db/sanitize';
import { today } from './date';
import { splitSessionByLocalDay } from './studyStats';

const EXPORT_CHUNK_SIZE = 500;

export async function exportSessionsToCSV(): Promise<void> {
    const videos = await db.videos.toArray();
    const videoMap = new Map<string, Video>();
    for (const v of videos) {
        videoMap.set(v.id, v);
    }

    const csvParts: string[] = [
        [
            'date',
            'videoId',
            'videoTitle',
            'channelName',
            'startTime',
            'endTime',
            'focusedMinutes',
            'playbackRate',
        ].join(','),
    ];

    let offset = 0;
    while (true) {
        const chunk = await db.studySessions
            .orderBy('startTime')
            .offset(offset)
            .limit(EXPORT_CHUNK_SIZE)
            .toArray();
        if (chunk.length === 0) break;

        const lines: string[] = [];
        for (const raw of chunk) {
            const s = sanitizeStudySession(raw);
            if (!s) continue;
            const video = videoMap.get(s.videoId);
            const slices = splitSessionByLocalDay(s);
            if (slices.length === 0) continue;

            for (const slice of slices) {
                lines.push(
                    [
                        slice.date,
                        s.videoId,
                        video?.title ?? '',
                        video?.channelName ?? '',
                        s.startTime,
                        s.endTime,
                        (slice.seconds / 60).toFixed(1),
                        s.playbackRate.toString(),
                    ]
                        .map(escapeCSV)
                        .join(','),
                );
            }
        }

        if (lines.length > 0) {
            csvParts.push(`\n${lines.join('\n')}`);
        }

        offset += chunk.length;
        if (chunk.length < EXPORT_CHUNK_SIZE) break;
    }

    const blob = new Blob(csvParts, { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `studynest-sessions-${today()}.csv`;
    link.click();

    URL.revokeObjectURL(url);
}

/** Escape a CSV field per RFC 4180 */
function escapeCSV(field: string): string {
    if (field.includes(',') || field.includes('"') || field.includes('\n')) {
        return `"${field.replace(/"/g, '""')}"`;
    }
    return field;
}
