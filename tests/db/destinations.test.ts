// The destinations table (supabase/migrations/*destinations*.sql) knows exactly the destinations the app knows, so a
// trip or saved place in any of them can be stored, and nothing else can.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, migrate, supabaseLike } from './supabase-like';

const CONFIG = Object.values(import.meta.glob('../../pipeline/destinations.json', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0];
const APP = (JSON.parse(CONFIG) as { destinations: Array<{ id: string; name: string }> }).destinations;
const A = '00000000-0000-4000-8000-00000000000a';
let db: PGlite;

beforeAll(async () => {
  db = await supabaseLike();
  await migrate(db); // every migration, in order
  await db.query('insert into auth.users (id) values ($1)', [A]);
}, 60000);

describe('destinations', () => {
  it('are the same as the app\'s, with the same names', async () => {
    await asUser(db, null, async () => {
      const r = await db.query<{ id: string; name: string }>('select id, name from destinations');
      const byId = (a: { id: string }, b: { id: string }) => (a.id < b.id ? -1 : 1);
      expect(r.rows.map(({ id, name }) => ({ id, name })).sort(byId)).toEqual(APP.map(({ id, name }) => ({ id, name })).sort(byId));
      expect(APP.length).toBeGreaterThanOrEqual(100);
    });
  });

  it('let a traveller save a trip and a place in a new city, but not in an unknown one', async () => {
    await asUser(db, A, async () => {
      await db.query(`insert into trips (user_id, stops) values ($1, '[{"id":"s1","dest":"leh","nights":3},{"id":"s2","dest":"kaziranga","nights":2}]')`, [A]);
      await db.query(`insert into saved_places (user_id, place_id, dest, name, cat, lat, lon) values ($1, 'n1', 'konark', 'Sun Temple', 'heritage', 19.89, 86.09)`, [A]);
      await expect(db.query(`update trips set stops = '[{"id":"s3","dest":"atlantis","nights":1}]' where user_id = $1`, [A])).rejects.toThrow();
    });
  });

  it('can be added again without harm', async () => {
    const sql = Object.entries(import.meta.glob('../../supabase/migrations/*more_destinations.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)[0][1];
    await db.exec(sql);
    const r = await db.query<{ n: number }>('select count(*)::int as n from destinations');
    expect(r.rows[0].n).toBe(APP.length);
  });
});
