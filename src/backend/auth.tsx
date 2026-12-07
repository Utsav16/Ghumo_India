// Signing in with Google, through Supabase. Without a backend in this build, or from a file, there is simply no
// sign-in and the app works as before. After Google, you come back to the page you started from.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { canSignIn } from './config';
import { supabase } from './client';

export interface AuthUser { id: string; email: string }

export interface Auth {
  /** This build has a backend, and the app runs from a web address. */
  available: boolean;
  /** The session check has finished. */
  ready: boolean;
  user: AuthUser | null;
  error: string;
  signIn: () => void;
  signOut: () => void;
}

const RETURN_KEY = 'ghumo-signin-return';
const AuthContext = createContext<Auth | null>(null);
const toUser = (u: User | null | undefined): AuthUser | null => (u ? { id: u.id, email: u.email || '' } : null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const available = canSignIn();
  const [state, setState] = useState<{ ready: boolean; user: AuthUser | null; error: string }>({ ready: !available, user: null, error: '' });

  useEffect(() => {
    const sb = available ? supabase() : null;
    if (!sb) return;
    let live = true;
    sb.auth.getSession().then(({ data, error }) => {
      if (live) setState({ ready: true, user: toUser(data.session?.user), error: error ? 'Sign-in failed: ' + error.message : '' });
    });
    const { data } = sb.auth.onAuthStateChange((_event, session) => {
      if (live) setState((s) => ({ ...s, ready: true, user: toUser(session?.user) }));
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, [available]);

  // Back from Google: return to the page sign-in started on (only an in-app #/ route).
  useEffect(() => {
    if (!state.user) return;
    const back = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    if (back && /^#\/[\w\-/?=.&]*$/.test(back) && back !== location.hash) location.replace(back);
  }, [state.user]);

  const signIn = useCallback(() => {
    const sb = supabase();
    if (!sb) return;
    sessionStorage.setItem(RETURN_KEY, location.hash || '#/');
    sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })
      .then(({ error }) => { if (error) setState((s) => ({ ...s, error: 'Sign-in failed: ' + error.message })); });
  }, []);

  const signOut = useCallback(() => {
    supabase()?.auth.signOut().then(({ error }) => { if (error) setState((s) => ({ ...s, error: 'Sign-out failed: ' + error.message })); });
  }, []);

  const value = useMemo<Auth>(() => ({ available, ...state, signIn, signOut }), [available, state, signIn, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const a = useContext(AuthContext);
  if (!a) throw new Error('useAuth outside AuthProvider');
  return a;
}
