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
