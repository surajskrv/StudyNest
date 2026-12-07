import type { User } from '@supabase/supabase-js';
import { getSupabaseClient, notifySupabaseActivated } from './supabaseClient';

const AUTH_TIMEOUT_MS = 10_000;

async function withAuthTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
    let timerId: number | undefined;
    try {
        return await Promise.race([
            promise,
            new Promise<never>((_, reject) => {
                timerId = window.setTimeout(() => {
                    reject(new Error(`${label} timed out. Please try again.`));
                }, AUTH_TIMEOUT_MS);
            }),
        ]);
    } finally {
        if (timerId !== undefined) {
            window.clearTimeout(timerId);
        }
    }
}

export async function signInWithGoogle(): Promise<void> {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Supabase is not configured');

    notifySupabaseActivated();
    const { error } = await withAuthTimeout(
        supabase.auth.signInWithOAuth({
            provider: 'google',
            options: { redirectTo: window.location.origin },
        }),
        'Sign in',
    );
    if (error) throw error;
}

export async function signOut(): Promise<void> {
    const supabase = await getSupabaseClient();
    if (!supabase) return;
    const { error } = await withAuthTimeout(supabase.auth.signOut(), 'Sign out');
    if (error) throw error;
}

export async function getCurrentSessionUser(): Promise<User | null> {
    const supabase = await getSupabaseClient();
    if (!supabase) return null;
    const { data, error } = await withAuthTimeout(supabase.auth.getSession(), 'Session check');
    if (error) throw error;
    return data.session?.user ?? null;
}

export function onAuthStateChange(
    callback: (user: User | null) => void,
): () => void {
    let cancelled = false;
    let unsubscribeInner: (() => void) | null = null;

    void getSupabaseClient().then((supabase) => {
        if (cancelled || !supabase) return;
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
            callback(session?.user ?? null);
        });
        unsubscribeInner = () => {
            data.subscription.unsubscribe();
        };
    });

    return () => {
        cancelled = true;
        unsubscribeInner?.();
    };
}
