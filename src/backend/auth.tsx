// Accounts, through Supabase: sign up and sign in with an email and a password, or with Google. The sign-in window
// (AuthDialog) opens over any page. Without a backend in this build, or from a file, signing in is off and the app
// works as before. After Google, or a link in an email, you come back to the page you started from.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { canSignIn } from './config';
import { supabase } from './client';
import { clearAll } from '../lib/storage';

export interface AuthUser { id: string; email: string; name: string }
export type AuthView = 'signin' | 'signup' | 'forgot' | 'newpass';

export interface Auth {
  /** This build has a backend, and the app runs from a web address. */
  available: boolean;
  /** The session check has finished. */
  ready: boolean;
  user: AuthUser | null;
  error: string;
  /** Which sign-in window is open, if any. */
  view: AuthView | null;
  open: (view?: AuthView) => void;
  close: () => void;
  /** Sign in (or sign up: the first time creates the account) with Google. */
  google: () => void;
  /** Each resolves to an error message, or '' when it worked. */
  emailSignIn: (email: string, password: string) => Promise<string>;
  emailSignUp: (name: string, email: string, password: string) => Promise<{ error: string; confirm: boolean }>;
  sendReset: (email: string) => Promise<string>;
  setPassword: (password: string) => Promise<string>;
  signOut: () => void;
  /** Deletes the account and everything stored with it, then this browser's copy. */
  deleteAccount: () => Promise<string>;
}

const RETURN_KEY = 'ghumo-signin-return';
const AuthContext = createContext<Auth | null>(null);
const toUser = (u: User | null | undefined): AuthUser | null => (u ? {
  id: u.id, email: u.email || '',
  name: String(u.user_metadata?.full_name || u.user_metadata?.name || '').slice(0, 60),
} : null);
const site = () => location.origin + location.pathname;

/** Supabase's messages, in plainer words where it helps. */
function friendly(message: string): string {
  if (/invalid login credentials/i.test(message)) return 'That email and password don\'t match an account. Check them, or create an account.';
  if (/email not confirmed/i.test(message)) return 'Confirm your email first: open the link we sent you, then sign in.';
  if (/already registered|already been registered/i.test(message)) return 'There is already an account with that email. Sign in instead.';
  if (/rate limit|too many/i.test(message)) return 'Too many tries for now. Wait a few minutes, then try again.';
  if (/code verifier|flow state/i.test(message)) return 'Your email is confirmed. Sign in with your email and password.';
  return message.slice(0, 200);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const available = canSignIn();
  const [state, setState] = useState<{ ready: boolean; user: AuthUser | null; error: string }>({ ready: !available, user: null, error: '' });
  const [view, setView] = useState<AuthView | null>(null);

  useEffect(() => {
    const sb = available ? supabase() : null;
    if (!sb) return;
    let live = true;
    sb.auth.getSession().then(({ data, error }) => {
      if (!live) return;
      setState({ ready: true, user: toUser(data.session?.user), error: error ? friendly(error.message) : '' });
      if (error && /code verifier|flow state/i.test(error.message)) setView('signin'); // an email link opened in another browser
    });
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      if (!live) return;
      setState((s) => ({ ...s, ready: true, user: toUser(session?.user), error: session ? '' : s.error }));
      if (event === 'PASSWORD_RECOVERY') setView('newpass'); // back from a "reset your password" email
      else if (event === 'SIGNED_IN') setView((v) => (v === 'newpass' ? v : null));
    });
    return () => { live = false; data.subscription.unsubscribe(); };
  }, [available]);

  // Back from Google or an email link: return to the page it started on (only an in-app #/ route).
  useEffect(() => {
    if (!state.user) return;
    const back = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    if (back && /^#\/[\w\-/?=.&]*$/.test(back) && back !== location.hash) location.replace(back);
  }, [state.user]);

  const remember = () => sessionStorage.setItem(RETURN_KEY, location.hash || '#/');

  const google = useCallback(() => {
    const sb = supabase();
    if (!sb) return;
    remember();
    sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: site() } })
      .then(({ error }) => { if (error) setState((s) => ({ ...s, error: 'Google sign-in failed: ' + friendly(error.message) })); });
  }, []);

  const emailSignIn = useCallback(async (email: string, password: string) => {
    const sb = supabase();
    if (!sb) return 'Signing in works on the Ghumo India website.';
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
    return error ? friendly(error.message) : '';
  }, []);

  const emailSignUp = useCallback(async (name: string, email: string, password: string) => {
    const sb = supabase();
    if (!sb) return { error: 'Signing up works on the Ghumo India website.', confirm: false };
    remember();
    const { data, error } = await sb.auth.signUp({ email: email.trim(), password,
      options: { data: { full_name: name.trim().slice(0, 60) }, emailRedirectTo: site() } });
    if (error) return { error: friendly(error.message), confirm: false };
    // No session yet: Supabase sent an email to confirm the address first.
    return { error: '', confirm: !data.session };
  }, []);

  const sendReset = useCallback(async (email: string) => {
    const sb = supabase();
    if (!sb) return 'This works on the Ghumo India website.';
    remember();
    const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: site() });
    return error ? friendly(error.message) : '';
  }, []);

  const setPassword = useCallback(async (password: string) => {
    const sb = supabase();
    if (!sb) return 'This works on the Ghumo India website.';
    const { error } = await sb.auth.updateUser({ password });
    if (error) return friendly(error.message);
    setView(null);
    return '';
  }, []);

  const signOut = useCallback(() => {
    supabase()?.auth.signOut().then(({ error }) => { if (error) setState((s) => ({ ...s, error: 'Sign-out failed: ' + error.message })); });
  }, []);

  const deleteAccount = useCallback(async () => {
    const sb = supabase();
    if (!sb) return 'Accounts are not switched on here.';
    const { error } = await sb.rpc('delete_my_account');
    if (error) return 'Could not delete the account: ' + error.message;
    clearAll();
    await sb.auth.signOut({ scope: 'local' }).catch(() => undefined);
    location.replace(location.pathname + '#/');
    location.reload();
    return '';
  }, []);

  const open = useCallback((v: AuthView = 'signin') => setView(v), []);
  const close = useCallback(() => setView(null), []);

  const value = useMemo<Auth>(() => ({ available, ...state, view, open, close, google, emailSignIn, emailSignUp, sendReset, setPassword, signOut, deleteAccount }),
    [available, state, view, open, close, google, emailSignIn, emailSignUp, sendReset, setPassword, signOut, deleteAccount]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): Auth {
  const a = useContext(AuthContext);
  if (!a) throw new Error('useAuth outside AuthProvider');
  return a;
}
