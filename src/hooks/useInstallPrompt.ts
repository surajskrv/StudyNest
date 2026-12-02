import { useState, useEffect, useCallback } from 'react';
import { safeGetStorage, safeSetStorage } from '../utils/storage';

interface BeforeInstallPromptEvent extends Event {
    prompt(): Promise<void>;
    userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const INSTALL_DISMISSED_KEY = 'studynest-install-dismissed';

export function useInstallPrompt() {
    const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
    const [isInstalled, setIsInstalled] = useState(() => {
        try {
            return window.matchMedia('(display-mode: standalone)').matches;
        } catch {
            return false;
        }
    });
    const [isDismissed, setIsDismissed] = useState(
        () => safeGetStorage(INSTALL_DISMISSED_KEY) === 'true',
    );

    useEffect(() => {
        const handler = (e: Event) => {
            e.preventDefault();
            setDeferredPrompt(e as BeforeInstallPromptEvent);
        };

        const installedHandler = () => {
            setIsInstalled(true);
            setDeferredPrompt(null);
        };

        window.addEventListener('beforeinstallprompt', handler);
        window.addEventListener('appinstalled', installedHandler);

        return () => {
            window.removeEventListener('beforeinstallprompt', handler);
            window.removeEventListener('appinstalled', installedHandler);
        };
    }, []);

    const promptInstall = useCallback(async () => {
        if (!deferredPrompt) return;
        await deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            setIsInstalled(true);
        }
        setDeferredPrompt(null);
    }, [deferredPrompt]);

    const dismiss = useCallback(() => {
        setIsDismissed(true);
        safeSetStorage(INSTALL_DISMISSED_KEY, 'true');
    }, []);

    const canPrompt = deferredPrompt !== null && !isInstalled && !isDismissed;

    return { canPrompt, promptInstall, dismiss, isInstalled };
}
