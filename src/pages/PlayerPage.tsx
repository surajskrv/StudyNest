import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Flex, Text, useBreakpointValue } from '@chakra-ui/react';
import type { Video, VideoNote } from '../db/db';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import { PlayerHeader } from '../features/player/PlayerHeader';
import { FocusModeBar } from '../features/player/FocusModeBar';
import { PlayerMain } from '../features/player/PlayerMain';
import { PlayerDetails } from '../features/player/PlayerDetails';
import { InThisVideoPanel } from '../features/player/InThisVideoPanel';
import { VideoNotesPanel } from '../features/player/VideoNotesPanel';
import { MobileBottomSheet } from '../components/ui/MobileBottomSheet';
import { useSessionTracker } from '../hooks/useSessionTracker';
import { useTheaterAndFocus } from '../hooks/useTheaterAndFocus';
import { useFocusMode } from '../hooks/useFocusMode';
import { useStudySummary } from '../hooks/useStudySummary';
import { usePlayerVideo } from '../hooks/usePlayerVideo';
import { usePlayerState } from '../hooks/usePlayerState';

export function PlayerPage() {
    const { videoId } = useParams<{ videoId: string }>();
    const navigate = useNavigate();

    const [displaySeconds, setDisplaySeconds] = useState(0);
    const [videoNotes, setVideoNotes] = useState<VideoNote[]>([]);
    const [sidePanelOpen, setSidePanelOpen] = useState(true);
    const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
    const isDesktop = useBreakpointValue({ base: false, lg: true }) ?? true;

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
    const { dailyGoalMinutes } = useStudySummary(videoId);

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
    } = usePlayerVideo({
        videoId,
        getFocusedSeconds,
        onVideoLoaded: handleVideoLoaded,
    });

    const player = usePlayerState({
        videoId,
        video,
        playerRef,
        playerWrapperRef,
        focusMode,
        onToggleFocusMode: toggleFocusMode,
        onExitFocusMode: exitFocusMode,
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

    if (!videoId) {
        return (
            <Box maxW="960px" mx="auto" py={{ base: 5, md: 8 }} px={{ base: 3, md: 4 }}>
                <Text color="var(--text-muted)">No video selected.</Text>
            </Box>
        );
    }

    const hasSideContent =
        chapters.length > 0 || (Boolean(video?.playlistId) && siblingVideos.length > 1);
    const showDesktopSidePanel = !focusMode && isDesktop && hasSideContent && sidePanelOpen;
    const liveTodaySeconds = todayBaselineSeconds + displaySeconds;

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
                        onOpenSidePanel={() => {
                            if (isDesktop) setSidePanelOpen(true);
                            else setMobileSheetOpen(true);
                        }}
                        onToggleStrictFocus={toggleStrictFocus}
                        onToggleTheaterMode={toggleTheaterMode}
                        onToggleFocusMode={toggleFocusMode}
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
                            captionsEnabled={player.captionsEnabled}
                            currentTime={player.currentTime}
                            duration={player.videoDuration}
                            chapters={chapters}
                            notes={videoNotes}
                            volume={player.volume}
                            isMuted={player.isMuted}
                            playbackRate={player.playbackRate}
                            hasPrev={Boolean(prevVideo)}
                            hasNext={Boolean(nextVideo)}
                            hudMessage={player.hudMessage}
                            hudControlsVisible={player.hudControlsVisible}
                            onBumpHud={player.bumpFullscreenHud}
                            onHideHud={() => player.setHudControlsVisible(false)}
                            onPlayerReady={player.handlePlayerReady}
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
                            onToggleCaptions={player.handleToggleCaptions}
                            onOpenChapters={() => {
                                if (player.isFullscreen) {
                                    void player.toggleFullscreen();
                                }
                                if (isDesktop) setSidePanelOpen(true);
                                else setMobileSheetOpen(true);
                            }}
                            onToggleTheater={toggleTheaterMode}
                            onToggleFullscreen={() => void player.toggleFullscreen()}
                        />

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
                                    onToggleWatched={() => void handleToggleWatched()}
                                    onSelectTag={(tag) => void handleTagClick(tag)}
                                    onSetLoopA={player.handleSetLoopA}
                                    onSetLoopB={player.handleSetLoopB}
                                    onClearLoop={player.handleClearLoop}
                                />

                                <VideoNotesPanel
                                    videoId={videoId}
                                    getCurrentTime={() => playerRef.current?.getCurrentTime?.() ?? 0}
                                    onSeek={player.handleSeekTo}
                                    onNotesChange={setVideoNotes}
                                />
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
        </Box>
    );
}
