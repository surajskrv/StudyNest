import { useEffect, useRef, type RefObject } from 'react';
import { Box } from '@chakra-ui/react';
import type { VideoChapter, VideoNote } from '../../db/db';
import { PlayerEmbed, type YouTubePlayer } from './PlayerEmbed';
import { PlayerYouTubeBar } from './PlayerYouTubeBar';
import { LectureCompleteOverlay, PlayerHudToast } from './PlayerOverlays';
import { VOLUME_STEP } from './playerConstants';
import { CompactErrorFallback, ErrorBoundary } from '../../components/ErrorBoundary';

interface PlayerMainProps {
    videoId: string;
    videoTitle: string;
    nextTitle?: string;
    playerWrapperRef: RefObject<HTMLDivElement | null>;
    isPlaying: boolean;
    isEnded: boolean;
    isFullscreen: boolean;
    theaterMode: boolean;
    focusMode?: boolean;
    miniPlayer?: boolean;
    captionsEnabled: boolean;
    currentTime: number;
    duration: number;
    chapters: VideoChapter[];
    notes: VideoNote[];
    volume: number;
    isMuted: boolean;
    playbackRate: number;
    loopA?: number | null;
    loopB?: number | null;
    hasPrev: boolean;
    hasNext: boolean;
    hudMessage: string | null;
    hudControlsVisible: boolean;
    sessionSeconds?: number;
    todayFocusedSeconds?: number;
    onBumpHud: () => void;
    onHideHud: () => void;
    onPlayerReady: (player: YouTubePlayer) => void;
    onPlayerDestroy?: () => void;
    onStateChange: (state: number) => void;
    onPlaybackRateChange: (rate: number) => void;
    onTogglePlayPause: () => void;
    onPrevVideo: () => void;
    onNextVideo: () => void;
    onSeekRelative: (deltaSeconds: number) => void;
    onSeekTo: (seconds: number) => void;
    onToggleMute: () => void;
    onVolumeChange: (volume: number) => void;
    onStepVolume: (delta: number) => void;
    onSetSpeed: (rate: number) => void;
    onSetLoopA?: () => void;
    onSetLoopB?: () => void;
    onClearLoop?: () => void;
    onPrevChapter?: () => void;
    onNextChapter?: () => void;
    onToggleCaptions: () => void;
    onOpenChapters: () => void;
    onToggleTheater: () => void;
    onToggleMiniPlayer?: () => void;
    onToggleFullscreen: () => void;
    onBackToLibrary?: () => void;
    onRemoveVideo?: () => void;
}

