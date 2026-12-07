// The one Supabase client. PKCE sign-in: Google sends you back with ?code=… (never tokens in the address), which
// suits the app's #/ routes; the client swaps the code for a session and removes it from the address bar.
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { BACKEND } from './config';

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  if (!BACKEND) return null;
  client ??= createClient(BACKEND.url, BACKEND.key, {
    auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  return client;
}
