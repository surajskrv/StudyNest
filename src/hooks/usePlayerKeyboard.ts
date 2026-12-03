import { useEffect } from 'react';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import { PLAYBACK_RATES, VOLUME_STEP } from '../features/player/playerConstants';

interface UsePlayerKeyboardOptions {
    playerRef: React.RefObject<YouTubePlayer | null>;
    isFullscreen: boolean;
    focusMode?: boolean;
    onActivity?: () => void;
    onTogglePlayPause: () => void;
    onSeekRelative: (deltaSeconds: number) => void;
    onStepVolume: (delta: number) => void;
    onToggleMute: () => void;
    onToggleFullscreen: () => void;
    onToggleFocusMode?: () => void;
    onExitFocusMode?: () => void;
    onToggleShortcutsHelp?: () => void;
    onSetSpeed: (rate: number) => void;
}

export function usePlayerKeyboard({
    playerRef,
    isFullscreen,
    focusMode = false,
    onActivity,
    onTogglePlayPause,
    onSeekRelative,
    onStepVolume,
    onToggleMute,
    onToggleFullscreen,
    onToggleFocusMode,
    onExitFocusMode,
    onToggleShortcutsHelp,
    onSetSpeed,
}: UsePlayerKeyboardOptions) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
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

            const player = playerRef.current;
            if (!player) return;

            if (isFullscreen) {
                onActivity?.();
            }

            if (e.key === ' ' || e.key.toLowerCase() === 'k') {
                e.preventDefault();
                onTogglePlayPause();
            } else if (e.key.toLowerCase() === 'j' || e.key === 'ArrowLeft') {
                e.preventDefault();
                onSeekRelative(-10);
            } else if (e.key.toLowerCase() === 'l' || e.key === 'ArrowRight') {
                e.preventDefault();
                onSeekRelative(10);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                onStepVolume(VOLUME_STEP);
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                onStepVolume(-VOLUME_STEP);
            } else if (e.key.toLowerCase() === 'm') {
                e.preventDefault();
                onToggleMute();
            } else if (e.key.toLowerCase() === 'f' && e.shiftKey) {
                e.preventDefault();
                onToggleFocusMode?.();
            } else if (e.key === 'Escape' && focusMode && !isFullscreen) {
                e.preventDefault();
                onExitFocusMode?.();
            } else if (e.key.toLowerCase() === 'f') {
                e.preventDefault();
                onToggleFullscreen();
            } else if (e.key === '?') {
                e.preventDefault();
                onToggleShortcutsHelp?.();
            } else if (e.key === '[' || e.key === ']') {
                e.preventDefault();
                const currentRate = player.getPlaybackRate?.() ?? 1;
                const idx = PLAYBACK_RATES.indexOf(currentRate);
                const nextIdx =
                    e.key === ']'
                        ? Math.min(PLAYBACK_RATES.length - 1, idx === -1 ? 3 : idx + 1)
                        : Math.max(0, idx === -1 ? 1 : idx - 1);
                const nextRate = PLAYBACK_RATES[nextIdx] ?? 1;
                onSetSpeed(nextRate);
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [
        playerRef,
        isFullscreen,
        focusMode,
        onActivity,
        onTogglePlayPause,
        onSeekRelative,
        onStepVolume,
        onToggleMute,
        onToggleFullscreen,
        onToggleFocusMode,
        onExitFocusMode,
        onToggleShortcutsHelp,
        onSetSpeed,
    ]);
}
