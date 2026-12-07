import { useEffect, useRef, useState, useLayoutEffect, useMemo } from 'react';
import { Box, Flex, Text, Button } from '@chakra-ui/react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

declare global {
    interface Window {
        onYouTubeIframeAPIReady?: () => void;
        YT?: {
            Player: new (
                elementId: string,
                config: {
                    events: {
                        onReady?: (event: { target: YouTubePlayer }) => void;
                        onStateChange?: (event: { data: number }) => void;
                        onPlaybackRateChange?: (event: { data: number }) => void;
                        onError?: (event: { data: number }) => void;
                    };
                },
            ) => YouTubePlayer;
            PlayerState: {
                UNSTARTED: number;
                ENDED: number;
                PLAYING: number;
                PAUSED: number;
                BUFFERING: number;
                CUED: number;
            };
        };
    }
}

export interface YouTubePlayer {
    destroy(): void;
    playVideo(): void;
    pauseVideo(): void;
    getPlayerState(): number;
    getPlaybackRate(): number;
    setPlaybackRate(suggestedRate: number): void;
    getAvailablePlaybackRates(): number[];
    getCurrentTime(): number;
    getDuration(): number;
    seekTo(seconds: number, allowSeekAhead?: boolean): void;
    getVolume(): number;
    setVolume(volume: number): void;
    mute(): void;
    unMute(): void;
    isMuted(): boolean;
    loadModule?(moduleName: string): void;
    unloadModule?(moduleName: string): void;
    setOption?(moduleName: string, option: string, value: unknown): void;
}

type PlayerError =
    | 'api_load_failed'
    | 'video_not_found'
    | 'embed_not_allowed'
    | 'playback_error'
    | null;

const ERROR_MESSAGES: Record<NonNullable<PlayerError>, { title: string; description: string }> = {
    api_load_failed: {
        title: 'Failed to load player',
        description: 'Could not load the YouTube player. Check your internet connection and try again.',
    },
    video_not_found: {
        title: 'Video not found',
        description: 'This video may have been removed or made private.',
    },
    embed_not_allowed: {
        title: 'Playback restricted',
        description: 'This video cannot be played in embedded players. Try watching on YouTube directly.',
    },
    playback_error: {
        title: 'Playback error',
        description: 'An error occurred while playing the video. Please try again.',
    },
};

interface PlayerEmbedProps {
    videoId: string;
    isFullscreen?: boolean;
    onPlayerReady?: (player: YouTubePlayer) => void;
    onPlayerDestroy?: () => void;
    onStateChange?: (state: number) => void;
    onPlaybackRateChange?: (rate: number) => void;
    onError?: (error: PlayerError) => void;
}

let ytApiLoaded = false;
let ytApiLoadPromise: Promise<void> | null = null;

function loadYTApi(): Promise<void> {
    if (ytApiLoaded && window.YT) return Promise.resolve();
    if (ytApiLoadPromise) return ytApiLoadPromise;

    ytApiLoadPromise = new Promise<void>((resolve, reject) => {
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';

        const timeout = setTimeout(() => {
            ytApiLoadPromise = null;
            reject(new Error('YouTube API load timeout'));
        }, 15000);

        const prev = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
            clearTimeout(timeout);
            ytApiLoaded = true;
            prev?.();
            resolve();
        };

        tag.onerror = () => {
            clearTimeout(timeout);
            ytApiLoadPromise = null;
            reject(new Error('Failed to load YouTube API'));
        };

        document.head.appendChild(tag);
    });

    return ytApiLoadPromise;
}

