import { Suspense, lazy, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { ChakraProvider, defaultSystem, Box, Flex, Heading, SimpleGrid, Text, Button } from '@chakra-ui/react';
import { Download, RefreshCw, WifiOff, X, AlertTriangle } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavBar } from './components/NavBar';
import { LibraryPage } from './pages/LibraryPage';
import {
    loadAnalyticsPage,
    loadNotFoundPage,
    loadPlayerPage,
    loadPlaylistPage,
    loadSearchPage,
    scheduleIdleRoutePrefetch,
} from './routes/prefetch';
import { SkeletonCard } from './features/library/SkeletonCard';

const PlayerPage = lazy(loadPlayerPage);
const AnalyticsPage = lazy(loadAnalyticsPage);
const PlaylistPage = lazy(loadPlaylistPage);
const SearchPage = lazy(loadSearchPage);
const NotFoundPage = lazy(loadNotFoundPage);

function RouteLoadingFallback() {
    return (
        <Box maxW="1280px" mx="auto" py={{ base: 5, md: 7 }} px={{ base: 3, md: 6 }}>
            <Box h="28px" w="200px" bg="var(--bg-secondary)" borderRadius="md" mb={5} />
            <SimpleGrid columns={{ base: 1, sm: 2, md: 3, lg: 4 }} gap={{ base: 3, md: 4 }}>
                {Array.from({ length: 4 }).map((_, i) => (
                    <SkeletonCard key={i} />
                ))}
            </SimpleGrid>
        </Box>
    );
}
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useIsOnboardingVisible } from './features/library/onboardingState';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { initializeVideoLogSync } from './services/videoLogSync';
import { initializePlaylistAutoSync } from './services/playlistAutoSync';
import { flushPendingDeletes } from './services/pendingDeletes';
import { AppToaster } from './components/ui/Toaster';
import {
    applySwUpdate,
    dismissSwUpdateBanner,
    maybeApplySwUpdateOnLibraryNavigation,
    useSwUpdate,
} from './services/swUpdate';
import { clearChunkFailureAndRetry, useChunkFailure } from './services/chunkRecovery';
import { useDbHealth } from './db/dbHealth';
import { DbRecoveryScreen } from './db/DbRecoveryScreen';
import { flushQueuedOfflineLinks } from './services/offlineAddQueue';
import { notifyCrossTabDbChange } from './services/crossTab';
import { showSuccessToast } from './utils/toast';
import { recoverStaleOpenSession } from './hooks/sessionAccounting';

function InstallBanner() {
    const { canPrompt, promptInstall, dismiss } = useInstallPrompt();
    const isOnboardingVisible = useIsOnboardingVisible();
    if (!canPrompt || isOnboardingVisible) return null;

    return (
        <Flex
            bg="var(--bg-tertiary)"
            borderBottomWidth="1px"
            borderColor="var(--border-color)"
            px={4}
            py={{ base: 2.5, md: 2 }}
            align="center"
            justify="center"
            gap={3}
            wrap="wrap"
        >
            <Text fontSize="sm" color="var(--text-secondary)">
                Install StudyNest for offline access
            </Text>
            <Button
                padding="5px"
                size="xs"
                bg="var(--accent)"
                color="var(--bg-primary)"
                _hover={{ bg: 'var(--accent-hover)' }}
                onClick={() => void promptInstall()}
            >
                <Download size={12} />
                Install
            </Button>
            <Button
                size="xs"
                variant="ghost"
                color="var(--text-secondary)"
                _hover={{ bg: 'var(--bg-hover)' }}
                onClick={dismiss}
                aria-label="Dismiss install banner"
            >
                <X size={14} />
            </Button>
        </Flex>
    );
}

function OfflineBanner() {
    const isOnline = useOnlineStatus();
    if (isOnline) return null;

    return (
        <Flex
            bg="rgba(245, 158, 11, 0.12)"
            borderBottomWidth="1px"
            borderColor="rgba(245, 158, 11, 0.28)"
            px={4}
            py={2}
            align="center"
            justify="center"
            gap={2}
            textAlign="center"
        >
            <WifiOff size={14} color="#fbbf24" style={{ flexShrink: 0 }} />
            <Text fontSize="xs" color="#fde68a">
                You&apos;re offline — your saved library and study progress are available locally.
            </Text>
        </Flex>
    );
}

function SwUpdateBanner() {
    const { needRefresh, dismissed, applying } = useSwUpdate();
    if (!needRefresh || dismissed) return null;

    return (
        <Flex
            role="status"
            aria-live="polite"
            bg="rgba(59, 130, 246, 0.14)"
            borderBottomWidth="1px"
            borderColor="rgba(59, 130, 246, 0.3)"
            px={4}
            py={2}
            align="center"
            justify="center"
            gap={3}
            wrap="wrap"
        >
            <Text fontSize="sm" color="var(--text-primary)">
                A new version is ready.
            </Text>
            <Button
                size="xs"
                bg="var(--accent)"
                color="var(--bg-primary)"
                _hover={{ bg: 'var(--accent-hover)' }}
                onClick={() => void applySwUpdate()}
                loading={applying}
                px={3}
                gap={1.5}
            >
                <RefreshCw size={12} />
                Refresh
            </Button>
            <Button
                size="xs"
                variant="ghost"
                color="var(--text-secondary)"
                _hover={{ bg: 'var(--bg-hover)' }}
                onClick={dismissSwUpdateBanner}
                aria-label="Dismiss update notification"
            >
                <X size={14} />
            </Button>
        </Flex>
    );
}

