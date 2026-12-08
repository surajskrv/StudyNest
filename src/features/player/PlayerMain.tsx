import { useEffect, useRef, useState, type RefObject } from 'react';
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
    const lastTouchTimeRef = useRef(0);
    const lastTapRef = useRef<{ time: number; xRatio: number } | null>(null);
    const [errorVideoId, setErrorVideoId] = useState<string | null>(null);
    const hasEmbedError = errorVideoId === videoId;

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
                    key={videoId}
                    videoId={videoId}
                    isFullscreen={isFullscreen}
                    hasNext={hasNext}
                    onPlayerReady={onPlayerReady}
                    onPlayerDestroy={onPlayerDestroy}
                    onStateChange={onStateChange}
                    onPlaybackRateChange={onPlaybackRateChange}
                    onError={(err) => setErrorVideoId(err ? videoId : null)}
                    onRemoveVideo={onRemoveVideo}
                    onNextVideo={onNextVideo}
                />
            </ErrorBoundary>

            {/* Interactive video canvas: hidden on embed error so recovery buttons remain clickable */}
            {!hasEmbedError && (
                <Box
                    position="absolute"
                    inset={0}
                    zIndex={4}
                    cursor="pointer"
                    onPointerDown={(e) => {
                        if (e.pointerType === 'touch') {
                            lastTouchTimeRef.current = Date.now();
                        }
                    }}
                    onClick={(e) => {
                        playerWrapperRef.current?.focus({ preventScroll: true });
                        const now = Date.now();
                        const isTouch = now - lastTouchTimeRef.current < 500;
                        const rect = e.currentTarget.getBoundingClientRect();
                        const xRatio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;

                        if (isTouch && lastTapRef.current && now - lastTapRef.current.time < 280) {
                            const prevRatio = lastTapRef.current.xRatio;
                            if (xRatio < 0.35 && prevRatio < 0.35) {
                                if (clickTimeoutRef.current !== null) {
                                    window.clearTimeout(clickTimeoutRef.current);
                                    clickTimeoutRef.current = null;
                                }
                                lastTapRef.current = { time: now, xRatio };
                                onBumpHud();
                                onSeekRelative(-10);
                                return;
                            }
                            if (xRatio > 0.65 && prevRatio > 0.65) {
                                if (clickTimeoutRef.current !== null) {
                                    window.clearTimeout(clickTimeoutRef.current);
                                    clickTimeoutRef.current = null;
                                }
                                lastTapRef.current = { time: now, xRatio };
                                onBumpHud();
                                onSeekRelative(10);
                                return;
                            }
                        }

                        if (isTouch) {
                            lastTapRef.current = { time: now, xRatio };
                            onBumpHud();
                        }

                        if (clickTimeoutRef.current !== null) {
                            window.clearTimeout(clickTimeoutRef.current);
                        }
                        clickTimeoutRef.current = window.setTimeout(() => {
                            clickTimeoutRef.current = null;
                            onTogglePlayPause();
                        }, 210);
                    }}
                    onDoubleClick={(e) => {
                        e.preventDefault();
                        if (Date.now() - lastTouchTimeRef.current < 500) {
                            const rect = e.currentTarget.getBoundingClientRect();
                            const xRatio = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
                            if (xRatio < 0.35 || xRatio > 0.65) return;
                        }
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
            )}

            {hudMessage && !hasEmbedError && <PlayerHudToast message={hudMessage} />}

            {!hasEmbedError && (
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
            )}

            {isEnded && (
                <LectureCompleteOverlay
                    key={videoId}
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
