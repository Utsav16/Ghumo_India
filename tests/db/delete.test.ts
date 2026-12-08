// "Delete my account" (supabase/migrations/20261208100000_delete_account.sql), on real Postgres.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, migrate, supabaseLike } from './supabase-like';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;

beforeAll(async () => {
  db = await supabaseLike();
  await migrate(db);
  await db.query('insert into auth.users (id) values ($1), ($2)', [A, B]);
  for (const u of [A, B]) {
    await asUser(db, u, async () => {
      await db.query(`insert into trips (user_id, stops, budget) values ($1, '[{"id":"s","dest":"goa","nights":3}]', 30000)`, [u]);
      await db.query(`insert into saved_places (user_id, place_id, dest, name, cat, lat, lon) values ($1, 'n1', 'goa', 'Beach', 'nature', 15.5, 73.8)`, [u]);
      await db.query('select public.use_ai_quota()');
    });
  }
}, 60000);

describe('deleting your account', () => {
  it('needs you to be signed in', async () => {
    await asUser(db, null, async () => { await expect(db.query('select public.delete_my_account()')).rejects.toThrow(/permission denied/); });
  });

  it('removes your account and everything stored with it, and nobody else\'s', async () => {
    await asUser(db, A, () => db.query('select public.delete_my_account()'));
    const count = async (sql: string, id: string) => (await db.query<{ n: number }>(sql, [id])).rows[0].n;
    expect(await count('select count(*)::int as n from auth.users where id = $1', A)).toBe(0);
    for (const t of ['trips', 'saved_places', 'private.ai_usage']) {
      expect(await count(`select count(*)::int as n from ${t} where user_id = $1`, A), t).toBe(0);
      expect(await count(`select count(*)::int as n from ${t} where user_id = $1`, B), t).toBe(1);
    }
  });
});
