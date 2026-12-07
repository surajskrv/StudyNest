import { Suspense, lazy, useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Button, Flex, Heading, Text, useBreakpointValue } from '@chakra-ui/react';
import { Maximize2, Plus, VideoOff } from 'lucide-react';
import { deleteVideo, type Video, type VideoNote } from '../db/db';
import { notifyCrossTabDbChange } from '../services/crossTab';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import { PlayerHeader } from '../features/player/PlayerHeader';
import { FocusModeBar } from '../features/player/FocusModeBar';
import { PlayerMain } from '../features/player/PlayerMain';
import { PlayerDetails } from '../features/player/PlayerDetails';
import { InThisVideoPanel } from '../features/player/InThisVideoPanel';
import { VideoNotesPanel } from '../features/player/VideoNotesPanel';

const SessionSummaryDialog = lazy(() =>
    import('../features/player/SessionSummaryDialog').then((m) => ({
        default: m.SessionSummaryDialog,
    })),
);
const ShortcutsHelpDialog = lazy(() =>
    import('../features/player/ShortcutsHelpDialog').then((m) => ({
        default: m.ShortcutsHelpDialog,
    })),
);
import { FocusTimerWidget } from '../features/study/FocusTimerWidget';
import { useFocusTimer } from '../features/study/useFocusTimer';
import { MobileBottomSheet } from '../components/ui/MobileBottomSheet';
import { useSessionTracker } from '../hooks/useSessionTracker';
import { useTheaterAndFocus } from '../hooks/useTheaterAndFocus';
import { useFocusMode } from '../hooks/useFocusMode';
import { useStudySummary } from '../hooks/useStudySummary';
import { usePlayerVideo } from '../hooks/usePlayerVideo';
import { usePlayerState } from '../hooks/usePlayerState';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { CompactErrorFallback, ErrorBoundary } from '../components/ErrorBoundary';
import { addVideoByUrl } from '../services/youtube';
import { showErrorToast, showSuccessToast } from '../utils/toast';

