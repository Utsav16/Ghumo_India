// A small stand-in for the parts of Supabase the migrations rely on, on real Postgres (PGlite, in WebAssembly):
// the anon / authenticated / service_role roles, auth.users, and auth.uid(), which in Supabase reads the user id from
// the login token. Here a test sets that id directly, then switches role, so the row rules run exactly as online.
import { PGlite } from '@electric-sql/pglite';

// Every migration, as text, in file-name (= date) order.
const MIGRATIONS = Object.entries(import.meta.glob('../../supabase/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)
  .sort(([a], [b]) => a.localeCompare(b));

export async function supabaseLike(): Promise<PGlite> {
  const db = await PGlite.create();
  await db.exec(`
    create role anon nologin;
    create role authenticated nologin;
    create role service_role nologin bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated, service_role;
    grant usage on schema public to anon, authenticated, service_role;
  `);
  return db;
}

/** Applies the migrations in supabase/migrations in order, up to and including the named file (default: all). */
export async function migrate(db: PGlite, upTo = ''): Promise<void> {
  for (const [path, sql] of MIGRATIONS) {
    await db.exec(sql);
    if (upTo && path.endsWith('/' + upTo)) return;
  }
}

/** Runs fn as a signed-in traveller (a user id), or signed out (null), the way Supabase's API would. */
export async function asUser<T>(db: PGlite, user: string | null, fn: () => Promise<T>): Promise<T> {
  await db.query(`select set_config('request.jwt.claim.sub', $1, false)`, [user ?? '']);
  await db.exec(user ? 'set role authenticated' : 'set role anon');
  try {
    return await fn();
  } finally {
    await db.exec('reset role');
  }
}
