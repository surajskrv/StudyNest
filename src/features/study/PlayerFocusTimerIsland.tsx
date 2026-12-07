import { memo } from 'react';
import { FocusTimerWidget } from './FocusTimerWidget';
import { useFocusTimer } from './useFocusTimer';

interface PlayerFocusTimerIslandProps {
    onPausePlayback: () => void;
}

/**
 * Isolates per-second focus timer ticks inside this leaf component so countdown updates
 * never re-render the parent PlayerPage or video embed tree.
 */
export const PlayerFocusTimerIsland = memo(function PlayerFocusTimerIsland({
    onPausePlayback,
}: PlayerFocusTimerIslandProps) {
    const focusTimer = useFocusTimer({
        onTimerComplete: (pauseVideo) => {
            if (pauseVideo) onPausePlayback();
        },
    });

    return (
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
});