export function PlayerPage() {
    const { videoId } = useParams<{ videoId: string }>();
    const navigate = useNavigate();

    const [displaySeconds, setDisplaySeconds] = useState(0);
    const [videoNotes, setVideoNotes] = useState<VideoNote[]>([]);
    const [sidePanelOpen, setSidePanelOpen] = useState(true);
    const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
    const [miniPlayer, setMiniPlayer] = useState(false);
    const [summaryOpen, setSummaryOpen] = useState(false);
    const [shortcutsOpen, setShortcutsOpen] = useState(false);
    const [addingMissingVideo, setAddingMissingVideo] = useState(false);
    const isDesktop = useBreakpointValue({ base: false, lg: true }) ?? true;
    const isOnline = useOnlineStatus();

    const playerRef = useRef<YouTubePlayer | null>(null);
    const playerWrapperRef = useRef<HTMLDivElement | null>(null);
    const onVideoLoadedRef = useRef<
        ((loaded: Video | null, metadataDuration?: number) => void) | null
    >(null);

    const { onPlaybackRateChange, getFocusedSeconds, isActive } = useSessionTracker(
        videoId ?? null,
        playerRef,
    );

    const { strictFocus, theaterMode, toggleStrictFocus, toggleTheaterMode } =
        useTheaterAndFocus(playerRef);
    const { focusMode, toggleFocusMode, exitFocusMode } = useFocusMode();
    const { dailyGoalMinutes } = useStudySummary();

    const focusTimer = useFocusTimer({
        onTimerComplete: (pauseVideo) => {
            if (pauseVideo) {
                try {
                    playerRef.current?.pauseVideo?.();
                } catch {
                    // Ignore if player isn't ready
                }
            }
        },
    });

    const handleVideoLoaded = useCallback((loaded: Video | null, metadataDuration?: number) => {
        onVideoLoadedRef.current?.(loaded, metadataDuration);
    }, []);

    const {
        video,
        loading,
        loadError,
        activeTag,
        siblingVideos,
        chapters,
        todayBaselineSeconds,
        currentIndex,
        prevVideo,
        nextVideo,
        saveCurrentPosition,
        resetSavedPosition,
        syncLastSavedPosition,
        handleTagClick,
        handleToggleWatched,
        reloadVideo,
    } = usePlayerVideo({
        videoId,
        getFocusedSeconds,
        onVideoLoaded: handleVideoLoaded,
    });

    const player = usePlayerState({
        videoId,
        video,
        chapters,
        playerRef,
        playerWrapperRef,
        focusMode,
        onToggleFocusMode: () => {
            setMiniPlayer(false);
            toggleFocusMode();
        },
        onExitFocusMode: exitFocusMode,
        onToggleShortcutsHelp: () => setShortcutsOpen((prev) => !prev),
        onPlaybackRateTracked: onPlaybackRateChange,
        onSavePosition: saveCurrentPosition,
        onResetPositionOnEnd: resetSavedPosition,
        onSyncSavedPosition: syncLastSavedPosition,
    });

    useLayoutEffect(() => {
        onVideoLoadedRef.current = player.applyLoadedVideoState;
    }, [player.applyLoadedVideoState]);

    useEffect(() => {
        const interval = window.setInterval(() => {
            setDisplaySeconds(Math.round(getFocusedSeconds()));
        }, 1000);
        return () => window.clearInterval(interval);
    }, [getFocusedSeconds]);

    const navigateToSibling = useCallback(
        (targetId: string) => {
            void saveCurrentPosition(playerRef.current);
            navigate(`/watch/${targetId}`);
        },
        [navigate, saveCurrentPosition],
    );

    const backDestination = video?.playlistId ? `/playlist/${video.playlistId}` : '/';
    const backLabel = video?.playlistId ? 'Back to Playlist' : 'Back to Library';

    const handleBackRequest = useCallback(() => {
        if (displaySeconds >= 30) {
            setSummaryOpen(true);
            return;
        }
        void saveCurrentPosition(playerRef.current);
        navigate(backDestination);
    }, [displaySeconds, saveCurrentPosition, navigate, backDestination]);

    const handleConfirmLeave = useCallback(() => {
        setSummaryOpen(false);
        void saveCurrentPosition(playerRef.current);
        navigate(backDestination);
    }, [saveCurrentPosition, navigate, backDestination]);

    const handleRemoveCurrentVideo = useCallback(async () => {
        if (!videoId) return;
        try {
            await deleteVideo(videoId);
            notifyCrossTabDbChange('library');
            showSuccessToast('Removed from library');
            if (nextVideo) {
                navigate(`/watch/${nextVideo.id}`);
            } else {
                navigate(backDestination);
            }
        } catch {
            showErrorToast('Could not remove video from library');
        }
    }, [videoId, nextVideo, navigate, backDestination]);

    if (!videoId) {
        return (
            <Box maxW="960px" mx="auto" py={{ base: 5, md: 8 }} px={{ base: 3, md: 4 }}>
                <Text color="var(--text-muted)">No video selected.</Text>
            </Box>
        );
    }

    if (!loading && !loadError && !video) {
        const isValidVideoId = /^[a-zA-Z0-9_-]{11}$/.test(videoId);
        const handleAddMissingVideo = async () => {
            if (!isOnline || !isValidVideoId || addingMissingVideo) return;
            setAddingMissingVideo(true);
            try {
                await addVideoByUrl(videoId);
                await reloadVideo();
                showSuccessToast('Video added to library');
            } catch (err) {
                showErrorToast(
                    'Could not add video',
                    err instanceof Error ? err.message : undefined,
                );
            } finally {
                setAddingMissingVideo(false);
            }
        };

        return (
            <Box maxW="460px" mx="auto" py={10} px={4}>
                <Box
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
                        bg="var(--bg-tertiary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        align="center"
                        justify="center"
                        color="var(--text-secondary)"
                    >
                        <VideoOff size={22} aria-hidden="true" />
                    </Flex>
                    <Heading size="md" color="var(--text-primary)" mb={2}>
                        This video isn&apos;t in your library
                    </Heading>
                    <Text fontSize="sm" color="var(--text-secondary)" mb={5}>
                        It may have been removed or hasn&apos;t been added on this device yet.
                    </Text>
                    <Flex gap={2.5} justify="center" wrap="wrap">
                        {isValidVideoId && (
                            <Button
                                size="sm"
                                bg="var(--accent)"
                                color="var(--bg-primary)"
                                _hover={{ bg: 'var(--accent-hover)' }}
                                disabled={!isOnline || addingMissingVideo}
                                loading={addingMissingVideo}
                                title={
                                    isOnline
                                        ? 'Fetch and add this video to your library'
                                        : 'Connect to the internet to add this video'
                                }
                                onClick={() => void handleAddMissingVideo()}
                                px={4}
                                gap={1.5}
                            >
                                <Plus size={14} />
                                Add to library
                            </Button>
                        )}
                        <Button
                            size="sm"
                            variant={isValidVideoId ? 'outline' : 'solid'}
                            bg={isValidVideoId ? undefined : 'var(--accent)'}
                            color={isValidVideoId ? 'var(--text-primary)' : 'var(--bg-primary)'}
                            borderColor="var(--border-color)"
                            _hover={{ bg: isValidVideoId ? 'var(--bg-hover)' : 'var(--accent-hover)' }}
                            onClick={() => navigate('/')}
                            px={4}
                        >
                            Go to Library
                        </Button>
                        <Button
                            size="sm"
                            variant="ghost"
                            color="var(--text-secondary)"
                            _hover={{ bg: 'var(--bg-hover)', color: 'var(--text-primary)' }}
                            onClick={() => navigate(-1)}
                            px={3}
                        >
                            Go back
                        </Button>
                    </Flex>
                </Box>
            </Box>
        );
    }

    const hasSideContent =
        chapters.length > 0 || (Boolean(video?.playlistId) && siblingVideos.length > 1);
    const showDesktopSidePanel = !focusMode && isDesktop && hasSideContent && sidePanelOpen;
    const liveTodaySeconds = todayBaselineSeconds + displaySeconds;
    const isFloatingMini = miniPlayer && !focusMode && !player.isFullscreen;

    const timerNode = (
        <FocusTimerWidget
            durationMinutes={focusTimer.durationMinutes}
            secondsLeft={focusTimer.secondsLeft}
            isRunning={focusTimer.isRunning}
            isCompleted={focusTimer.isCompleted}
            pauseVideoOnEnd={focusTimer.pauseVideoOnEnd}
            progressPercent={focusTimer.progressPercent}
            onStart={focusTimer.start}
            onPause={focusTimer.pause}
            onReset={focusTimer.reset}
            onSelectMinutes={focusTimer.selectMinutes}
            onTogglePauseVideoOnEnd={focusTimer.togglePauseVideoOnEnd}
        />
    );

    return (
        <Box
            position={focusMode ? 'fixed' : 'relative'}
            inset={focusMode ? 0 : undefined}
            zIndex={focusMode ? 30 : undefined}
            bg={focusMode ? 'var(--bg-primary)' : 'transparent'}
            overflowY={focusMode ? 'auto' : undefined}
            display={focusMode ? 'flex' : 'block'}
            flexDirection={focusMode ? 'column' : undefined}
            transition="background-color 0.2s ease"
        >
            {focusMode && !player.isFullscreen && (
                <FocusModeBar
                    videoTitle={video?.title ?? 'Studying'}
                    todayFocusedSeconds={liveTodaySeconds}
                    dailyGoalMinutes={dailyGoalMinutes}
                    isTrackingActive={isActive()}
                    strictFocus={strictFocus}
                    siblingCount={siblingVideos.length}
                    currentIndex={currentIndex}
                    timerSlot={timerNode}
                    onToggleStrictFocus={toggleStrictFocus}
                    onExitFocusMode={exitFocusMode}
                />
            )}

            <Box
                maxW={
                    focusMode
                        ? { base: '100%', md: 'min(1160px, calc((100vh - 92px) * 16 / 9))' }
                        : theaterMode || showDesktopSidePanel
                          ? '1280px'
                          : '980px'
                }
                w="100%"
                mx="auto"
                py={focusMode ? { base: 2, md: 3 } : { base: 3, md: 5 }}
                px={{ base: 3, md: 6 }}
                my={focusMode ? 'auto' : undefined}
            >
                {!focusMode && (
                    <PlayerHeader
                        playlistId={video?.playlistId}
                        hasSideContent={hasSideContent}
                        sidePanelOpen={isDesktop ? sidePanelOpen : mobileSheetOpen}
                        strictFocus={strictFocus}
                        theaterMode={theaterMode}
                        focusMode={focusMode}
                        siblingCount={siblingVideos.length}
                        currentIndex={currentIndex}
                        prevVideo={prevVideo}
                        nextVideo={nextVideo}
                        timerSlot={timerNode}
                        onBackClick={handleBackRequest}
                        onOpenSidePanel={() => {
                            if (isDesktop) setSidePanelOpen(true);
                            else setMobileSheetOpen(true);
                        }}
                        onToggleStrictFocus={toggleStrictFocus}
                        onToggleTheaterMode={toggleTheaterMode}
                        onToggleFocusMode={() => {
                            setMiniPlayer(false);
                            toggleFocusMode();
                        }}
                        onOpenShortcutsHelp={() => setShortcutsOpen(true)}
                        onNavigateSibling={navigateToSibling}
                    />
                )}

                <Flex
                    direction={{
                        base: 'column',
                        lg: showDesktopSidePanel && !theaterMode ? 'row' : 'column',
                    }}
                    gap={5}
                    align="flex-start"
                >
                    <Box flex={1} w="100%" minW={0}>
                        {isFloatingMini && (
                            <Flex
                                align="center"
                                justify="space-between"
                                p={4}
                                bg="var(--bg-secondary)"
                                borderWidth="1px"
                                borderColor="var(--border-color)"
                                borderRadius="xl"
                                mb={2}
                            >
                                <Text fontSize="sm" color="var(--text-secondary)">
                                    Playing in Mini Player
                                </Text>
                                <Button
                                    size="xs"
                                    bg="var(--accent)"
                                    color="var(--bg-primary)"
                                    _hover={{ bg: 'var(--accent-hover)' }}
                                    onClick={() => setMiniPlayer(false)}
                                    gap={1.5}
                                    px={3}
                                >
                                    <Maximize2 size={13} />
                                    Restore
                                </Button>
                            </Flex>
                        )}

                        <Box
                            position={isFloatingMini ? 'fixed' : 'relative'}
                            bottom={isFloatingMini ? 4 : undefined}
                            right={isFloatingMini ? 4 : undefined}
                            w={isFloatingMini ? { base: '270px', sm: '360px' } : '100%'}
                            zIndex={isFloatingMini ? 35 : undefined}
                            boxShadow={isFloatingMini ? '0 16px 40px rgba(0,0,0,0.65)' : undefined}
                            borderRadius={isFloatingMini ? 'xl' : undefined}
                        >
                            <PlayerMain
                                videoId={videoId}
                                videoTitle={video?.title ?? 'Video finished'}
                                nextTitle={nextVideo?.title}
                                playerWrapperRef={playerWrapperRef}
                                isPlaying={player.isPlaying}
                                isEnded={player.isEnded}
                                isFullscreen={player.isFullscreen}
                                theaterMode={theaterMode}
                                focusMode={focusMode}
                                miniPlayer={isFloatingMini}
                                captionsEnabled={player.captionsEnabled}
                                currentTime={player.currentTime}
                                duration={player.videoDuration}
                                chapters={chapters}
                                notes={videoNotes}
                                volume={player.volume}
                                isMuted={player.isMuted}
                                playbackRate={player.playbackRate}
                                loopA={player.loopA}
                                loopB={player.loopB}
                                hasPrev={Boolean(prevVideo)}
                                hasNext={Boolean(nextVideo)}
                                hudMessage={player.hudMessage}
                                hudControlsVisible={player.hudControlsVisible}
                                sessionSeconds={displaySeconds}
                                todayFocusedSeconds={liveTodaySeconds}
                                onBumpHud={player.bumpFullscreenHud}
                                onHideHud={() => player.setHudControlsVisible(false)}
                                onPlayerReady={player.handlePlayerReady}
                                onPlayerDestroy={player.handlePlayerDestroy}
                                onStateChange={player.handleStateChange}
                                onPlaybackRateChange={(rate) => {
                                    player.setPlaybackRate(rate);
                                    onPlaybackRateChange(rate);
                                }}
                                onTogglePlayPause={player.handleTogglePlayPause}
                                onPrevVideo={() => prevVideo && navigateToSibling(prevVideo.id)}
                                onNextVideo={() => nextVideo && navigateToSibling(nextVideo.id)}
                                onSeekRelative={player.handleSeekRelative}
                                onSeekTo={player.handleSeekTo}
                                onToggleMute={player.handleToggleMute}
                                onVolumeChange={player.handleVolumeChange}
                                onStepVolume={player.handleStepVolume}
                                onSetSpeed={player.handleSetSpeed}
                                onSetLoopA={player.handleSetLoopA}
                                onSetLoopB={player.handleSetLoopB}
                                onClearLoop={player.handleClearLoop}
                                onPrevChapter={player.handlePrevChapter}
                                onNextChapter={player.handleNextChapter}
                                onToggleCaptions={player.handleToggleCaptions}
                                onOpenChapters={() => {
                                    if (player.isFullscreen) {
                                        void player.toggleFullscreen();
                                    }
                                    if (isDesktop) setSidePanelOpen(true);
                                    else setMobileSheetOpen(true);
                                }}
                                onToggleTheater={toggleTheaterMode}
                                onToggleMiniPlayer={() => setMiniPlayer((prev) => !prev)}
                                onToggleFullscreen={() => void player.toggleFullscreen()}
                                onBackToLibrary={handleConfirmLeave}
                                onRemoveVideo={() => void handleRemoveCurrentVideo()}
                            />
                        </Box>

                        {!focusMode && (
                            <>
                                <PlayerDetails
                                    video={video}
                                    loading={loading}
                                    loadError={loadError}
                                    activeTag={activeTag}
                                    isTrackingActive={isActive()}
                                    displaySeconds={displaySeconds}
                                    todayFocusedSeconds={liveTodaySeconds}
                                    dailyGoalMinutes={dailyGoalMinutes}
                                    loopA={player.loopA}
                                    loopB={player.loopB}
                                    chapters={chapters}
                                    currentTime={player.currentTime}
                                    onToggleWatched={() => void handleToggleWatched()}
                                    onSelectTag={(tag) => void handleTagClick(tag)}
                                    onSetLoopA={player.handleSetLoopA}
                                    onSetLoopB={player.handleSetLoopB}
                                    onClearLoop={player.handleClearLoop}
                                    onPrevChapter={player.handlePrevChapter}
                                    onNextChapter={player.handleNextChapter}
                                />

                                <ErrorBoundary
                                    resetKeys={[videoId]}
                                    fallback={({ reset }) => (
                                        <Box mt={5}>
                                            <CompactErrorFallback
                                                label="Notes couldn't be displayed"
                                                onRetry={reset}
                                            />
                                        </Box>
                                    )}
                                >
                                    <VideoNotesPanel
                                        key={videoId}
                                        videoId={videoId}
                                        videoTitle={video?.title}
                                        getCurrentTime={() => playerRef.current?.getCurrentTime?.() ?? 0}
                                        onSeek={player.handleSeekTo}
                                        onNotesChange={setVideoNotes}
                                    />
                                </ErrorBoundary>
                            </>
                        )}
                    </Box>

                    {showDesktopSidePanel && (
                        <InThisVideoPanel
                            videoId={videoId}
                            fallbackThumbnail={video?.thumbnailUrl}
                            chapters={chapters}
                            currentTime={player.currentTime}
                            duration={player.videoDuration}
                            playlistVideos={siblingVideos}
                            fullWidth={theaterMode}
                            onSeek={player.handleSeekTo}
                            onSelectLecture={navigateToSibling}
                            onClose={() => setSidePanelOpen(false)}
                        />
                    )}

                    {!focusMode && !isDesktop && hasSideContent && (
                        <MobileBottomSheet
                            open={mobileSheetOpen}
                            title="In this video"
                            onClose={() => setMobileSheetOpen(false)}
                        >
                            <InThisVideoPanel
                                videoId={videoId}
                                fallbackThumbnail={video?.thumbnailUrl}
                                chapters={chapters}
                                currentTime={player.currentTime}
                                duration={player.videoDuration}
                                playlistVideos={siblingVideos}
                                inBottomSheet
                                onSeek={(s) => {
                                    player.handleSeekTo(s);
                                    setMobileSheetOpen(false);
                                }}
                                onSelectLecture={(id) => {
                                    setMobileSheetOpen(false);
                                    navigateToSibling(id);
                                }}
                            />
                        </MobileBottomSheet>
                    )}
                </Flex>
            </Box>

            {summaryOpen && (
                <Suspense fallback={null}>
                    <SessionSummaryDialog
                        open={summaryOpen}
                        videoTitle={video?.title ?? 'Study Session'}
                        sessionSeconds={displaySeconds}
                        todayFocusedSeconds={liveTodaySeconds}
                        dailyGoalMinutes={dailyGoalMinutes}
                        notesCount={videoNotes.length}
                        hasNext={Boolean(nextVideo)}
                        backLabel={backLabel}
                        onStay={() => setSummaryOpen(false)}
                        onLeave={handleConfirmLeave}
                        onNextVideo={
                            nextVideo
                                ? () => {
                                      setSummaryOpen(false);
                                      navigateToSibling(nextVideo.id);
                                  }
                                : undefined
                        }
                    />
                </Suspense>
            )}

            {shortcutsOpen && (
                <Suspense fallback={null}>
                    <ShortcutsHelpDialog open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
                </Suspense>
            )}
        </Box>
    );
}
