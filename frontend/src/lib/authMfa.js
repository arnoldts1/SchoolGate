import { supabase } from '@/api/supabase';

export async function loginWithMfa(email, password) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { access_token: data?.session?.access_token, mfa_required: false };
}

export async function continueMfa(result, returnTo) {
  window.location.assign(returnTo);
}

// provider: 'google' | 'microsoft' | 'facebook' | 'apple'
export async function loginWithSocial(provider, returnTo) {
  if (!supabase) throw new Error('Supabase is not configured.');
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: new URL(returnTo, window.location.origin).href },
  });
  if (error) throw error;
}

export function loginWithGoogle(returnTo) {
  return loginWithSocial('google', returnTo);
}
