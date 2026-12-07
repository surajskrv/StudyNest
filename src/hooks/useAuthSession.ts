import { useEffect, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { getCurrentSessionUser, onAuthStateChange } from '../services/auth';
import {
    hasStoredSupabaseSession,
    hasSupabaseConfig,
    subscribeSupabaseActivation,
} from '../services/supabaseClient';

const AUTH_LOADING_TIMEOUT_MS = 5000;

export function useAuthSession() {
    const configured = hasSupabaseConfig();
    const [activated, setActivated] = useState(
        () => configured && hasStoredSupabaseSession(),
    );
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(
        () => configured && hasStoredSupabaseSession(),
    );

    useEffect(() => {
        if (!configured) return () => undefined;
        return subscribeSupabaseActivation(() => {
            setActivated(true);
        });
    }, [configured]);

    useEffect(() => {
        if (!configured || !activated) {
            return () => undefined;
        }

        let isMounted = true;

        const loadingTimeout = window.setTimeout(() => {
            if (isMounted) setIsLoading(false);
        }, AUTH_LOADING_TIMEOUT_MS);

        const unsubscribe = onAuthStateChange((nextUser) => {
            if (!isMounted) return;
            setUser(nextUser);
            setIsLoading(false);
        });

        void getCurrentSessionUser()
            .then((currentUser) => {
                if (!isMounted) return;
                setUser(currentUser);
            })
            .catch((error) => {
                console.error('Failed to load Supabase session user:', error);
            })
            .finally(() => {
                if (isMounted) setIsLoading(false);
            });

        return () => {
            isMounted = false;
            window.clearTimeout(loadingTimeout);
            unsubscribe();
        };
    }, [configured, activated]);

    return {
        user,
        isLoading,
        isConfigured: configured,
    };
}
