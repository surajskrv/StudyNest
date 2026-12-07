import type { User } from '@supabase/supabase-js';
import { getSupabaseClient, notifySupabaseActivated } from './supabaseClient';

export async function signInWithGoogle(): Promise<void> {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error('Supabase is not configured');

    notifySupabaseActivated();
    const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: window.location.origin },
    });
    if (error) throw error;
}

export async function signOut(): Promise<void> {
    const supabase = await getSupabaseClient();
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
}

export async function getCurrentSessionUser(): Promise<User | null> {
    const supabase = await getSupabaseClient();
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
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
