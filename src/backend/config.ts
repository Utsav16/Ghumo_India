// Where the backend is. Both values are public by design: the publishable key can only do what the database's row
// rules allow (supabase/migrations). They come from the build: .env.local on this PC (git-ignored) or the CI workflow.
// A build without them runs on this browser's storage alone, as before.
const url = String(import.meta.env.VITE_SUPABASE_URL || '');
const key = String(import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '');

export const SUPABASE_URL_RE = /^https:\/\/[a-z0-9]{20}\.supabase\.co$/;
export const PUBLISHABLE_KEY_RE = /^sb_publishable_[A-Za-z0-9_-]{10,}$/;

/** The Supabase project, or null when this build has none. */
export const BACKEND = SUPABASE_URL_RE.test(url) && PUBLISHABLE_KEY_RE.test(key) ? { url, key } : null;

/** Signing in needs a web address for Google to send you back to, so it is off when the app is opened from a file. */
export const canSignIn = (): boolean => !!BACKEND && /^https?:$/.test(location.protocol);
