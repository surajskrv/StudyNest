import type { Playlist, Video } from '../../db/db';

export type ContinueWatchingItem =
    | {
          kind: 'video';
          video: Video;
          progressPercent: number;
          activityAt: number;
          sortOrder: number;
      }
    | {
          kind: 'playlist';
          playlist: Playlist;
          videos: Video[];
          watchedCount: number;
          progressPercent: number;
          activityAt: number;
          sortOrder: number;
      };

export function computeContinueWatchingItems(
    videos: Video[],
    playlists: Playlist[],
    latestActivityByVideo: Record<string, number>,
    limit = 6,
): ContinueWatchingItem[] {
    const items: ContinueWatchingItem[] = [];
    const videosByPlaylist = new Map<string, Video[]>();

    for (const video of videos) {
        if (video.playlistId) {
            const list = videosByPlaylist.get(video.playlistId);
            if (list) list.push(video);
            else videosByPlaylist.set(video.playlistId, [video]);
        }

        const lastPos = video.lastPositionSeconds ?? 0;
        if (video.watched || lastPos <= 0) continue;

        const progressPercent =
            video.durationSeconds > 0
                ? Math.min(99, Math.max(1, Math.round((lastPos / video.durationSeconds) * 100)))
                : 15;

        const addedTs = Date.parse(video.addedAt);
        const activityAt = latestActivityByVideo[video.id] ?? (Number.isNaN(addedTs) ? 0 : addedTs);

        items.push({
            kind: 'video',
            video,
            progressPercent,
            activityAt,
            sortOrder: video.sortOrder,
        });
    }

    for (const playlist of playlists) {
        if (playlist.watched) continue;

        const playlistVideos = videosByPlaylist.get(playlist.id) ?? [];
        if (playlistVideos.length === 0) continue;

        const watchedCount = playlistVideos.filter((v) => v.watched).length;
        if (watchedCount === 0 || watchedCount >= playlistVideos.length) continue;

        const progressPercent = Math.round((watchedCount / playlistVideos.length) * 100);
        let maxVideoActivity = 0;
        for (const v of playlistVideos) {
            const ts = latestActivityByVideo[v.id] ?? 0;
            if (ts > maxVideoActivity) maxVideoActivity = ts;
        }
        const syncedTs = Date.parse(playlist.lastSyncedAt);
        const activityAt =
            maxVideoActivity > 0 ? maxVideoActivity : Number.isNaN(syncedTs) ? 0 : syncedTs;

        items.push({
            kind: 'playlist',
            playlist,
            videos: playlistVideos,
            watchedCount,
            progressPercent,
            activityAt,
            sortOrder: playlist.sortOrder,
        });
    }

    items.sort((a, b) => {
        if (b.activityAt !== a.activityAt) return b.activityAt - a.activityAt;
        return b.sortOrder - a.sortOrder;
    });

    return items.slice(0, limit);
}
