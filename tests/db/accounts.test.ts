// Stage 1 database rules (supabase/migrations/20261207120000_accounts.sql), checked on real Postgres:
// each traveller sees and changes only their own rows, signed-out visitors see only the destinations,
// and bad data is refused by the database itself.
import type { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import { asUser, migrate, supabaseLike } from './supabase-like';

const A = '00000000-0000-4000-8000-00000000000a';
const B = '00000000-0000-4000-8000-00000000000b';
let db: PGlite;

const stop = (dest: string, nights: unknown, id: unknown = 's-' + dest) => ({ id, dest, nights });
const saveTrip = (user: string, stops: unknown[]) =>
  db.query(`insert into trips (user_id, stops) values ($1, $2::jsonb)
            on conflict (user_id) do update set stops = excluded.stops`, [user, JSON.stringify(stops)]);

beforeAll(async () => {
  db = await supabaseLike();
  await migrate(db, '20261207120000_accounts.sql');
  await db.query('insert into auth.users (id) values ($1), ($2)', [A, B]);
}, 60000);

describe('signed out', () => {
  it('can read the destinations and nothing else', async () => {
    await asUser(db, null, async () => {
      const r = await db.query<{ n: number }>('select count(*)::int as n from destinations');
      expect(r.rows[0].n).toBe(15);
      for (const t of ['profiles', 'trips', 'preferences', 'saved_places']) {
        await expect(db.query('select * from ' + t)).rejects.toThrow(/permission denied/);
      }
      await expect(db.query(`insert into destinations values ('mars', 'Mars')`)).rejects.toThrow(/permission denied/);
    });
  });
});

describe('trips', () => {
  it("saves and reads a traveller's own trip", async () => {
    await asUser(db, A, async () => {
      await saveTrip(A, [stop('delhi', 3), stop('agra', 1)]);
      const r = await db.query<{ stops: unknown }>('select stops from trips');
      expect(r.rows).toEqual([{ stops: [stop('delhi', 3), stop('agra', 1)] }]);
    });
  });

  it("keeps one traveller's trip invisible and untouchable to another", async () => {
    await asUser(db, B, async () => {
      expect((await db.query('select * from trips')).rows).toEqual([]);
      expect((await db.query(`update trips set name = 'Taken' where user_id = $1`, [A])).affectedRows).toBe(0);
      expect((await db.query('delete from trips where user_id = $1', [A])).affectedRows).toBe(0);
      await expect(db.query('insert into trips (user_id) values ($1)', [A])).rejects.toThrow(/row-level security/);
    });
    await asUser(db, A, async () => {
      expect((await db.query<{ name: string }>('select name from trips')).rows[0].name).toBe('My India trip');
    });
  });

  it('refuses stops in an unknown city, with bad nights, or without an id', async () => {
    await asUser(db, A, async () => {
      await expect(saveTrip(A, [stop('atlantis', 2)])).rejects.toThrow(/unknown destination/);
      await expect(saveTrip(A, [stop('goa', 31)])).rejects.toThrow(/whole number/);
      await expect(saveTrip(A, [stop('goa', 1.5)])).rejects.toThrow(/whole number/);
      await expect(saveTrip(A, [stop('goa', '2')])).rejects.toThrow(/needs an id/);
      await expect(saveTrip(A, [{ dest: 'goa', nights: 2 }])).rejects.toThrow(/needs an id/);
      await expect(saveTrip(A, ['goa'])).rejects.toThrow(/needs an id/);
    });
  });

  it('allows at most 20 stops', async () => {
    await asUser(db, A, async () => {
      const many = Array.from({ length: 21 }, (_, i) => stop('goa', 1, 's' + i));
      await expect(saveTrip(A, many)).rejects.toThrow(/check constraint/);
      await saveTrip(A, many.slice(0, 20));
    });
  });

  it('sets updated_at itself, so a client cannot fake it', async () => {
    await asUser(db, A, async () => {
      await db.query(`update trips set name = 'Later', updated_at = '2000-01-01' where user_id = $1`, [A]);
      const r = await db.query<{ recent: boolean }>(`select updated_at > now() - interval '1 minute' as recent from trips`);
      expect(r.rows[0].recent).toBe(true);
    });
  });
});

describe('saved places', () => {
  const save = (user: string, id: string) =>
    db.query(`insert into saved_places (user_id, place_id, dest, name, cat, lat, lon) values ($1, $2, 'agra', 'Taj Mahal', 'heritage', 27.17, 78.04)`, [user, id]);

  it('are private to their owner', async () => {
    await asUser(db, A, () => save(A, 'w1'));
    await asUser(db, B, async () => {
      expect((await db.query('select * from saved_places')).rows).toEqual([]);
      await expect(save(A, 'w2')).rejects.toThrow(/row-level security/);
    });
  });

  it('need a real OpenStreetMap id and a point in India', async () => {
    await asUser(db, A, async () => {
      await expect(save(A, 'x1')).rejects.toThrow(/check constraint/);
      await expect(db.query(`insert into saved_places (user_id, place_id, dest, name, cat, lat, lon) values ($1, 'n5', 'agra', 'Eiffel Tower', 'sight', 48.86, 2.29)`, [A]))
        .rejects.toThrow(/check constraint/);
    });
  });

  it('stop at 500 each', async () => {
    await asUser(db, B, async () => {
      await db.query(`insert into saved_places (user_id, place_id, dest, name, cat, lat, lon)
                      select $1, 'n' || g, 'goa', 'Beach ' || g, 'nature', 15.5, 73.8 from generate_series(1, 500) g`, [B]);
      await expect(save(B, 'n501')).rejects.toThrow(/up to 500/);
    });
  });
});

describe('profiles and preferences', () => {
  it('are private to their owner in this stage', async () => {
    await asUser(db, A, async () => {
      await db.query(`insert into profiles (id, name, country, languages) values ($1, 'Ana', 'Brazil', '{Portuguese,English}')`, [A]);
      await db.query(`insert into preferences (user_id, month, travel_group, checks) values ($1, 3, 'solo', '{"visa": true}')`, [A]);
    });
    await asUser(db, B, async () => {
      expect((await db.query('select * from profiles')).rows).toEqual([]);
      expect((await db.query('select * from preferences')).rows).toEqual([]);
      await expect(db.query(`insert into profiles (id, name) values ($1, 'Fake Ana')`, [A])).rejects.toThrow(/row-level security/);
    });
  });

  it('only take the listed choices', async () => {
    await asUser(db, B, async () => {
      await expect(db.query(`insert into profiles (id, name, gender) values ($1, 'Ben', 'robot')`, [B])).rejects.toThrow(/check constraint/);
      await expect(db.query(`insert into preferences (user_id, month) values ($1, 13)`, [B])).rejects.toThrow(/check constraint/);
      await expect(db.query(`insert into profiles (id, name, bio) values ($1, 'Ben', repeat('x', 401))`, [B])).rejects.toThrow(/check constraint/);
    });
  });
});

describe('deleting an account', () => {
  it("removes all of that traveller's rows", async () => {
    await db.query('delete from auth.users where id = $1', [A]);
    for (const [t, col] of [['profiles', 'id'], ['trips', 'user_id'], ['preferences', 'user_id'], ['saved_places', 'user_id']]) {
      const r = await db.query<{ n: number }>(`select count(*)::int as n from ${t} where ${col} = $1`, [A]);
      expect(r.rows[0].n, t).toBe(0);
    }
  });
});