export function PlayerEmbed({
    videoId,
    isFullscreen = false,
    onPlayerReady,
    onPlayerDestroy,
    onStateChange,
    onPlaybackRateChange,
    onError,
}: PlayerEmbedProps) {
    const playerRef = useRef<YouTubePlayer | null>(null);
    const [error, setError] = useState<PlayerError>(null);
    const [readyIframeId, setReadyIframeId] = useState<string | null>(null);
    const [loadedIframeId, setLoadedIframeId] = useState<string | null>(null);
    const [retryKey, setRetryKey] = useState(0);

    const iframeId = useMemo(
        () => `yt-player-${videoId}-${retryKey}`,
        [videoId, retryKey],
    );
    const isLoading = readyIframeId !== iframeId && error === null;

    const embedSrc = useMemo(() => {
        const params = new URLSearchParams({
            autoplay: '0',
            controls: '0',
            enablejsapi: '1',
            origin: window.location.origin,
            modestbranding: '1',
            rel: '0',
            iv_load_policy: '3',
            cc_load_policy: '0',
            disablekb: '0',
            fs: '0',
            playsinline: '1',
        });
        return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?${params.toString()}`;
    }, [videoId]);

    // Store callbacks in refs to avoid re-triggering effects
    const onPlayerReadyRef = useRef(onPlayerReady);
    const onPlayerDestroyRef = useRef(onPlayerDestroy);
    const onStateChangeRef = useRef(onStateChange);
    const onPlaybackRateChangeRef = useRef(onPlaybackRateChange);
    const onErrorRef = useRef(onError);

    useLayoutEffect(() => {
        onPlayerReadyRef.current = onPlayerReady;
        onPlayerDestroyRef.current = onPlayerDestroy;
        onStateChangeRef.current = onStateChange;
        onPlaybackRateChangeRef.current = onPlaybackRateChange;
        onErrorRef.current = onError;
    });

    const handleRetry = () => {
        setError(null);
        setReadyIframeId(null);
        setLoadedIframeId(null);
        ytApiLoadPromise = null;
        ytApiLoaded = false;
        setRetryKey((k) => k + 1);
    };

    useEffect(() => {
        if (loadedIframeId !== iframeId) return;

        let cancelled = false;
        let player: YouTubePlayer | null = null;
        let readyTimeout: number | null = null;

        const clearReadyTimeout = () => {
            if (readyTimeout !== null) {
                window.clearTimeout(readyTimeout);
                readyTimeout = null;
            }
        };

        const handleError = (err: PlayerError) => {
            if (cancelled) return;
            clearReadyTimeout();
            setError(err);
            setReadyIframeId(iframeId);
            onErrorRef.current?.(err);
        };

        readyTimeout = window.setTimeout(() => {
            handleError('api_load_failed');
        }, 15000);

        void loadYTApi()
            .then(() => {
                if (cancelled || !window.YT) return;
                const iframeEl = document.getElementById(iframeId);
                if (!iframeEl) return;

                try {
                    player = new window.YT.Player(iframeId, {
                        events: {
                            onReady: (event) => {
                                if (cancelled) return;
                                clearReadyTimeout();
                                playerRef.current = event.target;
                                setReadyIframeId(iframeId);
                                setError(null);
                                onPlayerReadyRef.current?.(event.target);
                            },
                            onStateChange: (event) => {
                                onStateChangeRef.current?.(event.data);
                            },
                            onPlaybackRateChange: (event) => {
                                onPlaybackRateChangeRef.current?.(event.data);
                            },
                            onError: (event) => {
                                const code = event.data;
                                if (code === 100 || code === 2) {
                                    handleError('video_not_found');
                                } else if (code === 101 || code === 150) {
                                    handleError('embed_not_allowed');
                                } else {
                                    handleError('playback_error');
                                }
                            },
                        },
                    });

                    playerRef.current = player;
                } catch {
                    handleError('playback_error');
                }
            })
            .catch(() => {
                handleError('api_load_failed');
            });

        return () => {
            cancelled = true;
            clearReadyTimeout();
            if (player) {
                try {
                    player.destroy();
                } catch {
                    // Ignore cleanup errors
                }
            }
            playerRef.current = null;
            onPlayerDestroyRef.current?.();
        };
    }, [iframeId, loadedIframeId]);

    if (error) {
        const errorInfo = ERROR_MESSAGES[error];
        return (
            <Box
                w="100%"
                mx="auto"
                css={{ aspectRatio: '16 / 9' }}
                bg="var(--bg-secondary)"
                borderRadius="xl"
                borderWidth="1px"
                borderColor="var(--border-color)"
            >
                <Flex
                    direction="column"
                    align="center"
                    justify="center"
                    h="100%"
                    p={6}
                    textAlign="center"
                >
                    <Box p={3} borderRadius="full" bg="rgba(239, 68, 68, 0.1)" mb={4}>
                        <AlertTriangle size={32} color="#ef4444" />
                    </Box>
                    <Text fontSize="lg" fontWeight="600" color="var(--text-primary)" mb={2}>
                        {errorInfo.title}
                    </Text>
                    <Text fontSize="sm" color="var(--text-secondary)" mb={4} maxW="400px">
                        {errorInfo.description}
                    </Text>
                    <Button
                        size="sm"
                        bg="var(--bg-tertiary)"
                        color="var(--text-primary)"
                        borderWidth="1px"
                        borderColor="var(--border-color)"
                        _hover={{ bg: 'var(--bg-hover)', borderColor: 'var(--border-hover)' }}
                        onClick={handleRetry}
                        px={4}
                        gap={2}
                    >
                        <RefreshCw size={14} />
                        Try Again
                    </Button>
                </Flex>
            </Box>
        );
    }

    return (
        <Box
            w="100%"
            h={isFullscreen ? '100%' : 'auto'}
            position="relative"
            borderRadius={isFullscreen ? 'none' : 'xl'}
            overflow="hidden"
            borderWidth={isFullscreen ? '0' : '1px'}
            borderColor="var(--border-color)"
            bg="black"
            css={{
                aspectRatio: isFullscreen ? 'auto' : '16 / 9',
            }}
        >
            <iframe
                key={iframeId}
                id={iframeId}
                src={embedSrc}
                title="YouTube video player"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                allowFullScreen
                onLoad={() => setLoadedIframeId(iframeId)}
                style={{
                    width: '100%',
                    height: '100%',
                    border: 'none',
                    display: 'block',
                }}
            />

            {isLoading && (
                <Flex
                    position="absolute"
                    top={0}
                    left={0}
                    right={0}
                    bottom={0}
                    align="center"
                    justify="center"
                    bg="var(--bg-secondary)"
                    direction="column"
                    gap={2}
                    pointerEvents="none"
                >
                    <Box
                        w="40px"
                        h="40px"
                        borderRadius="full"
                        borderWidth="2px"
                        borderColor="var(--border-hover)"
                        borderTopColor="var(--accent)"
                        css={{
                            animation: 'spin 0.8s linear infinite',
                            '@keyframes spin': {
                                to: { transform: 'rotate(360deg)' },
                            },
                        }}
                    />
                    <Text color="var(--text-muted)" fontSize="xs">Loading player...</Text>
                </Flex>
            )}
        </Box>
    );
}
