import { Suspense, lazy, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
    Box,
    Button,
    Flex,
    Heading,
    IconButton,
    Input,
    Text,
    useBreakpointValue,
} from '@chakra-ui/react';
import { Library, Plus, Search, SlidersHorizontal, X, Download } from 'lucide-react';
import {
    DialogBody,
    DialogCloseTrigger,
    DialogContent,
    DialogHeader,
    DialogRoot,
    DialogTitle,
} from '../components/ui/dialog';
import { MobileBottomSheet } from '../components/ui/MobileBottomSheet';
import { LibraryGrid } from '../features/library/LibraryGrid';
import { ClipboardAddDialog } from '../features/library/ClipboardAddDialog';

const AddVideoForm = lazy(() =>
    import('../features/library/AddVideoForm').then((m) => ({ default: m.AddVideoForm })),
);
import { ContinueWatchingSection } from '../features/library/ContinueWatchingSection';
import { computeContinueWatchingItems } from '../features/library/continueWatching';
import {
    buildLibrarySearchParams,
    countActiveFilters,
    DEFAULT_LIBRARY_FILTERS,
    filterAndSortLibraryItems,
    parseLibrarySearchParams,
    type LibraryFilterState,
    type LibrarySort,
    type LibraryStatusFilter,
    type TagFilter,
} from '../features/library/libraryFilters';
import { OnboardingWelcome } from '../features/library/OnboardingWelcome';
import {
    isOnboardingDone,
    markOnboardingDone,
    SAMPLE_PLAYLIST_URL,
    setOnboardingVisibleOnScreen,
} from '../features/library/onboardingState';
import { getSubjectTagMeta, useSubjectTags } from '../utils/subjectTags';
import { useClipboardYouTubeDetection } from '../hooks/useClipboardYouTubeDetection';
import { KNOWN_LIBRARY_ITEMS_KEY, useLibraryData } from '../hooks/useLibraryData';
import { safeGetStorage } from '../utils/storage';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { addVideoByUrl, importPlaylist } from '../services/youtube';
import { showErrorToast, showSuccessToast } from '../utils/toast';
import { exportBackupToFile } from '../db/backup';
import {
    dismissBackupReminder,
    shouldShowBackupReminder,
} from '../db/backupReminder';

const STATUS_OPTIONS: { value: LibraryStatusFilter; label: string }[] = [
    { value: 'all', label: 'All' },
    { value: 'unwatched', label: 'Unwatched' },
    { value: 'in_progress', label: 'In progress' },
    { value: 'completed', label: 'Completed' },
    { value: 'favorites', label: 'Favorites' },
    { value: 'playlists', label: 'Playlists' },
];

const SORT_OPTIONS: { value: LibrarySort; label: string }[] = [
    { value: 'recent', label: 'Sort: Recently Added' },
    { value: 'recently_watched', label: 'Sort: Recently Watched' },
    { value: 'progress', label: 'Sort: Progress' },
    { value: 'title', label: 'Sort: Title (A–Z)' },
    { value: 'duration', label: 'Sort: Duration' },
];

function getStatusLabel(status: LibraryStatusFilter): string {
    return STATUS_OPTIONS.find((o) => o.value === status)?.label ?? status;
}

function getTagLabel(tag: TagFilter): string {
    if (tag === 'all') return 'All Subjects';
    return getSubjectTagMeta(tag).label;
}

