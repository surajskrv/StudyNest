import { useState, useEffect, useCallback, type RefObject } from 'react';
import type { YouTubePlayer } from '../features/player/PlayerEmbed';
import {
    PLAYER_STATE_PLAYING,
    STRICT_FOCUS_STORAGE_KEY,
    THEATER_MODE_STORAGE_KEY,
} from '../features/player/playerConstants';
import { safeGetStorage, safeSetStorage } from '../utils/storage';

export function useTheaterAndFocus(playerRef: RefObject<YouTubePlayer | null>) {
    const [strictFocus, setStrictFocus] = useState<boolean>(
        () => safeGetStorage(STRICT_FOCUS_STORAGE_KEY) === '1',
    );
    const [theaterMode, setTheaterMode] = useState<boolean>(
        () => safeGetStorage(THEATER_MODE_STORAGE_KEY) === '1',
    );

    const toggleStrictFocus = useCallback(() => {
        setStrictFocus((prev) => {
            const next = !prev;
            safeSetStorage(STRICT_FOCUS_STORAGE_KEY, next ? '1' : '0');
            return next;
        });
    }, []);

    const toggleTheaterMode = useCallback(() => {
        setTheaterMode((prev) => {
            const next = !prev;
            safeSetStorage(THEATER_MODE_STORAGE_KEY, next ? '1' : '0');
            return next;
        });
    }, []);

    useEffect(() => {
        if (!strictFocus) return;
        const handleVisibility = () => {
            if (document.visibilityState === 'hidden') {
                const player = playerRef.current;
                if (player && player.getPlayerState?.() === PLAYER_STATE_PLAYING) {
                    player.pauseVideo();
                }
            }
        };
        document.addEventListener('visibilitychange', handleVisibility);
        return () => document.removeEventListener('visibilitychange', handleVisibility);
    }, [strictFocus, playerRef]);

    return {
        strictFocus,
        theaterMode,
        toggleStrictFocus,
        toggleTheaterMode,
    };
}
