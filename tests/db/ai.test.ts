// Stage 1b (supabase/migrations/20261207180000_trip_choices_and_ai.sql): the trip's choices and budget, and the AI
// planner's daily limit, checked on real Postgres.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, migrate, supabaseLike } from './supabase-like';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
const C = '00000000-0000-4000-8000-00000000000c';
let db: PGlite;

beforeAll(async () => {
  db = await supabaseLike();
  await migrate(db); // every migration, in order
  await db.query('insert into auth.users (id) values ($1), ($2), ($3)', [A, B, C]);
}, 60000);

describe('the trip keeps its choices and budget', () => {
  it('stores a stay, places to see and eat, a budget and the travellers', async () => {
    await asUser(db, A, async () => {
      const stops = [{ id: 's1', dest: 'goa', nights: 6, stay: { level: 'mid', place: { id: 'n1', name: 'Sea View' } },
        see: [{ id: 'w1', name: 'Fort Aguada' }], eat: [{ id: 'n2', name: 'Ritz Classic' }] }];
      await db.query('insert into trips (user_id, stops, budget, travellers) values ($1, $2::jsonb, 30000, 2)', [A, JSON.stringify(stops)]);
      const r = await db.query<{ budget: number; travellers: number; stops: Array<{ stay: unknown }> }>('select budget, travellers, stops from trips');
      expect(r.rows[0]).toMatchObject({ budget: 30000, travellers: 2 });
      expect(r.rows[0].stops[0].stay).toEqual({ level: 'mid', place: { id: 'n1', name: 'Sea View' } });
    });
  });
  it('refuses a budget of zero, or more than 20 travellers', async () => {
    await asUser(db, A, async () => {
      await expect(db.query('update trips set budget = 0')).rejects.toThrow(/check constraint/);
      await expect(db.query('update trips set travellers = 21')).rejects.toThrow(/check constraint/);
    });
  });
});

describe('the AI planner\'s daily limit', () => {
  const ask = () => db.query<{ left: number }>('select public.use_ai_quota() as left');

  it('needs a signed-in traveller', async () => {
    await asUser(db, null, async () => { await expect(ask()).rejects.toThrow(/permission denied/); });
  });

  it('gives each traveller 5 requests a day, then says so', async () => {
    await asUser(db, A, async () => {
      const left: number[] = [];
      for (let i = 0; i < 5; i++) left.push((await ask()).rows[0].left);
      expect(left).toEqual([4, 3, 2, 1, 0]);
      await expect(ask()).rejects.toThrow(/used the AI planner 5 times today/);
    });
    await asUser(db, B, async () => { expect((await ask()).rows[0].left).toBe(4); }); // B has their own count
  });

  it('keeps the counts out of reach of the website', async () => {
    await asUser(db, A, async () => { await expect(db.query('select * from private.ai_usage')).rejects.toThrow(/permission denied/); });
  });

  it('stops for everyone once the day\'s total is reached', async () => {
    await db.query('insert into private.ai_usage (user_id, day, count) values ($1, current_date, 300) on conflict (user_id, day) do update set count = 300', [C]);
    await asUser(db, B, async () => { await expect(ask()).rejects.toThrow(/busy today/); });
  });
});