export function LibraryPage() {
    const { videos, playlists, latestActivityByVideo, isLoading, loadData, actions } =
        useLibraryData();
    const subjectTags = useSubjectTags(videos.map((v) => v.tag));
    const isOnline = useOnlineStatus();
    const [searchParams, setSearchParams] = useSearchParams();
    const isDesktop = useBreakpointValue({ base: false, md: true }) ?? true;

    const urlFilters = useMemo(() => parseLibrarySearchParams(searchParams), [searchParams]);

    const [searchInput, setSearchInput] = useState<string>(() => urlFilters.q);
    const debouncedSearch = useDebouncedValue(searchInput, 300);

    const [isFiltersOpen, setIsFiltersOpen] = useState(false);
    const [draftStatus, setDraftStatus] = useState<LibraryStatusFilter>(urlFilters.status);
    const [draftTag, setDraftTag] = useState<TagFilter>(urlFilters.tag);
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [onboardingDismissed, setOnboardingDismissed] = useState(() => isOnboardingDone());
    const [isLoadingSample, setIsLoadingSample] = useState(false);

    const [isAddingFromClipboard, setIsAddingFromClipboard] = useState(false);
    const [clipboardAddError, setClipboardAddError] = useState<string | null>(null);
    const [backupReminderDismissed, setBackupReminderDismissed] = useState(false);

    const searchInputRef = useRef<HTMLInputElement | null>(null);
    const filterContainerRef = useRef<HTMLDivElement | null>(null);

    const updateUrlFilters = useCallback(
        (patch: Partial<LibraryFilterState>, replace = false) => {
            const next: LibraryFilterState = {
                ...urlFilters,
                ...patch,
            };
            setSearchParams(buildLibrarySearchParams(next), { replace });
        },
        [urlFilters, setSearchParams],
    );

    // Keep URL ?q= in sync with debounced search
    useEffect(() => {
        const trimmedInput = debouncedSearch.trim();
        const trimmedUrl = urlFilters.q.trim();
        if (trimmedInput !== trimmedUrl) {
            updateUrlFilters({ q: debouncedSearch }, true);
        }
    }, [debouncedSearch, urlFilters.q, updateUrlFilters]);

    // Sync local search input on browser Back / Forward navigation
    useEffect(() => {
        const onPopState = () => {
            const parsed = parseLibrarySearchParams(
                new URLSearchParams(window.location.search),
            );
            setSearchInput(parsed.q);
        };
        window.addEventListener('popstate', onPopState);
        return () => window.removeEventListener('popstate', onPopState);
    }, []);

    // Close desktop filter popover on outside click or Escape
    useEffect(() => {
        if (!isFiltersOpen || !isDesktop) return;
        const handlePointerDown = (e: MouseEvent) => {
            if (
                filterContainerRef.current &&
                !filterContainerRef.current.contains(e.target as Node)
            ) {
                setIsFiltersOpen(false);
            }
        };
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsFiltersOpen(false);
        };
        document.addEventListener('mousedown', handlePointerDown);
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [isFiltersOpen, isDesktop]);

    // Global library keyboard shortcuts: Ctrl/Cmd+K -> focus search, Ctrl/Cmd+Shift+A -> Add
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const key = e.key.toLowerCase();
            if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === 'k') {
                e.preventDefault();
                searchInputRef.current?.focus();
                searchInputRef.current?.select();
            } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && key === 'a') {
                e.preventDefault();
                setIsAddOpen(true);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    const {
        detectedContent,
        isLoading: isClipboardLoading,
        error: clipboardError,
        dismiss: dismissClipboard,
    } = useClipboardYouTubeDetection();

    const handleClipboardDismiss = useCallback(() => {
        setClipboardAddError(null);
        dismissClipboard();
    }, [dismissClipboard]);

    const handleClipboardAdd = useCallback(async () => {
        if (!detectedContent) return;
        if (!isOnline) {
            const msg =
                "You're offline. Connect to the internet to add new YouTube videos or playlists.";
            setClipboardAddError(msg);
            showErrorToast('Offline', msg);
            return;
        }
        setIsAddingFromClipboard(true);
        setClipboardAddError(null);
        try {
            const added =
                detectedContent.type === 'video'
                    ? await addVideoByUrl(detectedContent.url)
                    : await importPlaylist(detectedContent.url);
            dismissClipboard();
            markOnboardingDone();
            setOnboardingDismissed(true);
            showSuccessToast('Added to library', added.title);
            void loadData();
        } catch (err) {
            const msg = err instanceof Error ? err.message : 'Failed to add from clipboard';
            setClipboardAddError(msg);
            showErrorToast('Could not add to library', msg);
        } finally {
            setIsAddingFromClipboard(false);
        }
    }, [detectedContent, dismissClipboard, loadData, isOnline]);

    const effectiveQuery = searchInput === '' ? '' : debouncedSearch;
    const effectiveState: LibraryFilterState = useMemo(
        () => ({
            q: effectiveQuery,
            status: urlFilters.status,
            tag: urlFilters.tag,
            sort: urlFilters.sort,
        }),
        [effectiveQuery, urlFilters.status, urlFilters.tag, urlFilters.sort],
    );

    const hasAnyLibraryItems = useMemo(
        () =>
            playlists.length > 0 ||
            videos.some((v) => v.sourceType === 'manual' || !v.playlistId),
        [videos, playlists],
    );

    const showOnboarding = isLoading
        ? !onboardingDismissed && safeGetStorage(KNOWN_LIBRARY_ITEMS_KEY) !== '1'
        : !hasAnyLibraryItems && !onboardingDismissed;

    useEffect(() => {
        setOnboardingVisibleOnScreen(showOnboarding);
        return () => setOnboardingVisibleOnScreen(false);
    }, [showOnboarding]);

    const handleDismissOnboarding = useCallback(() => {
        markOnboardingDone();
        setOnboardingDismissed(true);
    }, []);

    const handleTrySample = useCallback(async () => {
        if (!SAMPLE_PLAYLIST_URL.trim() || !isOnline || isLoadingSample) return;
        setIsLoadingSample(true);
        try {
            const added = await importPlaylist(SAMPLE_PLAYLIST_URL.trim());
            markOnboardingDone();
            setOnboardingDismissed(true);
            showSuccessToast('Sample playlist added', added.title);
            void loadData();
        } catch (err) {
            showErrorToast(
                'Could not load sample playlist',
                err instanceof Error ? err.message : 'Please try again.',
            );
        } finally {
            setIsLoadingSample(false);
        }
    }, [isOnline, isLoadingSample, loadData]);

    const continueWatchingItems = useMemo(
        () => computeContinueWatchingItems(videos, playlists, latestActivityByVideo, 6),
        [videos, playlists, latestActivityByVideo],
    );

    const orderedItems = useMemo(
        () =>
            filterAndSortLibraryItems({
                videos,
                playlists,
                latestActivityByVideo,
                state: effectiveState,
            }),
        [videos, playlists, latestActivityByVideo, effectiveState],
    );

    const activeFilterCount = countActiveFilters(urlFilters);
    const hasSearchOrFilters =
        effectiveQuery.trim().length > 0 || activeFilterCount > 0;

    const handleResetFilters = useCallback(() => {
        setSearchInput('');
        setDraftStatus('all');
        setDraftTag('all');
        setSearchParams(buildLibrarySearchParams(DEFAULT_LIBRARY_FILTERS));
    }, [setSearchParams]);

    const handleToggleFilters = () => {
        if (!isFiltersOpen) {
            setDraftStatus(urlFilters.status);
            setDraftTag(urlFilters.tag);
        }
        setIsFiltersOpen((prev) => !prev);
    };

    const handleApplyMobileFilters = () => {
        updateUrlFilters({ status: draftStatus, tag: draftTag });
        setIsFiltersOpen(false);
    };

    const handleResetMobileFilters = () => {
        setDraftStatus('all');
        setDraftTag('all');
        updateUrlFilters({ status: 'all', tag: 'all' });
        setIsFiltersOpen(false);
    };

    const renderFilterFields = (
        statusVal: LibraryStatusFilter,
        tagVal: TagFilter,
        onStatusSelect: (s: LibraryStatusFilter) => void,
        onTagSelect: (t: TagFilter) => void,
    ) => (
        <Flex direction="column" gap={4}>
            <Box>
                <Text
                    fontSize="xs"
                    fontWeight="600"
                    color="var(--text-secondary)"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    mb={2}
                >
                    Status
                </Text>
                <Flex wrap="wrap" gap={1.5}>
                    {STATUS_OPTIONS.map((opt) => {
                        const active = statusVal === opt.value;
                        return (
                            <Button
                                key={opt.value}
                                type="button"
                                size="xs"
                                borderRadius="full"
                                px={3}
                                minH={{ base: '34px', md: '28px' }}
                                bg={active ? 'var(--accent)' : 'var(--bg-tertiary)'}
                                color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                borderWidth="1px"
                                borderColor={active ? 'var(--accent)' : 'var(--border-color)'}
                                _hover={{
                                    bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)',
                                    color: active ? 'var(--bg-primary)' : 'var(--text-primary)',
                                }}
                                onClick={() => onStatusSelect(opt.value)}
                            >
                                {opt.label}
                            </Button>
                        );
                    })}
                </Flex>
            </Box>

            <Box>
                <Text
                    fontSize="xs"
                    fontWeight="600"
                    color="var(--text-secondary)"
                    textTransform="uppercase"
                    letterSpacing="0.06em"
                    mb={2}
                >
                    Subject Tag
                </Text>
                <Flex wrap="wrap" gap={1.5}>
                    <Button
                        type="button"
                        size="xs"
                        borderRadius="full"
                        px={3}
                        minH={{ base: '34px', md: '28px' }}
                        bg={tagVal === 'all' ? 'var(--accent)' : 'var(--bg-tertiary)'}
                        color={tagVal === 'all' ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                        borderWidth="1px"
                        borderColor={tagVal === 'all' ? 'var(--accent)' : 'var(--border-color)'}
                        _hover={{
                            bg: tagVal === 'all' ? 'var(--accent-hover)' : 'var(--bg-hover)',
                            color: tagVal === 'all' ? 'var(--bg-primary)' : 'var(--text-primary)',
                        }}
                        onClick={() => onTagSelect('all')}
                    >
                        All Subjects
                    </Button>
                    {subjectTags.map((t) => {
                        const active = tagVal === t.value;
                        return (
                            <Button
                                key={t.value}
                                type="button"
                                size="xs"
                                borderRadius="full"
                                px={3}
                                minH={{ base: '34px', md: '28px' }}
                                bg={active ? 'var(--accent)' : 'var(--bg-tertiary)'}
                                color={active ? 'var(--bg-primary)' : 'var(--text-secondary)'}
                                borderWidth="1px"
                                borderColor={active ? 'var(--accent)' : 'var(--border-color)'}
                                _hover={{
                                    bg: active ? 'var(--accent-hover)' : 'var(--bg-hover)',
                                    color: active ? 'var(--bg-primary)' : 'var(--text-primary)',
                                }}
                                onClick={() => onTagSelect(t.value)}
                            >
                                {t.label}
                            </Button>
                        );
                    })}
                </Flex>
            </Box>
        </Flex>
    );

    return (
        <Box w="100%" py={{ base: 5, md: 7 }} px={{ base: 3, md: 6 }}>
            <Box maxW="1280px" mx="auto">
                {/* Page Title */}
                <Flex
                    direction={{ base: 'column', sm: 'row' }}
                    align={{ base: 'flex-start', sm: 'center' }}
                    justify="space-between"
                    gap={2}
                    mb={5}
                >
                    <Box>
                        <Flex align="center" gap={2.5} mb={1}>
                            <Library size={22} color="var(--text-primary)" />
                            <Heading size="lg" color="var(--text-primary)">
                                Library
                            </Heading>
                        </Flex>
                        <Text color="var(--text-secondary)" fontSize="sm">
                            Your distraction-free study videos and playlists.
                        </Text>
                    </Box>
                    <Text
                        fontSize="xs"
                        color="var(--text-secondary)"
                        fontVariantNumeric="tabular-nums"
                        aria-live="polite"
                    >
                        {orderedItems.length} {orderedItems.length === 1 ? 'item' : 'items'}
                    </Text>
                </Flex>

                {/* Unified Single Toolbar: Search · Filters · Sort · Add */}
                <Flex
                    direction={{ base: 'column', md: 'row' }}
                    align={{ base: 'stretch', md: 'center' }}
                    gap={2.5}
                    mb={activeFilterCount > 0 ? 3 : 5}
                >
                    {/* 1. Search Input */}
                    <Box position="relative" flex={1} minW={0}>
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
                            value={searchInput}
                            onChange={(e) => setSearchInput(e.target.value)}
                            placeholder="Search your library..."
                            aria-label="Search your library"
                            pl={10}
                            pr={searchInput ? 9 : 16}
                            size="md"
                            bg="var(--bg-secondary)"
                            borderColor="var(--border-color)"
                            color="var(--text-primary)"
                            _placeholder={{ color: 'var(--text-secondary)' }}
                            _focus={{
                                borderColor: 'var(--accent)',
                                boxShadow: '0 0 0 1px var(--accent)',
                            }}
                            _hover={{ borderColor: 'var(--border-hover)' }}
                            borderRadius="lg"
                        />
                        {searchInput ? (
                            <IconButton
                                type="button"
                                aria-label="Clear search"
                                size="xs"
                                variant="ghost"
                                position="absolute"
                                right={2}
                                top="50%"
                                transform="translateY(-50%)"
                                color="var(--text-secondary)"
                                _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                onClick={() => {
                                    setSearchInput('');
                                    updateUrlFilters({ q: '' }, true);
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
                                    ⌘K
                                </Text>
                            </Box>
                        )}
                    </Box>

                    {/* Toolbar right cluster: Filters · Sort · Add */}
                    <Flex gap={2} align="center" wrap="wrap">
                        {/* 2. Filters Button + Desktop Popover */}
                        <Box position="relative" ref={filterContainerRef}>
                            <Button
                                type="button"
                                size="md"
                                variant="outline"
                                bg={activeFilterCount > 0 ? 'var(--bg-active)' : 'var(--bg-secondary)'}
                                borderColor={
                                    activeFilterCount > 0
                                        ? 'var(--border-hover)'
                                        : 'var(--border-color)'
                                }
                                color="var(--text-primary)"
                                _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                                onClick={handleToggleFilters}
                                aria-expanded={isFiltersOpen}
                                aria-label={
                                    activeFilterCount > 0
                                        ? `Filters, ${activeFilterCount} active`
                                        : 'Filters'
                                }
                                px={3.5}
                                gap={2}
                            >
                                <SlidersHorizontal size={15} />
                                <Text fontSize="sm">Filters</Text>
                                {activeFilterCount > 0 && (
                                    <Flex
                                        align="center"
                                        justify="center"
                                        minW="18px"
                                        h="18px"
                                        px={1}
                                        borderRadius="full"
                                        bg="var(--accent)"
                                        color="var(--bg-primary)"
                                        fontSize="2xs"
                                        fontWeight="700"
                                        fontVariantNumeric="tabular-nums"
                                    >
                                        {activeFilterCount}
                                    </Flex>
                                )}
                            </Button>

                            {isDesktop && isFiltersOpen && (
                                <Box
                                    position="absolute"
                                    right={0}
                                    top="calc(100% + 8px)"
                                    w="340px"
                                    p={4}
                                    bg="var(--bg-secondary)"
                                    borderWidth="1px"
                                    borderColor="var(--border-hover)"
                                    borderRadius="xl"
                                    boxShadow="0 16px 40px rgba(0, 0, 0, 0.55)"
                                    zIndex={30}
                                    role="dialog"
                                    aria-label="Filter library"
                                >
                                    {renderFilterFields(
                                        urlFilters.status,
                                        urlFilters.tag,
                                        (nextStatus) => updateUrlFilters({ status: nextStatus }),
                                        (nextTag) => updateUrlFilters({ tag: nextTag }),
                                    )}
                                    {activeFilterCount > 0 && (
                                        <Flex justify="flex-end" mt={4} pt={3} borderTopWidth="1px" borderColor="var(--border-color)">
                                            <Button
                                                type="button"
                                                size="xs"
                                                variant="ghost"
                                                color="var(--text-secondary)"
                                                _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                                                onClick={() => {
                                                    updateUrlFilters({ status: 'all', tag: 'all' });
                                                    setIsFiltersOpen(false);
                                                }}
                                            >
                                                Reset filters
                                            </Button>
                                        </Flex>
                                    )}
                                </Box>
                            )}
                        </Box>

                        {/* 3. Sort Dropdown */}
                        <select
                            aria-label="Sort library"
                            value={urlFilters.sort}
                            onChange={(e) =>
                                updateUrlFilters({ sort: e.target.value as LibrarySort })
                            }
                            style={{
                                height: '40px',
                                backgroundColor: 'var(--bg-secondary)',
                                color: 'var(--text-primary)',
                                border: '1px solid var(--border-color)',
                                borderRadius: '8px',
                                padding: '0 12px',
                                fontSize: '13px',
                                cursor: 'pointer',
                            }}
                        >
                            {SORT_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>

                        {/* 4. Add Button */}
                        <Button
                            type="button"
                            size="md"
                            bg="var(--accent)"
                            color="var(--bg-primary)"
                            _hover={{ bg: 'var(--accent-hover)' }}
                            onClick={() => setIsAddOpen(true)}
                            px={4}
                            gap={1.5}
                            fontWeight="600"
                            flexShrink={0}
                            title="Add video or playlist (Ctrl/Cmd+Shift+A)"
                        >
                            <Plus size={16} />
                            Add
                        </Button>
                    </Flex>
                </Flex>

                {/* Active Filter Chips */}
                {activeFilterCount > 0 && (
                    <Flex align="center" gap={2} wrap="wrap" mb={5}>
                        {urlFilters.status !== 'all' && (
                            <Flex
                                align="center"
                                gap={1.5}
                                px={2.5}
                                py={1}
                                borderRadius="full"
                                bg="var(--bg-secondary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                fontSize="xs"
                                color="var(--text-primary)"
                            >
                                <Text>Status: {getStatusLabel(urlFilters.status)}</Text>
                                <IconButton
                                    type="button"
                                    aria-label={`Remove status filter ${getStatusLabel(urlFilters.status)}`}
                                    size="2xs"
                                    variant="ghost"
                                    color="var(--text-secondary)"
                                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                    onClick={() => updateUrlFilters({ status: 'all' })}
                                >
                                    <X size={12} />
                                </IconButton>
                            </Flex>
                        )}
                        {urlFilters.tag !== 'all' && (
                            <Flex
                                align="center"
                                gap={1.5}
                                px={2.5}
                                py={1}
                                borderRadius="full"
                                bg="var(--bg-secondary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                fontSize="xs"
                                color="var(--text-primary)"
                            >
                                <Text>Subject: {getTagLabel(urlFilters.tag)}</Text>
                                <IconButton
                                    type="button"
                                    aria-label={`Remove subject filter ${getTagLabel(urlFilters.tag)}`}
                                    size="2xs"
                                    variant="ghost"
                                    color="var(--text-secondary)"
                                    _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                                    onClick={() => updateUrlFilters({ tag: 'all' })}
                                >
                                    <X size={12} />
                                </IconButton>
                            </Flex>
                        )}
                        <Button
                            type="button"
                            size="xs"
                            variant="ghost"
                            color="var(--text-secondary)"
                            _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                            onClick={handleResetFilters}
                        >
                            Clear all
                        </Button>
                    </Flex>
                )}

                {/* Auto-backup reminder (>10 videos, never exported or >30 days ago; max 1/week) */}
                {!backupReminderDismissed &&
                    !isLoading &&
                    shouldShowBackupReminder(videos.length) && (
                        <Flex
                            align="center"
                            justify="space-between"
                            gap={3}
                            wrap="wrap"
                            mb={5}
                            px={3.5}
                            py={2.5}
                            bg="rgba(245, 158, 11, 0.1)"
                            borderWidth="1px"
                            borderColor="rgba(245, 158, 11, 0.28)"
                            borderRadius="lg"
                        >
                            <Text fontSize="xs" color="#fde68a">
                                Back up your library and study history as JSON so your progress stays safe across browser clears.
                            </Text>
                            <Flex align="center" gap={2}>
                                <Button
                                    type="button"
                                    size="xs"
                                    bg="var(--accent)"
                                    color="var(--bg-primary)"
                                    _hover={{ bg: 'var(--accent-hover)' }}
                                    px={3}
                                    gap={1.5}
                                    onClick={() => {
                                        void exportBackupToFile()
                                            .then(() => {
                                                setBackupReminderDismissed(true);
                                                showSuccessToast('Backup exported');
                                            })
                                            .catch(() => {
                                                showErrorToast('Could not export backup');
                                            });
                                    }}
                                >
                                    <Download size={12} />
                                    Export backup
                                </Button>
                                <Button
                                    type="button"
                                    size="xs"
                                    variant="ghost"
                                    color="#fde68a"
                                    _hover={{ bg: 'rgba(245, 158, 11, 0.18)' }}
                                    aria-label="Dismiss backup reminder for 7 days"
                                    onClick={() => {
                                        dismissBackupReminder();
                                        setBackupReminderDismissed(true);
                                    }}
                                >
                                    <X size={14} />
                                </Button>
                            </Flex>
                        </Flex>
                    )}

                {/* Continue Watching Section (hidden when empty or when searching/filtering) */}
                {!hasSearchOrFilters && !showOnboarding && (
                    <ContinueWatchingSection items={continueWatchingItems} />
                )}

                {/* First-Run Onboarding or Main Library Grid */}
                {showOnboarding ? (
                    <OnboardingWelcome
                        isOnline={isOnline}
                        isLoadingSample={isLoadingSample}
                        onPasteLink={() => setIsAddOpen(true)}
                        onTrySample={() => void handleTrySample()}
                        onDismiss={handleDismissOnboarding}
                    />
                ) : (
                    <LibraryGrid
                        items={orderedItems}
                        searchQuery={effectiveQuery.trim()}
                        isLoading={isLoading}
                        activeFilter={urlFilters.status}
                        hasAnyItems={hasAnyLibraryItems}
                        isOnline={isOnline}
                        onResetFilters={handleResetFilters}
                        onOpenAdd={() => setIsAddOpen(true)}
                        onUpdate={() => void loadData()}
                        actions={actions}
                    />
                )}
            </Box>

            {/* Mobile Filter Bottom Sheet */}
            {!isDesktop && (
                <MobileBottomSheet
                    open={isFiltersOpen}
                    title="Filter Library"
                    onClose={() => setIsFiltersOpen(false)}
                >
                    <Flex direction="column" gap={5}>
                        {renderFilterFields(
                            draftStatus,
                            draftTag,
                            setDraftStatus,
                            setDraftTag,
                        )}
                        <Flex gap={2.5} pt={2}>
                            <Button
                                type="button"
                                flex={1}
                                variant="outline"
                                borderColor="var(--border-color)"
                                color="var(--text-primary)"
                                _hover={{ bg: 'var(--bg-hover)' }}
                                onClick={handleResetMobileFilters}
                            >
                                Reset
                            </Button>
                            <Button
                                type="button"
                                flex={1}
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                onClick={handleApplyMobileFilters}
                                fontWeight="600"
                            >
                                Apply
                            </Button>
                        </Flex>
                    </Flex>
                </MobileBottomSheet>
            )}

            {/* Add Video/Playlist Dialog (Desktop) / Bottom Sheet (Mobile) */}
            {isDesktop ? (
                <DialogRoot
                    open={isAddOpen}
                    onOpenChange={(e) => {
                        if (!e.open) setIsAddOpen(false);
                    }}
                    placement="center"
                    size="md"
                >
                    <DialogContent
                        bg="var(--bg-secondary)"
                        borderColor="var(--border-color)"
                        borderWidth="1px"
                        borderRadius="xl"
                        boxShadow="xl"
                        p={5}
                    >
                        <DialogHeader pt={0} pb={3} pr={8}>
                            <DialogTitle color="var(--text-primary)" fontSize="md" fontWeight="600">
                                Add YouTube Video or Playlist
                            </DialogTitle>
                        </DialogHeader>
                        <DialogCloseTrigger
                            top={4}
                            right={4}
                            color="var(--text-secondary)"
                            _hover={{ color: 'var(--text-primary)', bg: 'var(--bg-hover)' }}
                        />
                        <DialogBody p={0}>
                            <Text fontSize="xs" color="var(--text-secondary)" mb={3}>
                                Paste a YouTube video URL, playlist URL, or 11-character video ID.
                            </Text>
                            {isAddOpen && (
                                <Suspense fallback={<Box h="72px" bg="var(--bg-tertiary)" borderRadius="md" />}>
                                    <AddVideoForm
                                        autoFocus={isAddOpen}
                                        onAdded={() => {
                                            markOnboardingDone();
                                            setOnboardingDismissed(true);
                                            setIsAddOpen(false);
                                            void loadData();
                                        }}
                                    />
                                </Suspense>
                            )}
                        </DialogBody>
                    </DialogContent>
                </DialogRoot>
            ) : (
                <MobileBottomSheet
                    open={isAddOpen}
                    title="Add Video or Playlist"
                    onClose={() => setIsAddOpen(false)}
                >
                    <Text fontSize="xs" color="var(--text-secondary)" mb={3}>
                        Paste a YouTube video URL, playlist URL, or video ID.
                    </Text>
                    {isAddOpen && (
                        <Suspense fallback={<Box h="72px" bg="var(--bg-tertiary)" borderRadius="md" />}>
                            <AddVideoForm
                                autoFocus={isAddOpen}
                                onAdded={() => {
                                    markOnboardingDone();
                                    setOnboardingDismissed(true);
                                    setIsAddOpen(false);
                                    void loadData();
                                }}
                            />
                        </Suspense>
                    )}
                </MobileBottomSheet>
            )}

            <ClipboardAddDialog
                content={detectedContent}
                isLoading={isClipboardLoading}
                error={clipboardAddError ?? clipboardError}
                onConfirm={handleClipboardAdd}
                onDismiss={handleClipboardDismiss}
                isAdding={isAddingFromClipboard}
            />
        </Box>
    );
}
