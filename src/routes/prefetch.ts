const prefetchedRoutes = new Set<string>();

export const loadPlayerPage = () =>
    import('../pages/PlayerPage').then((m) => ({ default: m.PlayerPage }));

export const loadAnalyticsPage = () =>
    import('../pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage }));

export const loadSearchPage = () =>
    import('../pages/SearchPage').then((m) => ({ default: m.SearchPage }));

export const loadPlaylistPage = () =>
    import('../pages/PlaylistPage').then((m) => ({ default: m.PlaylistPage }));

export const loadNotFoundPage = () =>
    import('../pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage }));

export const loadSettingsDialog = () =>
    import('../components/SettingsDialog').then((m) => ({ default: m.SettingsDialog }));

export function prefetchRoute(path: string): void {
    const key = path.startsWith('/watch')
        ? '/watch'
        : path.startsWith('/playlist')
          ? '/playlist'
          : path;

    if (prefetchedRoutes.has(key)) return;
    prefetchedRoutes.add(key);

    if (key === '/watch') void loadPlayerPage();
    else if (key === '/analytics') void loadAnalyticsPage();
    else if (key === '/search') void loadSearchPage();
    else if (key === '/playlist') void loadPlaylistPage();
}

export function prefetchSettingsDialog(): void {
    if (prefetchedRoutes.has('settings')) return;
    prefetchedRoutes.add('settings');
    void loadSettingsDialog();
}

export function scheduleIdleRoutePrefetch(): () => void {
    if (typeof window === 'undefined') return () => {};
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return () => {};

    const trigger = () => {
        prefetchRoute('/search');
        prefetchRoute('/analytics');
        prefetchRoute('/watch');
        prefetchRoute('/playlist');
    };

    if (typeof window.requestIdleCallback === 'function') {
        const id = window.requestIdleCallback(trigger, { timeout: 3000 });
        return () => window.cancelIdleCallback(id);
    }

    const timer = window.setTimeout(trigger, 1800);
    return () => window.clearTimeout(timer);
}
