import { supabase } from '@/api/supabase';

export class MfaError extends Error {
  constructor(message, status = 400, retryAfter = null) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
  get mustSignInAgain() { return this.status === 401; }
}

export async function resumeMfa() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data?.session ? { access_token: data.session.access_token } : null;
}

export async function signInToManageMfa(email, password) {
  if (!supabase) throw new MfaError('Supabase is not configured.');
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new MfaError(error.message, error.status || 401);
  return { mfa_session_token: data.session?.access_token };
}

export async function signInWithProvider(provider, returnTo) {
  if (!supabase) throw new MfaError('Supabase is not configured.');
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: new URL(returnTo, window.location.origin).href },
  });
  if (error) throw new MfaError(error.message);
}

export function mfaSession() {
  const status = async () => {
    if (!supabase) return { methods: [], phone_hint: null };
    const { data, error } = await supabase.auth.mfa.listFactors();
    if (error) throw new MfaError(error.message);
    return {
      methods: data.all.map((factor) => factor.factor_type),
      phone_hint: null,
    };
  };
  return {
    status,
    verify: async () => { throw new MfaError('MFA challenge verification is not configured.'); },
    sendSignInCode: async () => { throw new MfaError('SMS sign-in is not configured.'); },
    setupAuthenticator: async () => {
      if (!supabase) throw new MfaError('Supabase is not configured.');
      const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' });
      if (error) throw new MfaError(error.message);
      return data;
    },
    confirmAuthenticator: async (code) => {
      if (!supabase) throw new MfaError('Supabase is not configured.');
      const factors = await supabase.auth.mfa.listFactors();
      const factor = factors.data?.totp?.[0];
      if (!factor) throw new MfaError('Enroll an authenticator factor first.');
      const challenge = await supabase.auth.mfa.challenge({ factorId: factor.id });
      if (challenge.error) throw new MfaError(challenge.error.message);
      const result = await supabase.auth.mfa.verify({ factorId: factor.id, challengeId: challenge.data.id, code });
      if (result.error) throw new MfaError(result.error.message);
      return result.data;
    },
    sendPhoneCode: async () => { throw new MfaError('SMS factors require Supabase configuration.'); },
    confirmPhone: async () => { throw new MfaError('SMS factors require Supabase configuration.'); },
    sendProofCode: async () => { throw new MfaError('SMS proof is not configured.'); },
    removeMethod: async (method) => {
      if (!supabase) throw new MfaError('Supabase is not configured.');
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw new MfaError(error.message);
      const factor = data.all.find((item) => item.factor_type === method);
      if (!factor) throw new MfaError('Factor not found.');
      const result = await supabase.auth.mfa.unenroll({ factorId: factor.id });
      if (result.error) throw new MfaError(result.error.message);
      return result.data;
    },
    forgetDevices: async () => ({ cleared: false }),
  };
}

export function finishSignIn(accessToken, returnTo) {
  window.location.href = returnTo || '/';
}
