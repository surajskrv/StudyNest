import type { SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;
let clientPromise: Promise<SupabaseClient | null> | null = null;
let didWarn = false;

const activationListeners = new Set<() => void>();

function readSupabaseConfig() {
    return {
        url: import.meta.env.VITE_SUPABASE_URL,
        anonKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
    };
}

export function hasSupabaseConfig(): boolean {
    const { url, anonKey } = readSupabaseConfig();
    return Boolean(url && anonKey);
}

/**
 * Checks if a Supabase auth token or OAuth redirect callback is present without
 * importing `@supabase/supabase-js` into the initial bundle.
 */
export function hasStoredSupabaseSession(): boolean {
    if (typeof window === 'undefined') return false;
    try {
        const search = window.location.search;
        const hash = window.location.hash;
        if (
            hash.includes('access_token=') ||
            hash.includes('refresh_token=') ||
            search.includes('code=')
        ) {
            return true;
        }
        for (let i = 0; i < window.localStorage.length; i++) {
            const key = window.localStorage.key(i);
            if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
                const raw = window.localStorage.getItem(key);
                if (raw && raw !== 'null' && raw !== '{}') {
                    return true;
                }
            }
        }
    } catch {
        // Ignore storage errors
    }
    return false;
}

export function subscribeSupabaseActivation(listener: () => void): () => void {
    activationListeners.add(listener);
    return () => {
        activationListeners.delete(listener);
    };
}

export function notifySupabaseActivated(): void {
    for (const listener of activationListeners) {
        listener();
    }
}

export async function getSupabaseClient(): Promise<SupabaseClient | null> {
    if (client) return client;
    if (clientPromise) return clientPromise;

    const { url, anonKey } = readSupabaseConfig();
    if (!url || !anonKey) {
        if (!didWarn) {
            didWarn = true;
            console.warn(
                'Supabase config missing. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
            );
        }
        return null;
    }

    clientPromise = import('@supabase/supabase-js')
        .then(({ createClient }) => {
            client = createClient(url, anonKey, {
                auth: {
                    persistSession: true,
                    autoRefreshToken: true,
                    detectSessionInUrl: true,
                },
            });
            notifySupabaseActivated();
            return client;
        })
        .catch((err) => {
            clientPromise = null;
            console.error('Failed to load Supabase client:', err);
            return null;
        });

    return clientPromise;
}
