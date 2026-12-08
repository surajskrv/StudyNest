import type { Playlist, Video, VideoTag } from '../../db/db';
import type { LibraryGridItem } from './LibraryGrid';
import { getKnownTagValues } from '../../utils/subjectTags';

export type LibraryStatusFilter =
    | 'all'
    | 'unwatched'
    | 'in_progress'
    | 'completed'
    | 'favorites'
    | 'playlists';

export type LibrarySort = 'recent' | 'recently_watched' | 'title' | 'progress' | 'duration';
export type TagFilter = 'all' | NonNullable<VideoTag>;

export interface LibraryFilterState {
    q: string;
    status: LibraryStatusFilter;
    tag: TagFilter;
    sort: LibrarySort;
}

export const DEFAULT_LIBRARY_FILTERS: LibraryFilterState = {
    q: '',
    status: 'all',
    tag: 'all',
    sort: 'recent',
};

const VALID_STATUSES: ReadonlySet<string> = new Set<LibraryStatusFilter>([
    'all',
    'unwatched',
    'in_progress',
    'completed',
    'favorites',
    'playlists',
]);

const VALID_SORTS: ReadonlySet<string> = new Set<LibrarySort>([
    'recent',
    'recently_watched',
    'title',
    'progress',
    'duration',
]);

export function parseLibrarySearchParams(
    params: URLSearchParams,
    extraTagValues: (string | null | undefined)[] = [],
): LibraryFilterState {
    const rawQ = params.get('q') ?? '';
    const rawStatus = params.get('status') ?? 'all';
    const rawTag = params.get('tag') ?? 'all';
    const rawSort = params.get('sort') ?? 'recent';

    const normalizedStatus =
        rawStatus === 'continue_watching' ? 'in_progress' : rawStatus;
    const validTags = getKnownTagValues(extraTagValues);

    return {
        q: rawQ,
        status: VALID_STATUSES.has(normalizedStatus)
            ? (normalizedStatus as LibraryStatusFilter)
            : 'all',
        tag: validTags.has(rawTag) ? (rawTag as TagFilter) : 'all',
        sort: VALID_SORTS.has(rawSort) ? (rawSort as LibrarySort) : 'recent',
    };
}

export function buildLibrarySearchParams(state: LibraryFilterState): URLSearchParams {
    const params = new URLSearchParams();
    const trimmedQ = state.q.trim();
    if (trimmedQ) params.set('q', trimmedQ);
    if (state.status !== 'all') params.set('status', state.status);
    if (state.tag !== 'all') params.set('tag', state.tag);
    if (state.sort !== 'recent') params.set('sort', state.sort);
    return params;
}

export function countActiveFilters(
    state: Pick<LibraryFilterState, 'status' | 'tag'>,
): number {
    let count = 0;
    if (state.status !== 'all') count += 1;
    if (state.tag !== 'all') count += 1;
    return count;
}

export function getItemProgressStatus(
    item: LibraryGridItem,
): 'in_progress' | 'not_started' | 'completed' {
    if (item.data.watched) return 'completed';
    if (item.type === 'video') {
        return (item.data.lastPositionSeconds ?? 0) > 0 ? 'in_progress' : 'not_started';
    }
    const watchedCount = item.videos.filter((v) => v.watched).length;
    if (item.videos.length > 0 && watchedCount >= item.videos.length) return 'completed';
    const anyProgress =
        watchedCount > 0 || item.videos.some((v) => (v.lastPositionSeconds ?? 0) > 0);
    return anyProgress ? 'in_progress' : 'not_started';
}

export function getItemDuration(item: LibraryGridItem): number {
    if (item.type === 'video') return item.data.durationSeconds || 0;
    return item.videos.reduce((sum, v) => sum + (v.durationSeconds || 0), 0);
}

export function getItemActivity(
    item: LibraryGridItem,
    latestActivityByVideo: Record<string, number>,
): number {
    if (item.type === 'video') {
        return latestActivityByVideo[item.data.id] ?? 0;
    }
    let maxTs = 0;
    for (const v of item.videos) {
        const ts = latestActivityByVideo[v.id] ?? 0;
        if (ts > maxTs) maxTs = ts;
    }
    return maxTs;
}

export function filterAndSortLibraryItems({
    videos,
    playlists,
    latestActivityByVideo,
    state,
}: {
    videos: Video[];
    playlists: Playlist[];
    latestActivityByVideo: Record<string, number>;
    state: LibraryFilterState;
}): LibraryGridItem[] {
    const query = state.q.toLowerCase().trim();
    const videosByPlaylist = new Map<string, Video[]>();
    for (const v of videos) {
        if (!v.playlistId) continue;
        const list = videosByPlaylist.get(v.playlistId);
        if (list) list.push(v);
        else videosByPlaylist.set(v.playlistId, [v]);
    }

    const standalone = videos.filter((v) => v.sourceType === 'manual' || !v.playlistId);
    const filteredVideos = query
        ? standalone.filter(
              (v) =>
                  v.title.toLowerCase().includes(query) ||
                  v.channelName.toLowerCase().includes(query),
          )
        : standalone;

    const filteredPlaylists = query
        ? playlists.filter(
              (p) =>
                  p.title.toLowerCase().includes(query) ||
                  p.channelName.toLowerCase().includes(query) ||
                  (videosByPlaylist.get(p.id) ?? []).some(
                      (v) =>
                          v.title.toLowerCase().includes(query) ||
                          v.channelName.toLowerCase().includes(query),
                  ),
          )
        : playlists;

    let items: LibraryGridItem[] = [
        ...filteredVideos.map((data): LibraryGridItem => ({ type: 'video', data })),
        ...filteredPlaylists.map(
            (data): LibraryGridItem => ({
                type: 'playlist',
                data,
                videos: videosByPlaylist.get(data.id) ?? [],
            }),
        ),
    ];

    if (state.tag !== 'all') {
        items = items.filter((item) =>
            item.type === 'video'
                ? item.data.tag === state.tag
                : item.videos.some((v) => v.tag === state.tag),
        );
    }

    if (state.status === 'in_progress') {
        items = items.filter((item) => getItemProgressStatus(item) === 'in_progress');
    } else if (state.status === 'unwatched') {
        items = items.filter((item) => getItemProgressStatus(item) !== 'completed');
    } else if (state.status === 'completed') {
        items = items.filter((item) => getItemProgressStatus(item) === 'completed');
    } else if (state.status === 'favorites') {
        items = items.filter((item) => item.data.favorite);
    } else if (state.status === 'playlists') {
        items = items.filter((item) => item.type === 'playlist');
    }

    items.sort((a, b) => {
        if (state.sort === 'title') {
            return a.data.title.localeCompare(b.data.title);
        }
        if (state.sort === 'recently_watched') {
            const diff =
                getItemActivity(b, latestActivityByVideo) -
                getItemActivity(a, latestActivityByVideo);
            return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
        }
        if (state.sort === 'progress') {
            const rank = { in_progress: 2, not_started: 1, completed: 0 };
            const diff = rank[getItemProgressStatus(b)] - rank[getItemProgressStatus(a)];
            return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
        }
        if (state.sort === 'duration') {
            const diff = getItemDuration(b) - getItemDuration(a);
            return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
        }
        const tier = (item: LibraryGridItem) =>
            item.data.watched ? 0 : item.data.favorite ? 2 : 1;
        const diff = tier(b) - tier(a);
        return diff !== 0 ? diff : b.data.sortOrder - a.data.sortOrder;
    });

    return items;
}