export function PlayerMain({
    videoId,
    videoTitle,
    nextTitle,
    playerWrapperRef,
    isPlaying,
    isEnded,
    isFullscreen,
    theaterMode,
    focusMode = false,
    miniPlayer = false,
    captionsEnabled,
    currentTime,
    duration,
    chapters,
    notes,
    volume,
    isMuted,
    playbackRate,
    loopA = null,
    loopB = null,
    hasPrev,
    hasNext,
    hudMessage,
    hudControlsVisible,
    sessionSeconds = 0,
    todayFocusedSeconds = 0,
    onBumpHud,
    onHideHud,
    onPlayerReady,
    onPlayerDestroy,
    onStateChange,
    onPlaybackRateChange,
    onTogglePlayPause,
    onPrevVideo,
    onNextVideo,
    onSeekRelative,
    onSeekTo,
    onToggleMute,
    onVolumeChange,
    onStepVolume,
    onSetSpeed,
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
    onPrevChapter,
    onNextChapter,
    onToggleCaptions,
    onOpenChapters,
    onToggleTheater,
    onToggleMiniPlayer,
    onToggleFullscreen,
    onBackToLibrary,
    onRemoveVideo,
}: PlayerMainProps) {
    const clickTimeoutRef = useRef<number | null>(null);

    useEffect(() => {
        return () => {
            if (clickTimeoutRef.current !== null) {
                window.clearTimeout(clickTimeoutRef.current);
            }
        };
    }, []);

    return (
        <Box
            ref={playerWrapperRef}
            tabIndex={-1}
            position="relative"
            w="100%"
            h={isFullscreen ? '100vh' : 'auto'}
            bg="black"
            borderRadius={isFullscreen ? 'none' : 'xl'}
            overflow="hidden"
            outline="none"
            onMouseMove={onBumpHud}
            onMouseLeave={() => {
                if (isPlaying) onHideHud();
            }}
        >
            <ErrorBoundary
                resetKeys={[videoId]}
                fallback={({ reset }) => (
                    <CompactErrorFallback
                        label="Video player couldn't be displayed"
                        onRetry={reset}
                        minH="240px"
                    />
                )}
            >
                <PlayerEmbed
                    videoId={videoId}
                    isFullscreen={isFullscreen}
                    hasNext={hasNext}
                    onPlayerReady={onPlayerReady}
                    onPlayerDestroy={onPlayerDestroy}
                    onStateChange={onStateChange}
                    onPlaybackRateChange={onPlaybackRateChange}
                    onRemoveVideo={onRemoveVideo}
                    onNextVideo={onNextVideo}
                />
            </ErrorBoundary>

            {/* Interactive video canvas: keeps focus in StudyNest for arrow/F keys & double-click fullscreen */}
            <Box
                position="absolute"
                inset={0}
                zIndex={4}
                cursor="pointer"
                onClick={() => {
                    playerWrapperRef.current?.focus({ preventScroll: true });
                    if (clickTimeoutRef.current !== null) {
                        window.clearTimeout(clickTimeoutRef.current);
                    }
                    clickTimeoutRef.current = window.setTimeout(() => {
                        clickTimeoutRef.current = null;
                        onTogglePlayPause();
                    }, 200);
                }}
                onDoubleClick={(e) => {
                    e.preventDefault();
                    if (clickTimeoutRef.current !== null) {
                        window.clearTimeout(clickTimeoutRef.current);
                        clickTimeoutRef.current = null;
                    }
                    playerWrapperRef.current?.focus({ preventScroll: true });
                    onToggleFullscreen();
                }}
                onWheel={(e) => {
                    if (!isFullscreen && !e.shiftKey) return;
                    onStepVolume(e.deltaY < 0 ? VOLUME_STEP : -VOLUME_STEP);
                }}
            />

            {hudMessage && <PlayerHudToast message={hudMessage} />}

            <PlayerYouTubeBar
                visible={!isPlaying || hudControlsVisible}
                isPlaying={isPlaying}
                isFullscreen={isFullscreen}
                theaterMode={theaterMode}
                focusMode={focusMode}
                miniPlayer={miniPlayer}
                captionsEnabled={captionsEnabled}
                currentTime={currentTime}
                duration={duration}
                chapters={chapters}
                notes={notes}
                volume={volume}
                isMuted={isMuted}
                playbackRate={playbackRate}
                loopA={loopA}
                loopB={loopB}
                hasPrev={hasPrev}
                hasNext={hasNext}
                onTogglePlayPause={onTogglePlayPause}
                onPrevVideo={onPrevVideo}
                onNextVideo={onNextVideo}
                onSeekRelative={onSeekRelative}
                onSeekTo={onSeekTo}
                onToggleMute={onToggleMute}
                onVolumeChange={onVolumeChange}
                onSetSpeed={onSetSpeed}
                onSetLoopA={onSetLoopA}
                onSetLoopB={onSetLoopB}
                onClearLoop={onClearLoop}
                onPrevChapter={onPrevChapter}
                onNextChapter={onNextChapter}
                onToggleCaptions={onToggleCaptions}
                onOpenChapters={onOpenChapters}
                onToggleTheater={onToggleTheater}
                onToggleMiniPlayer={onToggleMiniPlayer}
                onToggleFullscreen={onToggleFullscreen}
            />

            {isEnded && (
                <LectureCompleteOverlay
                    title={videoTitle}
                    isFullscreen={isFullscreen}
                    hasNext={hasNext}
                    nextTitle={nextTitle}
                    sessionSeconds={sessionSeconds}
                    todayFocusedSeconds={todayFocusedSeconds}
                    notesCount={notes.length}
                    onReplay={() => onSeekTo(0)}
                    onNext={onNextVideo}
                    onBackToLibrary={onBackToLibrary}
                />
            )}
        </Box>
    );
}
