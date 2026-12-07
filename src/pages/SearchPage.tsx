import { Suspense, lazy, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import {
    Box,
    Flex,
    Text,
    Input,
    Button,
    SimpleGrid,
    Badge,
    HStack,
    VStack,
    Heading,
    IconButton,
} from '@chakra-ui/react';
import {
    AlertCircle,
    BookOpen,
    Clock,
    ListVideo,
    Search,
    SearchX,
    WifiOff,
    X,
} from 'lucide-react';
import {
    ApiHttpError,
    addPlaylistFromSearch,
    addVideoFromSearch,
    searchEducationalVideos,
    type SearchResult,
} from '../services/youtube';
import { isAbortError } from '../services/fetchJson';
import { db } from '../db/db';
import { FilterPills } from '../components/ui/FilterPills';
import { VirtualizedGrid } from '../components/ui/VirtualizedGrid';
import { CompactErrorFallback, ErrorBoundary } from '../components/ErrorBoundary';
import { SkeletonCard } from '../features/library/SkeletonCard';
import { SearchResultCard } from '../features/search/SearchResultCard';

const SearchPreviewModal = lazy(() =>
    import('../features/search/SearchPreviewModal').then((m) => ({
        default: m.SearchPreviewModal,
    })),
);
import {
    addRecentSearch,
    loadRecentSearches,
    removeRecentSearch,
    saveRecentSearches,
} from '../features/search/searchHistory';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { getPendingDeleteIds } from '../services/pendingDeletes';
import { showErrorToast, showSuccessToast } from '../utils/toast';

interface SubjectGroup {
    label: string;
    subjects: string[];
}

const SUBJECT_GROUPS: SubjectGroup[] = [
    { label: 'Science', subjects: ['Physics', 'Chemistry', 'Organic Chemistry', 'Biology'] },
    { label: 'Maths', subjects: ['Mathematics', 'Calculus'] },
    { label: 'Exams', subjects: ['JEE', 'NEET', 'UPSC'] },
    { label: 'Computing', subjects: ['Computer Science'] },
    { label: 'Humanities', subjects: ['History', 'Economics', 'English Grammar'] },
];

type SearchFilter = 'medium' | 'long' | 'any' | 'playlist';

const VALID_FILTERS: ReadonlySet<string> = new Set<SearchFilter>([
    'medium',
    'long',
    'any',
    'playlist',
]);

const SEARCH_CACHE_KEY = 'studynest_search_cache_v1';

function parseSearchFilter(raw: string | null): SearchFilter {
    return raw && VALID_FILTERS.has(raw) ? (raw as SearchFilter) : 'medium';
}

function readCachedSearch(
    q: string,
    filter: SearchFilter,
): { results: SearchResult[]; nextPageToken: string | null } | null {
    try {
        const raw = sessionStorage.getItem(SEARCH_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as {
            key?: string;
            results?: SearchResult[];
            nextPageToken?: string | null;
        };
        if (parsed.key !== `${q.trim()}::${filter}` || !Array.isArray(parsed.results)) {
            return null;
        }
        return {
            results: parsed.results,
            nextPageToken: parsed.nextPageToken ?? null,
        };
    } catch {
        return null;
    }
}

function writeCachedSearch(
    q: string,
    filter: SearchFilter,
    results: SearchResult[],
    nextPageToken: string | null,
): void {
    try {
        sessionStorage.setItem(
            SEARCH_CACHE_KEY,
            JSON.stringify({
                key: `${q.trim()}::${filter}`,
                results,
                nextPageToken,
            }),
        );
    } catch {
        // Ignore sessionStorage quota or private-mode errors
    }
}

export function SearchPage() {
    const navigate = useNavigate();
    const isOnline = useOnlineStatus();
    const [searchParams, setSearchParams] = useSearchParams();

    const urlQuery = searchParams.get('q') ?? '';
    const urlFilter = parseSearchFilter(searchParams.get('filter'));

    const [query, setQuery] = useState<string>(() => urlQuery);
    const [filter, setFilter] = useState<SearchFilter>(() => urlFilter);
    const [results, setResults] = useState<SearchResult[]>(() => {
        if (!urlQuery.trim()) return [];
        return readCachedSearch(urlQuery, urlFilter)?.results ?? [];
    });
    const [nextPageToken, setNextPageToken] = useState<string | null>(() => {
        if (!urlQuery.trim()) return null;
        return readCachedSearch(urlQuery, urlFilter)?.nextPageToken ?? null;
    });
    const [hasSearched, setHasSearched] = useState<boolean>(() => {
        if (!urlQuery.trim()) return false;
        return readCachedSearch(urlQuery, urlFilter) !== null;
    });

    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<{ message: string; isQuota: boolean } | null>(null);
    const [addedIds, setAddedIds] = useState<Set<string>>(new Set());
    const [addingId, setAddingId] = useState<string | null>(null);
    const [previewResult, setPreviewResult] = useState<SearchResult | null>(null);
    const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());
    const [isInputFocused, setIsInputFocused] = useState(false);

    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const initialSearchRanRef = useRef(false);
    const activeSearchControllerRef = useRef<AbortController | null>(null);
    const searchSeqRef = useRef(0);

    useEffect(() => {
        return () => {
            activeSearchControllerRef.current?.abort();
        };
    }, []);

    // Load existing library IDs once on mount (lightweight primaryKeys lookup)
    useEffect(() => {
        let cancelled = false;
        void Promise.all([
            db.videos.toCollection().primaryKeys(),
            db.playlists.toCollection().primaryKeys(),
        ]).then(([videoKeys, playlistKeys]) => {
            if (cancelled) return;
            const pendingVideos = getPendingDeleteIds('video');
            const pendingPlaylists = getPendingDeleteIds('playlist');
            const next = new Set<string>();
            for (const id of videoKeys) {
                if (typeof id === 'string' && !pendingVideos.has(id)) next.add(id);
            }
            for (const id of playlistKeys) {
                if (typeof id === 'string' && !pendingPlaylists.has(id)) next.add(id);
            }
            setAddedIds(next);
        });
        return () => {
            cancelled = true;
        };
    }, []);

    // Pressing "/" focuses the search box unless typing in a field or preview is open
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || previewResult) return;
            const target = e.target as HTMLElement | null;
            if (
                target &&
                (target.tagName === 'INPUT' ||
                    target.tagName === 'TEXTAREA' ||
                    target.tagName === 'SELECT' ||
                    target.isContentEditable)
            ) {
                return;
            }
            e.preventDefault();
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [previewResult]);

    const filterOptions = useMemo(
        () => [
            { value: 'medium' as const, label: '4–20 min' },
            { value: 'long' as const, label: '> 20 min' },
            { value: 'any' as const, label: 'Any length' },
            { value: 'playlist' as const, label: 'Playlists', icon: <ListVideo size={12} /> },
        ],
        [],
    );

    const recordRecentQuery = useCallback((raw: string) => {
        setRecentSearches((prev) => {
            const next = addRecentSearch(prev, raw);
            saveRecentSearches(next);
            return next;
        });
    }, []);

    const syncUrlState = useCallback(
        (nextQuery: string, nextFilter: SearchFilter) => {
            const params = new URLSearchParams();
            const trimmed = nextQuery.trim();
            if (trimmed) params.set('q', trimmed);
            if (nextFilter !== 'medium') params.set('filter', nextFilter);
            setSearchParams(params);
        },
        [setSearchParams],
    );

    const doSearch = useCallback(
        async (
            searchQuery: string,
            options: { pageToken?: string; overrideFilter?: SearchFilter; skipUrlSync?: boolean } = {},
        ) => {
            const trimmed = searchQuery.trim();
            if (trimmed.length < 2) return;

            const activeFilter = options.overrideFilter ?? filter;
            if (!options.skipUrlSync) {
                syncUrlState(trimmed, activeFilter);
            }
            recordRecentQuery(trimmed);

            if (!isOnline) {
                setError({
                    message: "You're offline. Connect to the internet to search YouTube.",
                    isQuota: false,
                });
                return;
            }

            const searchType = activeFilter === 'playlist' ? 'playlist' : 'video';
            const duration = activeFilter === 'playlist' ? undefined : activeFilter;

            activeSearchControllerRef.current?.abort();
            const controller = new AbortController();
            activeSearchControllerRef.current = controller;
            const requestId = ++searchSeqRef.current;

            setLoading(true);
            setError(null);
            setHasSearched(true);
            try {
                const data = await searchEducationalVideos(trimmed, {
                    type: searchType,
                    duration,
                    pageToken: options.pageToken,
                    signal: controller.signal,
                });
                if (requestId !== searchSeqRef.current || controller.signal.aborted) return;

                setResults((prev) => {
                    const nextResults = options.pageToken
                        ? [...prev, ...data.results]
                        : data.results;
                    writeCachedSearch(trimmed, activeFilter, nextResults, data.nextPageToken);
                    return nextResults;
                });
                setNextPageToken(data.nextPageToken);
            } catch (err) {
                if (requestId !== searchSeqRef.current || isAbortError(err)) return;
                const isQuota = err instanceof ApiHttpError && err.status === 429;
                setError({
                    message: isQuota
                        ? 'Search is busy right now. Try again later or paste a link in your library.'
                        : err instanceof Error
                          ? err.message
                          : 'Search failed',
                    isQuota,
                });
                if (!options.pageToken) setResults([]);
            } finally {
                if (requestId === searchSeqRef.current) {
                    setLoading(false);
                }
            }
        },
        [filter, isOnline, recordRecentQuery, syncUrlState],
    );

    // Run search if page loaded with ?q= in URL and no cached results
    useEffect(() => {
        if (initialSearchRanRef.current) return;
        initialSearchRanRef.current = true;
        if (urlQuery.trim().length >= 2 && !readCachedSearch(urlQuery, urlFilter)) {
            void doSearch(urlQuery, { overrideFilter: urlFilter, skipUrlSync: true });
        }
    }, [urlQuery, urlFilter, doSearch]);

    // Handle browser back/forward restoring ?q= and ?filter=
    useEffect(() => {
        const onPopState = () => {
            const params = new URLSearchParams(window.location.search);
            const nextQ = params.get('q') ?? '';
            const nextFilter = parseSearchFilter(params.get('filter'));
            setQuery(nextQ);
            setFilter(nextFilter);
            if (!nextQ.trim()) {
                setResults([]);
                setNextPageToken(null);
                setHasSearched(false);
                setError(null);
                return;
            }
            const cached = readCachedSearch(nextQ, nextFilter);
            if (cached) {
                setResults(cached.results);
                setNextPageToken(cached.nextPageToken);
                setHasSearched(true);
                setError(null);
            } else {
                void doSearch(nextQ, { overrideFilter: nextFilter, skipUrlSync: true });
            }
        };
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, [doSearch]);

    const handleSearchSubmit = (e?: React.FormEvent) => {
        e?.preventDefault();
        if (query.trim().length < 2) return;
        void doSearch(query);
    };

    const handleFilterChange = (nextFilter: SearchFilter) => {
        setFilter(nextFilter);
        if (query.trim().length >= 2) {
            void doSearch(query, { overrideFilter: nextFilter });
        } else {
            syncUrlState(query, nextFilter);
        }
    };

    const handleSubjectClick = (subject: string) => {
        const q =
            filter === 'playlist'
                ? `${subject} full course`
                : `${subject} lecture OR tutorial OR class`;
        setQuery(q);
        void doSearch(q);
    };

    const handleRecentClick = (recentQuery: string) => {
        setQuery(recentQuery);
        void doSearch(recentQuery);
    };

    const handleRemoveRecent = (targetQuery: string) => {
        setRecentSearches((prev) => {
            const next = removeRecentSearch(prev, targetQuery);
            saveRecentSearches(next);
            return next;
        });
    };

    const handleClearAllRecent = () => {
        setRecentSearches([]);
        saveRecentSearches([]);
    };

    const addItemToLibrary = async (result: SearchResult, openAfterAdd = false) => {
        if (addingId) return;
        if (addedIds.has(result.id)) {
            if (openAfterAdd) {
                navigate(result.type === 'playlist' ? `/playlist/${result.id}` : `/watch/${result.id}`);
            }
            return;
        }
        if (!isOnline) {
            showErrorToast('Offline', 'Connect to the internet to add items to your library.');
            return;
        }

        setAddingId(result.id);
        try {
            if (result.type === 'playlist') {
                await addPlaylistFromSearch(result);
            } else {
                await addVideoFromSearch(result);
            }
            setAddedIds((prev) => new Set(prev).add(result.id));
            showSuccessToast('Added to library', result.title);
            if (openAfterAdd) {
                setPreviewResult(null);
                navigate(result.type === 'playlist' ? `/playlist/${result.id}` : `/watch/${result.id}`);
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to add to library';
            setError({ message: msg, isQuota: false });
            showErrorToast('Could not add to library', msg);
        } finally {
            setAddingId(null);
        }
    };

    const showRecentSearches =
        recentSearches.length > 0 && (query.trim().length === 0 || isInputFocused);

    return (
        <Box py={{ base: 5, md: 7 }} px={{ base: 3, md: 6 }} maxW="1280px" mx="auto">
            <VStack gap={6} align="stretch">
                <Box>
                    <Flex align="center" gap={2} mb={1}>
                        <BookOpen size={22} color="var(--text-primary)" />
                        <Heading size="lg" color="var(--text-primary)">
                            Study Search
                        </Heading>
                    </Flex>
                    <Text color="var(--text-secondary)" fontSize="sm">
                        Search educational content from YouTube (Education category) without algorithmic distractions.
                    </Text>
                </Box>

                {!isOnline && (
                    <Flex
                        align={{ base: 'flex-start', sm: 'center' }}
                        justify="space-between"
                        direction={{ base: 'column', sm: 'row' }}
                        gap={3}
                        p={3.5}
                        borderRadius="xl"
                        bg="rgba(245, 158, 11, 0.12)"
                        borderWidth="1px"
                        borderColor="rgba(245, 158, 11, 0.35)"
                    >
                        <Flex align="center" gap={2.5}>
                            <WifiOff size={16} color="#fde68a" style={{ flexShrink: 0 }} />
                            <Text fontSize="xs" color="#fde68a">
                                You&apos;re offline. Search requires an internet connection, while your saved library works offline.
                            </Text>
                        </Flex>
                        <RouterLink to="/">
                            <Button
                                type="button"
                                size="xs"
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                px={3}
                                flexShrink={0}
                            >
                                Go to Library
                            </Button>
                        </RouterLink>
                    </Flex>
                )}

                <form onSubmit={handleSearchSubmit}>
                    <Flex gap={2} direction={{ base: 'column', sm: 'row' }}>
                        <Box position="relative" flex={1}>
                            <Box
                                position="absolute"
                                left={3}
                                top="50%"
                                transform="translateY(-50%)"
                                zIndex={1}
                                pointerEvents="none"
                            >
                                <Search size={16} color="var(--text-secondary)" />
                            </Box>
                            <Input
                                ref={searchInputRef}
                                placeholder="Search lectures, topics, exams... (press / to focus)"
                                aria-label="Search YouTube educational videos"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                onFocus={() => setIsInputFocused(true)}
                                onBlur={() => setIsInputFocused(false)}
                                pl={10}
                                pr={query ? 9 : 10}
                                size="lg"
                                bg="var(--bg-secondary)"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                _placeholder={{ color: 'var(--text-secondary)' }}
                                _focus={{
                                    borderColor: 'var(--accent)',
                                    boxShadow: '0 0 0 1px var(--accent)',
                                }}
                                _hover={{ borderColor: 'var(--border-hover)' }}
                            />
                            {query ? (
                                <IconButton
                                    type="button"
                                    aria-label="Clear search query"
                                    size="xs"
                                    variant="ghost"
                                    position="absolute"
                                    right={2.5}
                                    top="50%"
                                    transform="translateY(-50%)"
                                    color="var(--text-secondary)"
                                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                    onClick={() => {
                                        setQuery('');
                                        setResults([]);
                                        setNextPageToken(null);
                                        setHasSearched(false);
                                        setError(null);
                                        syncUrlState('', filter);
                                    }}
                                >
                                    <X size={14} />
                                </IconButton>
                            ) : (
                                <Box
                                    display={{ base: 'none', sm: 'block' }}
                                    position="absolute"
                                    right={3}
                                    top="50%"
                                    transform="translateY(-50%)"
                                    px={1.5}
                                    py={0.5}
                                    borderRadius="sm"
                                    bg="var(--bg-tertiary)"
                                    borderWidth="1px"
                                    borderColor="var(--border-color)"
                                    pointerEvents="none"
                                >
                                    <Text fontSize="2xs" fontFamily="mono" color="var(--text-secondary)">
                                        /
                                    </Text>
                                </Box>
                            )}
                        </Box>
                        <Button
                            type="submit"
                            size="lg"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            loading={loading}
                            disabled={!isOnline || query.trim().length < 2}
                            title={!isOnline ? 'Connect to the internet to search YouTube' : undefined}
                            px={6}
                            gap={2}
                        >
                            <Search size={17} />
                            Search
                        </Button>
                    </Flex>

                    <HStack gap={2} mt={3} wrap="wrap">
                        <Text fontSize="xs" color="var(--text-secondary)" mr={1}>
                            Filter:
                        </Text>
                        <FilterPills options={filterOptions} value={filter} onChange={handleFilterChange} />
                    </HStack>
                </form>

                {/* Recent Searches */}
                {showRecentSearches && (
                    <Box>
                        <Flex align="center" justify="space-between" mb={2}>
                            <Flex align="center" gap={1.5}>
                                <Clock size={12} color="var(--text-secondary)" />
                                <Text
                                    fontSize="xs"
                                    fontWeight="600"
                                    textTransform="uppercase"
                                    letterSpacing="0.04em"
                                    color="var(--text-secondary)"
                                >
                                    Recent searches
                                </Text>
                            </Flex>
                            <Button
                                type="button"
                                size="xs"
                                variant="ghost"
                                color="var(--text-secondary)"
                                _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                onClick={handleClearAllRecent}
                            >
                                Clear all
                            </Button>
                        </Flex>
                        <Flex
                            gap={2}
                            wrap={{ base: 'nowrap', md: 'wrap' }}
                            overflowX={{ base: 'auto', md: 'visible' }}
                            pb={{ base: 1, md: 0 }}
                            css={{
                                '&::-webkit-scrollbar': { display: 'none' },
                                scrollbarWidth: 'none',
                            }}
                        >
                            {recentSearches.map((item) => (
                                <Flex
                                    key={item}
                                    align="center"
                                    flexShrink={0}
                                    borderRadius="full"
                                    bg="var(--bg-secondary)"
                                    borderWidth="1px"
                                    borderColor="var(--border-color)"
                                    overflow="hidden"
                                >
                                    <Button
                                        type="button"
                                        size="xs"
                                        variant="ghost"
                                        borderRadius="none"
                                        pl={3}
                                        pr={1.5}
                                        color="var(--text-primary)"
                                        _hover={{ bg: 'var(--bg-hover)' }}
                                        onClick={() => handleRecentClick(item)}
                                    >
                                        {item}
                                    </Button>
                                    <IconButton
                                        type="button"
                                        aria-label={`Remove recent search ${item}`}
                                        size="2xs"
                                        variant="ghost"
                                        borderRadius="none"
                                        pr={2}
                                        color="var(--text-secondary)"
                                        _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                        onClick={() => handleRemoveRecent(item)}
                                    >
                                        <X size={12} />
                                    </IconButton>
                                </Flex>
                            ))}
                        </Flex>
                    </Box>
                )}

                {/* Grouped Subject Suggestions */}
                <Box>
                    <Text
                        fontSize="xs"
                        fontWeight="600"
                        textTransform="uppercase"
                        letterSpacing="0.04em"
                        mb={2.5}
                        color="var(--text-secondary)"
                    >
                        Browse by subject
                    </Text>
                    <Flex direction="column" gap={2.5}>
                        {SUBJECT_GROUPS.map((group) => (
                            <Flex
                                key={group.label}
                                align={{ base: 'flex-start', sm: 'center' }}
                                direction={{ base: 'column', sm: 'row' }}
                                gap={{ base: 1.5, sm: 3 }}
                            >
                                <Text
                                    fontSize="xs"
                                    fontWeight="600"
                                    color="var(--text-secondary)"
                                    minW={{ sm: '92px' }}
                                    flexShrink={0}
                                >
                                    {group.label}
                                </Text>
                                <Flex
                                    gap={1.5}
                                    w="100%"
                                    minW={0}
                                    wrap={{ base: 'nowrap', md: 'wrap' }}
                                    overflowX={{ base: 'auto', md: 'visible' }}
                                    pr={{ base: 4, md: 0 }}
                                    css={{
                                        '&::-webkit-scrollbar': { display: 'none' },
                                        scrollbarWidth: 'none',
                                        '@media (max-width: 767px)': {
                                            maskImage: 'linear-gradient(to right, black 88%, transparent 100%)',
                                            WebkitMaskImage: 'linear-gradient(to right, black 88%, transparent 100%)',
                                        },
                                    }}
                                >
                                    {group.subjects.map((subject) => (
                                        <Button
                                            key={subject}
                                            type="button"
                                            size="xs"
                                            flexShrink={0}
                                            variant="outline"
                                            borderRadius="full"
                                            px={3}
                                            minH={{ base: '32px', md: '26px' }}
                                            bg="var(--bg-secondary)"
                                            borderColor="var(--border-color)"
                                            color="var(--text-primary)"
                                            _hover={{
                                                bg: 'var(--bg-hover)',
                                                borderColor: 'var(--border-hover)',
                                            }}
                                            disabled={!isOnline}
                                            title={!isOnline ? 'Connect to the internet to search YouTube' : undefined}
                                            onClick={() => handleSubjectClick(subject)}
                                        >
                                            {subject}
                                        </Button>
                                    ))}
                                </Flex>
                            </Flex>
                        ))}
                    </Flex>
                </Box>

                {error && (
                    <Flex
                        bg="rgba(239, 68, 68, 0.12)"
                        borderWidth="1px"
                        borderColor="rgba(239, 68, 68, 0.35)"
                        color="#fca5a5"
                        p={3.5}
                        borderRadius="xl"
                        fontSize="sm"
                        align={{ base: 'flex-start', sm: 'center' }}
                        justify="space-between"
                        direction={{ base: 'column', sm: 'row' }}
                        gap={3}
                        role="alert"
                    >
                        <Flex align="center" gap={2}>
                            <AlertCircle size={16} style={{ flexShrink: 0 }} />
                            <Text>{error.message}</Text>
                        </Flex>
                        {error.isQuota && (
                            <RouterLink to="/">
                                <Button
                                    type="button"
                                    size="xs"
                                    bg="var(--accent)"
                                    color="var(--bg-primary)"
                                    _hover={{ bg: 'var(--accent-hover)' }}
                                    px={3}
                                    flexShrink={0}
                                >
                                    Go to Library
                                </Button>
                            </RouterLink>
                        )}
                    </Flex>
                )}

                {loading && results.length === 0 ? (
                    <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} gap={4}>
                        {Array.from({ length: 8 }).map((_, i) => (
                            <SkeletonCard key={i} />
                        ))}
                    </SimpleGrid>
                ) : results.length > 0 ? (
                    <>
                        <VirtualizedGrid
                            items={results}
                            getItemKey={(r) => r.id}
                            ariaLabel="Search results"
                            renderItem={(r) => (
                                <ErrorBoundary
                                    resetKeys={[r.id]}
                                    fallback={({ reset }) => (
                                        <CompactErrorFallback
                                            label="This result couldn't be displayed"
                                            onRetry={reset}
                                        />
                                    )}
                                >
                                    <SearchResultCard
                                        result={r}
                                        isAdded={addedIds.has(r.id)}
                                        isAdding={addingId === r.id}
                                        isOnline={isOnline}
                                        onAdd={(item) => void addItemToLibrary(item, false)}
                                        onPreview={(item) => setPreviewResult(item)}
                                        onOpen={(item) =>
                                            navigate(
                                                item.type === 'playlist'
                                                    ? `/playlist/${item.id}`
                                                    : `/watch/${item.id}`,
                                            )
                                        }
                                    />
                                </ErrorBoundary>
                            )}
                        />

                        {nextPageToken && (
                            <Flex justify="center" mt={4}>
                                <Button
                                    type="button"
                                    variant="outline"
                                    borderColor="var(--border-color)"
                                    color="var(--text-primary)"
                                    _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                                    onClick={() => void doSearch(query, { pageToken: nextPageToken })}
                                    loading={loading}
                                    disabled={!isOnline}
                                    title={!isOnline ? 'Connect to the internet to load more results' : undefined}
                                    px={6}
                                >
                                    Load more
                                </Button>
                            </Flex>
                        )}
                    </>
                ) : (
                    !loading &&
                    hasSearched &&
                    query.trim().length > 0 &&
                    !error && (
                        <Flex
                            direction="column"
                            align="center"
                            justify="center"
                            py={10}
                            px={5}
                            bg="var(--bg-secondary)"
                            borderWidth="1px"
                            borderColor="var(--border-color)"
                            borderRadius="xl"
                            textAlign="center"
                            gap={3}
                        >
                            <Flex
                                align="center"
                                justify="center"
                                w={11}
                                h={11}
                                borderRadius="full"
                                bg="var(--bg-tertiary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                color="var(--text-secondary)"
                            >
                                <SearchX size={20} />
                            </Flex>
                            <Text fontWeight="600" color="var(--text-primary)" fontSize="md">
                                No results for &ldquo;{query.trim()}&rdquo;
                            </Text>
                            <Text color="var(--text-secondary)" fontSize="sm" maxW="420px">
                                Try a broader keyword, pick a subject suggestion above, or switch the duration filter to Any length.
                            </Text>
                            <Flex gap={2} wrap="wrap" justify="center">
                                {filter !== 'any' && (
                                    <Button
                                        type="button"
                                        size="xs"
                                        bg="var(--accent)"
                                        color="var(--bg-primary)"
                                        _hover={{ bg: 'var(--accent-hover)' }}
                                        onClick={() => handleFilterChange('any')}
                                        px={3.5}
                                    >
                                        Try Any length
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="outline"
                                    borderColor="var(--border-color)"
                                    color="var(--text-primary)"
                                    _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                                    onClick={() => {
                                        setQuery('');
                                        setHasSearched(false);
                                        syncUrlState('', filter);
                                        searchInputRef.current?.focus();
                                    }}
                                    px={3.5}
                                >
                                    Clear search
                                </Button>
                            </Flex>
                        </Flex>
                    )
                )}

                {!hasSearched && !loading && results.length === 0 && (
                    <Flex
                        direction="column"
                        align="center"
                        textAlign="center"
                        py={10}
                        px={4}
                        bg="var(--bg-secondary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        borderRadius="xl"
                        gap={2}
                    >
                        <BookOpen size={24} color="var(--text-secondary)" />
                        <Text fontWeight="600" color="var(--text-primary)">
                            Search for any study topic above
                        </Text>
                        <Text fontSize="sm" color="var(--text-secondary)" maxW="440px">
                            Results are filtered to YouTube&apos;s{' '}
                            <Badge
                                bg="var(--bg-tertiary)"
                                color="var(--text-primary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                px={2}
                                py={0.5}
                                borderRadius="md"
                            >
                                Education
                            </Badge>{' '}
                            category. Pick a subject above or press <Text as="span" fontFamily="mono">/</Text> to start searching.
                        </Text>
                    </Flex>
                )}
            </VStack>

            {previewResult && (
                <Suspense fallback={null}>
                    <SearchPreviewModal
                        result={previewResult}
                        isAdded={addedIds.has(previewResult.id)}
                        isAdding={addingId === previewResult.id}
                        isOnline={isOnline}
                        onClose={() => setPreviewResult(null)}
                        onAdd={(item) => void addItemToLibrary(item, false)}
                        onAddAndWatch={(item) => void addItemToLibrary(item, true)}
                        onOpen={(item) =>
                            navigate(
                                item.type === 'playlist'
                                    ? `/playlist/${item.id}`
                                    : `/watch/${item.id}`,
                            )
                        }
                    />
                </Suspense>
            )}
        </Box>
    );
}
