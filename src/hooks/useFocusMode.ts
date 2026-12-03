import { useState, useCallback } from 'react';
import { FOCUS_MODE_STORAGE_KEY } from '../features/player/playerConstants';
import { safeGetStorage, safeSetStorage } from '../utils/storage';

export function useFocusMode() {
    const [focusMode, setFocusMode] = useState<boolean>(
        () => safeGetStorage(FOCUS_MODE_STORAGE_KEY) === '1',
    );

    const toggleFocusMode = useCallback(() => {
        setFocusMode((prev) => {
            const next = !prev;
            safeSetStorage(FOCUS_MODE_STORAGE_KEY, next ? '1' : '0');
            return next;
        });
    }, []);

    const exitFocusMode = useCallback(() => {
        setFocusMode(false);
        safeSetStorage(FOCUS_MODE_STORAGE_KEY, '0');
    }, []);

    return {
        focusMode,
        toggleFocusMode,
        exitFocusMode,
    };
}
