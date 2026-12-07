import { createToaster } from '@chakra-ui/react';

export const ERROR_TOAST_DEDUPE_MS = 30_000;

export const toaster = createToaster({
    placement: 'bottom-end',
    pauseOnPageIdle: true,
    duration: 3500,
});

const recentErrorToasts = new Map<string, number>();

export function shouldShowDeduplicatedToast(
    key: string,
    nowMs: number = Date.now(),
    ttlMs: number = ERROR_TOAST_DEDUPE_MS,
): boolean {
    const lastShown = recentErrorToasts.get(key);
    if (lastShown !== undefined && nowMs - lastShown < ttlMs) {
        return false;
    }
    recentErrorToasts.set(key, nowMs);

    // Prune expired entries occasionally so the map stays small
    if (recentErrorToasts.size > 40) {
        for (const [entryKey, ts] of recentErrorToasts.entries()) {
            if (nowMs - ts >= ttlMs) {
                recentErrorToasts.delete(entryKey);
            }
        }
    }
    return true;
}

export function __resetToastDedupeForTests(): void {
    recentErrorToasts.clear();
}

export function showSuccessToast(title: string, description?: string) {
    toaster.create({
        title,
        description,
        type: 'success',
    });
}

export function showErrorToast(
    title: string,
    description?: string,
    options?: { allowDuplicate?: boolean; dedupeKey?: string },
) {
    if (!options?.allowDuplicate) {
        const key = options?.dedupeKey ?? `${title}::${description ?? ''}`;
        if (!shouldShowDeduplicatedToast(key)) {
            return;
        }
    }
    toaster.create({
        title,
        description,
        type: 'error',
    });
}

export function showActionToast({
    title,
    description,
    actionLabel,
    onAction,
    durationMs = 5000,
}: {
    title: string;
    description?: string;
    actionLabel: string;
    onAction: () => void;
    durationMs?: number;
}): string {
    return toaster.create({
        title,
        description,
        type: 'success',
        duration: durationMs,
        action: {
            label: actionLabel,
            onClick: onAction,
        },
    });
}

export function showUndoToast({
    title,
    description,
    durationMs = 6000,
    onUndo,
}: {
    title: string;
    description?: string;
    durationMs?: number;
    onUndo: () => void;
}): string {
    return toaster.create({
        title,
        description,
        type: 'info',
        duration: durationMs,
        action: {
            label: 'Undo',
            onClick: () => {
                onUndo();
            },
        },
    });
}
