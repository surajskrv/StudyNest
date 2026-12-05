import { createToaster } from '@chakra-ui/react';

export const toaster = createToaster({
    placement: 'bottom-end',
    pauseOnPageIdle: true,
    duration: 3500,
});

export function showSuccessToast(title: string, description?: string) {
    toaster.create({
        title,
        description,
        type: 'success',
    });
}

export function showErrorToast(title: string, description?: string) {
    toaster.create({
        title,
        description,
        type: 'error',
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
