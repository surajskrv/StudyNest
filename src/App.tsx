import { useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { ChakraProvider, defaultSystem, Box, Flex, Text, Button } from '@chakra-ui/react';
import { Download, WifiOff, X } from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NavBar } from './components/NavBar';
import { LibraryPage } from './pages/LibraryPage';
import { PlayerPage } from './pages/PlayerPage';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { PlaylistPage } from './pages/PlaylistPage';
import { SearchPage } from './pages/SearchPage';
import { useInstallPrompt } from './hooks/useInstallPrompt';
import { useIsOnboardingVisible } from './features/library/onboardingState';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { initializeVideoLogSync } from './services/videoLogSync';
import { initializePlaylistAutoSync } from './services/playlistAutoSync';
import { flushPendingDeletes } from './services/pendingDeletes';
import { AppToaster } from './components/ui/Toaster';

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

function AppContent() {
    const location = useLocation();
    const navigate = useNavigate();
    const prevPathRef = useRef(location.pathname);

    useEffect(() => initializeVideoLogSync(), []);
    useEffect(() => initializePlaylistAutoSync((path) => navigate(path)), [navigate]);

    useEffect(() => {
        if (prevPathRef.current !== location.pathname) {
            prevPathRef.current = location.pathname;
            void flushPendingDeletes();
        }
    }, [location.pathname]);

    useEffect(() => {
        const handlePageHide = () => {
            void flushPendingDeletes();
        };
        window.addEventListener('pagehide', handlePageHide);
        return () => window.removeEventListener('pagehide', handlePageHide);
    }, []);

    return (
        <Box minH="100vh" display="flex" flexDirection="column" bg="var(--bg-primary)">
            <NavBar />
            <OfflineBanner />
            <InstallBanner />
            <Box flex={1}>
                <Routes>
                    <Route path="/" element={<LibraryPage />} />
                    <Route path="/playlist/:playlistId" element={<PlaylistPage />} />
                    <Route path="/watch/:videoId" element={<PlayerPage />} />
                    <Route path="/search" element={<SearchPage />} />
                    <Route path="/analytics" element={<AnalyticsPage />} />
                </Routes>
            </Box>
        </Box>
    );
}

export default function App() {
    return (
        <ChakraProvider value={defaultSystem}>
            <ErrorBoundary>
                <BrowserRouter>
                    <AppContent />
                    <AppToaster />
                    <Analytics />
                </BrowserRouter>
            </ErrorBoundary>
        </ChakraProvider>
    );
}
