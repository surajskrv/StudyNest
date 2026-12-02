import type { VideoWatchEntry } from './videoLogTypes';

export function makeVideoLogKey(entry: Pick<VideoWatchEntry, 'video_id' | 'watched_date'>): string {
    return `${entry.video_id}::${entry.watched_date}`;
}
