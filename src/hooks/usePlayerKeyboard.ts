import { useEffect } from 'react';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import { VOLUME_STEP } from '../features/player/playerConstants';
import { nudgePlaybackRate } from '../features/player/playbackControlsLogic';

interface UsePlayerKeyboardOptions {
    playerRef: React.RefObject<YouTubePlayer | null>;
    isFullscreen: boolean;
    focusMode?: boolean;
    hasActiveLoop?: boolean;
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
    onSetLoopA?: () => void;
    onSetLoopB?: () => void;
    onClearLoop?: () => void;
    onSeekToLoopA?: () => void;
    onSeekToStart?: () => void;
    onPrevChapter?: () => void;
    onNextChapter?: () => void;
}

interface KeyboardTargetLike {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => Element | null;
}

export function shouldIgnorePlayerShortcut(
    e: {
        target: EventTarget | null;
        ctrlKey: boolean;
        metaKey: boolean;
        altKey: boolean;
    },
    doc: { querySelector: (selector: string) => unknown } | undefined =
        typeof document !== 'undefined' ? document : undefined,
): boolean {
    if (e.ctrlKey || e.metaKey || e.altKey) {
        return true;
    }

    const target = e.target as KeyboardTargetLike | null;
    if (target) {
        const tag = target.tagName?.toUpperCase();
        if (
            tag === 'INPUT' ||
            tag === 'TEXTAREA' ||
            tag === 'SELECT' ||
            target.isContentEditable ||
            target.getAttribute?.('contenteditable') === 'true' ||
            Boolean(target.closest?.('[contenteditable="true"]'))
        ) {
            return true;
        }
    }

    if (doc?.querySelector('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')) {
        return true;
    }

    return false;
}

export function usePlayerKeyboard({
    playerRef,
    isFullscreen,
    focusMode = false,
    hasActiveLoop = false,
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
    onSetLoopA,
    onSetLoopB,
    onClearLoop,
    onSeekToLoopA,
    onSeekToStart,
    onPrevChapter,
    onNextChapter,
}: UsePlayerKeyboardOptions) {
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (shouldIgnorePlayerShortcut(e)) {
                return;
            }

            const player = playerRef.current;
            if (!player) return;

            if (isFullscreen) {
                onActivity?.();
            }

            const lower = e.key.toLowerCase();

            if (e.key === ' ' || lower === 'k') {
                e.preventDefault();
                onTogglePlayPause();
            } else if (lower === 'j' || e.key === 'ArrowLeft') {
                e.preventDefault();
                onSeekRelative(-10);
            } else if (lower === 'l' || e.key === 'ArrowRight') {
                e.preventDefault();
                onSeekRelative(10);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                onStepVolume(VOLUME_STEP);
            } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                onStepVolume(-VOLUME_STEP);
            } else if (lower === 'm') {
                e.preventDefault();
                onToggleMute();
            } else if (lower === 'f' && e.shiftKey) {
                e.preventDefault();
                onToggleFocusMode?.();
            } else if (lower === 'a' && e.shiftKey) {
                if (hasActiveLoop) {
                    e.preventDefault();
                    onClearLoop?.();
                }
            } else if (lower === 'a' && !e.shiftKey) {
                e.preventDefault();
                onSetLoopA?.();
            } else if (lower === 'b' && !e.shiftKey) {
                e.preventDefault();
                onSetLoopB?.();
            } else if (lower === 'r' && !e.shiftKey) {
                if (hasActiveLoop) {
                    e.preventDefault();
                    onSeekToLoopA?.();
                }
            } else if (e.key === '0' && !e.shiftKey) {
                e.preventDefault();
                onSeekToStart?.();
            } else if (e.key === '1' && !e.shiftKey) {
                e.preventDefault();
                onSetSpeed(1);
            } else if (lower === 'n' && !e.shiftKey) {
                e.preventDefault();
                onNextChapter?.();
            } else if (lower === 'p' && !e.shiftKey) {
                e.preventDefault();
                onPrevChapter?.();
            } else if (e.key === 'Escape' && !isFullscreen) {
                if (hasActiveLoop) {
                    e.preventDefault();
                    onClearLoop?.();
                } else if (focusMode) {
                    e.preventDefault();
                    onExitFocusMode?.();
                }
            } else if (lower === 'f') {
                e.preventDefault();
                onToggleFullscreen();
            } else if (e.key === '?') {
                e.preventDefault();
                onToggleShortcutsHelp?.();
            } else if (e.key === '[' || e.key === ',') {
                e.preventDefault();
                const currentRate = player.getPlaybackRate?.() ?? 1;
                onSetSpeed(nudgePlaybackRate(currentRate, -1));
            } else if (e.key === ']' || e.key === '.') {
                e.preventDefault();
                const currentRate = player.getPlaybackRate?.() ?? 1;
                onSetSpeed(nudgePlaybackRate(currentRate, 1));
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [
        playerRef,
        isFullscreen,
        focusMode,
        hasActiveLoop,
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
        onSetLoopA,
        onSetLoopB,
        onClearLoop,
        onSeekToLoopA,
        onSeekToStart,
        onPrevChapter,
        onNextChapter,
    ]);
}
