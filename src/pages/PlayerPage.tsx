import { useState, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Box, Flex, Text } from '@chakra-ui/react';
import type { Video, VideoNote } from '../db/db';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import { PlayerHeader } from '../features/player/PlayerHeader';
import { PlayerMain } from '../features/player/PlayerMain';
import { PlayerDetails } from '../features/player/PlayerDetails';
import { InThisVideoPanel } from '../features/player/InThisVideoPanel';
import { VideoNotesPanel } from '../features/player/VideoNotesPanel';
import { useSessionTracker } from '../hooks/useSessionTracker';
import { useTheaterAndFocus } from '../hooks/useTheaterAndFocus';
import { usePlayerVideo } from '../hooks/usePlayerVideo';
import { usePlayerState } from '../hooks/usePlayerState';

export function PlayerPage() {
    const { videoId } = useParams<{ videoId: string }>();
    const navigate = useNavigate();

    const [displaySeconds, setDisplaySeconds] = useState(0);
    const [videoNotes, setVideoNotes] = useState<VideoNote[]>([]);
    const [sidePanelOpen, setSidePanelOpen] = useState(true);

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
    const showSidePanel = hasSideContent && sidePanelOpen;

    return (
        <Box
            maxW={theaterMode || showSidePanel ? '1280px' : '980px'}
            mx="auto"
            py={{ base: 3, md: 5 }}
            px={{ base: 3, md: 6 }}
        >
            <PlayerHeader
                playlistId={video?.playlistId}
                hasSideContent={hasSideContent}
                sidePanelOpen={sidePanelOpen}
                strictFocus={strictFocus}
                theaterMode={theaterMode}
                siblingCount={siblingVideos.length}
                currentIndex={currentIndex}
                prevVideo={prevVideo}
                nextVideo={nextVideo}
                onOpenSidePanel={() => setSidePanelOpen(true)}
                onToggleStrictFocus={toggleStrictFocus}
                onToggleTheaterMode={toggleTheaterMode}
                onNavigateSibling={navigateToSibling}
            />

            <Flex
                direction={{ base: 'column', lg: showSidePanel && !theaterMode ? 'row' : 'column' }}
                gap={5}
                align="flex-start"
            >
                <Box flex={1} w="100%" minW={0}>
                    <PlayerMain
                        videoId={videoId}
                        videoTitle={video?.title ?? 'Video finished'}
                        playerWrapperRef={playerWrapperRef}
                        isPlaying={player.isPlaying}
                        isEnded={player.isEnded}
                        isFullscreen={player.isFullscreen}
                        theaterMode={theaterMode}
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
                            setSidePanelOpen(true);
                        }}
                        onToggleTheater={toggleTheaterMode}
                        onToggleFullscreen={() => void player.toggleFullscreen()}
                    />

                    <PlayerDetails
                        video={video}
                        loading={loading}
                        loadError={loadError}
                        activeTag={activeTag}
                        isTrackingActive={isActive()}
                        displaySeconds={displaySeconds}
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
                </Box>

                {showSidePanel && (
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
            </Flex>
        </Box>
    );
}