function ChunkFailureScreen({ message }: { message: string }) {
    return (
        <Flex minH="100vh" bg="var(--bg-primary)" color="var(--text-primary)" align="center" justify="center" p={6}>
            <Box
                maxW="440px"
                w="100%"
                p={6}
                bg="var(--bg-secondary)"
                borderWidth="1px"
                borderColor="var(--border-color)"
                borderRadius="xl"
                textAlign="center"
            >
                <Flex
                    w="48px"
                    h="48px"
                    mx="auto"
                    mb={4}
                    borderRadius="full"
                    bg="rgba(239, 68, 68, 0.12)"
                    align="center"
                    justify="center"
                >
                    <AlertTriangle size={24} color="#ef4444" />
                </Flex>
                <Heading size="md" mb={2}>Update required to load this page</Heading>
                <Text fontSize="sm" color="var(--text-secondary)" mb={5}>
                    {message || 'A newer version of StudyNest was deployed while this tab was open.'}
                </Text>
                <Flex gap={3} justify="center" wrap="wrap">
                    <Button
                        size="sm"
                        bg="var(--accent)"
                        color="var(--bg-primary)"
                        _hover={{ bg: 'var(--accent-hover)' }}
                        onClick={() => clearChunkFailureAndRetry(true)}
                        px={4}
                        gap={1.5}
                    >
                        <RefreshCw size={14} />
                        Reload App
                    </Button>
                    <Button
                        size="sm"
                        variant="outline"
                        borderColor="var(--border-color)"
                        color="var(--text-primary)"
                        _hover={{ bg: 'var(--bg-hover)' }}
                        onClick={() => {
                            clearChunkFailureAndRetry(false);
                            window.location.href = '/';
                        }}
                        px={4}
                    >
                        Go to Library
                    </Button>
                </Flex>
            </Box>
        </Flex>
    );
}

function AppContent() {
    const location = useLocation();
    const navigate = useNavigate();
    const prevPathRef = useRef(location.pathname);

    useEffect(() => initializeVideoLogSync(), []);
    useEffect(() => initializePlaylistAutoSync((path) => navigate(path)), [navigate]);
    useEffect(() => scheduleIdleRoutePrefetch(), []);
    useEffect(() => {
        void recoverStaleOpenSession();
    }, []);

    useEffect(() => {
        if (prevPathRef.current !== location.pathname) {
            const prevPath = prevPathRef.current;
            prevPathRef.current = location.pathname;
            void flushPendingDeletes();
            maybeApplySwUpdateOnLibraryNavigation(prevPath, location.pathname);
        }
    }, [location.pathname]);

    useEffect(() => {
        const handlePageHide = () => {
            void flushPendingDeletes();
        };
        const handleOnline = () => {
            void flushQueuedOfflineLinks().then(({ added }) => {
                if (added > 0) {
                    notifyCrossTabDbChange('library');
                    showSuccessToast(
                        added === 1 ? 'Added 1 queued item' : `Added ${added} queued items`,
                        'Synced links you saved while offline.',
                    );
                }
            });
        };
        if (typeof navigator !== 'undefined' && navigator.onLine !== false) {
            handleOnline();
        }
        window.addEventListener('pagehide', handlePageHide);
        window.addEventListener('online', handleOnline);
        return () => {
            window.removeEventListener('pagehide', handlePageHide);
            window.removeEventListener('online', handleOnline);
        };
    }, []);

    const routeResetKey = `${location.pathname}${location.search}`;
    const wrapRoute = (element: React.ReactNode, needsSuspense = true) => (
        <ErrorBoundary resetKeys={[routeResetKey]} onNavigateHome={() => navigate('/')}>
            {needsSuspense ? (
                <Suspense fallback={<RouteLoadingFallback />}>{element}</Suspense>
            ) : (
                element
            )}
        </ErrorBoundary>
    );

    return (
        <Box minH="100vh" display="flex" flexDirection="column" bg="var(--bg-primary)">
            <NavBar />
            <SwUpdateBanner />
            <OfflineBanner />
            <InstallBanner />
            <Box flex={1}>
                <Routes>
                    <Route path="/" element={wrapRoute(<LibraryPage />, false)} />
                    <Route path="/playlist/:playlistId" element={wrapRoute(<PlaylistPage />)} />
                    <Route path="/watch/:videoId" element={wrapRoute(<PlayerPage />)} />
                    <Route path="/search" element={wrapRoute(<SearchPage />)} />
                    <Route path="/analytics" element={wrapRoute(<AnalyticsPage />)} />
                    <Route path="*" element={wrapRoute(<NotFoundPage />)} />
                </Routes>
            </Box>
        </Box>
    );
}

export default function App() {
    const chunkFailure = useChunkFailure();
    const dbHealth = useDbHealth();

    return (
        <ChakraProvider value={defaultSystem}>
            <ErrorBoundary>
                {chunkFailure ? (
                    <ChunkFailureScreen message={chunkFailure.message} />
                ) : dbHealth.status !== 'ok' ? (
                    <DbRecoveryScreen health={dbHealth} />
                ) : (
                    <BrowserRouter>
                        <AppContent />
                        <AppToaster />
                        <Analytics />
                    </BrowserRouter>
                )}
            </ErrorBoundary>
        </ChakraProvider>
    );
}
