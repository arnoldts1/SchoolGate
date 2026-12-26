import React, { createContext, useContext, useEffect, useState } from 'react';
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

  const checkUserAuth = async () => {
    if (!supabaseConfigured || !supabase) {
      setAuthError({ type: 'configuration', message: 'Supabase environment variables are not configured.' });
      setIsAuthenticated(false);
      setUser(null);
      setAuthChecked(true);
      setIsLoadingAuth(false);
      return;
    }

    setIsLoadingAuth(true);
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const authUser = data?.session?.user;
      if (!authUser) {
        setUser(null);
        setIsAuthenticated(false);
        setAuthError(null);
      } else {
        const profile = await entities.User.filter({ id: authUser.id });
        const profileRow = Array.isArray(profile) ? profile[0] : null;
        setUser(profileRow || {
          id: authUser.id,
          email: authUser.email,
          role: 'user',
          staff_role: 'none',
          full_name: authUser.user_metadata?.full_name || authUser.email,
        });
        setIsAuthenticated(true);
        setAuthError(null);
      }
    } catch (error) {
      setUser(null);
      setIsAuthenticated(false);
      setAuthError({ type: 'auth_required', message: error.message || 'Authentication required' });
    } finally {
      setIsLoadingAuth(false);
      setAuthChecked(true);
    }
  };

  const checkAppState = async () => {
    setIsLoadingPublicSettings(true);
    await checkUserAuth();
    setAppPublicSettings(supabaseConfigured ? { id: 'supabase', public_settings: {} } : null);
    setIsLoadingPublicSettings(false);
  };

  useEffect(() => {
    checkAppState();
    if (!supabase) return undefined;
    const { data } = supabase.auth.onAuthStateChange(() => {
      checkUserAuth();
    });
    return () => data?.subscription?.unsubscribe();
  }, []);

  const logout = async (shouldRedirect = true) => {
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setIsAuthenticated(false);
    setAuthChecked(true);
    if (shouldRedirect) window.location.assign('/login');
  };

  const navigateToLogin = () => {
    window.location.assign('/login');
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
