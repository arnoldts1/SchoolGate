import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { supabase, supabaseConfigured, entities } from '@/api/supabase';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isLoadingPublicSettings, setIsLoadingPublicSettings] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [appPublicSettings, setAppPublicSettings] = useState(null);
  const sessionLoadId = useRef(0);

  const loadSession = useCallback(async (session) => {
    const loadId = ++sessionLoadId.current;
    if (!session?.user) {
      setUser(null);
      setIsAuthenticated(false);
      setAuthError(null);
      setAuthChecked(true);
      setIsLoadingAuth(false);
      return;
    }

    setIsLoadingAuth(true);
    const authUser = session.user;
    const fallbackProfile = {
      id: authUser.id,
      email: authUser.email,
      role: 'user',
      staff_role: null,
      full_name: authUser.user_metadata?.full_name || authUser.email,
    };
    try {
      const profile = await entities.User.get(authUser.id);
      if (loadId !== sessionLoadId.current) return;
      setUser(profile || fallbackProfile);
      setIsAuthenticated(true);
      setAuthError(profile ? null : {
        type: 'profile_missing',
        message: 'Your sign-in succeeded, but your SchoolGate profile is missing.',
      });
    } catch (error) {
      if (loadId !== sessionLoadId.current) return;
      console.error('Could not load the signed-in user profile:', error);
      setUser(fallbackProfile);
      setIsAuthenticated(true);
      setAuthError({
        type: 'profile_error',
        message: error.message || 'Could not load your SchoolGate profile.',
      });
    } finally {
      if (loadId === sessionLoadId.current) {
        setIsLoadingAuth(false);
        setAuthChecked(true);
      }
    }
  }, []);

  const checkUserAuth = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setAuthError({ type: 'configuration', message: 'Supabase environment variables are not configured.' });
      setIsAuthenticated(false);
      setUser(null);
      setAuthChecked(true);
      setIsLoadingAuth(false);
      return;
    }
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      await loadSession(data?.session);
    } catch (error) {
      console.error('Could not restore the Supabase session:', error);
      setUser(null);
      setIsAuthenticated(false);
      setAuthError({ type: 'session_error', message: error.message || 'Could not restore your session.' });
      setAuthChecked(true);
      setIsLoadingAuth(false);
    }
  }, [loadSession]);

  const checkAppState = useCallback(async () => {
    setIsLoadingPublicSettings(true);
    setAppPublicSettings(supabaseConfigured ? { id: 'supabase', public_settings: {} } : null);
    await checkUserAuth();
    setIsLoadingPublicSettings(false);
  }, [checkUserAuth]);

  useEffect(() => {
    if (!supabaseConfigured || !supabase) {
      setAuthError({ type: 'configuration', message: 'Supabase environment variables are not configured.' });
      setAuthChecked(true);
      setIsLoadingAuth(false);
      return undefined;
    }

    setAppPublicSettings({ id: 'supabase', public_settings: {} });
    let active = true;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      // Supabase auth callbacks run under an internal lock; defer database work until after it returns.
      setTimeout(() => {
        if (active) void loadSession(session);
      }, 0);
    });
    return () => {
      active = false;
      data?.subscription?.unsubscribe();
    };
  }, [loadSession]);

  const logout = async (shouldRedirect = true) => {
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    }
    setUser(null);
    setIsAuthenticated(false);
    setAuthChecked(true);
    if (shouldRedirect) window.location.assign('/login');
  };

  const navigateToLogin = () => {
    if (window.location.pathname !== '/login') window.location.assign('/login');
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      isLoadingAuth,
      isLoadingPublicSettings,
      authError,
      appPublicSettings,
      authChecked,
      logout,
      navigateToLogin,
      checkUserAuth,
      checkAppState,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
