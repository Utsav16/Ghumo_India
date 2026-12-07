// The app's data as database rows and back (tables in supabase/migrations/20261207120000_accounts.sql), and which copy
// wins when this browser and your account differ. Pure functions, so every rule here is unit-tested.
import type { CatId } from '../data/types';
import { cleanTrip, type Trip } from '../lib/trip';
import { cleanChecks, cleanPrefs, cleanSaved, type Prefs, type SavedPlace } from '../lib/prefs';

type Known = (dest: string) => boolean;

export interface TripRow { user_id: string; name: string; start_date: string | null; stops: Trip['stops']; budget: number | null; travellers: number | null }
export interface PrefsRow {
  user_id: string; month: number | null; budget: Prefs['budget']; travel_group: Prefs['group']; pace: Prefs['pace'];
  interests: string[]; passport: string; checks: Record<string, boolean>; last_dest: string | null;
}
export interface SavedRow { user_id: string; place_id: string; dest: string; name: string; cat: CatId; sub: string; lat: number; lon: number; km: number }

export const TRIP_COLUMNS = 'name,start_date,stops,budget,travellers'; // budget, travellers: migration 20261207180000
export const PREFS_COLUMNS = 'month,budget,travel_group,pace,interests,passport,checks,last_dest';
export const SAVED_COLUMNS = 'place_id,dest,name,cat,sub,lat,lon,km';

export function tripToRow(t: Trip, user: string): TripRow {
  return { user_id: user, name: t.name.trim().slice(0, 60) || 'My India trip', start_date: t.start || null,
    stops: t.stops.map((s) => ({ id: s.id, dest: s.dest, nights: s.nights, ...(s.stay ? { stay: s.stay } : {}), ...(s.see ? { see: s.see } : {}),
      ...(s.eat ? { eat: s.eat } : {}) })),
    budget: t.budget ?? null, travellers: t.travellers ?? null };
}

export function rowToTrip(r: Omit<TripRow, 'user_id'>, known: Known): Trip {
  return cleanTrip({ v: 1, name: r.name, start: r.start_date || '', stops: r.stops, budget: r.budget ?? undefined, travellers: r.travellers ?? undefined }, known);
}

export function prefsToRow(p: Prefs, checks: Record<string, boolean>, lastDest: string, user: string): PrefsRow {
  return { user_id: user, month: p.month ? Number(p.month) : null, budget: p.budget, travel_group: p.group, pace: p.pace,
    interests: p.interests.slice(0, 12), passport: p.passport, checks: cleanChecks(checks), last_dest: lastDest || null };
}

export function rowToPrefs(r: Omit<PrefsRow, 'user_id'>, known: Known): { prefs: Prefs; checks: Record<string, boolean>; lastDest: string } {
  return {
    prefs: cleanPrefs({ month: r.month ? String(r.month) : '', budget: r.budget, group: r.travel_group, pace: r.pace, interests: r.interests, passport: r.passport }),
    checks: cleanChecks(r.checks),
    lastDest: r.last_dest && known(r.last_dest) ? r.last_dest : '',
  };
}

export function savedToRow(s: SavedPlace, user: string): SavedRow {
  return { user_id: user, place_id: s.id, dest: s.dest, name: s.name.slice(0, 120), cat: s.cat, sub: s.sub.slice(0, 80),
    lat: s.lat, lon: s.lon, km: Math.min(999, Math.max(0, s.km)) };
}

export function rowsToSaved(rows: Array<Omit<SavedRow, 'user_id'>>, known: Known): SavedPlace[] {
  return cleanSaved(rows.map((r) => ({ id: r.place_id, dest: r.dest, name: r.name, cat: r.cat, sub: r.sub, lat: r.lat, lon: r.lon, km: r.km })), known);
}

/** Two trips are the same when their name, start and stops match (stop ids aside). */
export function sameTrip(a: Trip, b: Trip): boolean {
  const key = (t: Trip) => JSON.stringify([t.name.trim(), t.start, t.stops.map((s) => [s.dest, s.nights])]);
  return key(a) === key(b);
}

/**
 * What to do with the trip after signing in:
 * - 'replace': another account's data is in this browser. Load yours, and never upload theirs.
 * - 'push': this browser has changes your account hasn't got yet, or your account has no trip.
 * - 'ask': the first sign-in in this browser, and it holds a different trip from your account's. You choose.
 * - 'pull': otherwise your account's copy wins: it may hold changes from another device.
 */
export function tripPlan(o: { owner: string; user: string; local: Trip; remote: Trip | null; pending: boolean }): 'replace' | 'push' | 'ask' | 'pull' {
  if (o.owner && o.owner !== o.user) return 'replace';
  if (o.pending || !o.remote) return 'push';
  if (!o.owner && o.local.stops.length && !sameTrip(o.local, o.remote)) return 'ask';
  return 'pull';
}

/** The same for preferences, without asking: they are quick to set again. */
export function prefsPlan(o: { owner: string; user: string; hasRemote: boolean; pending: boolean }): 'replace' | 'push' | 'pull' {
  if (o.owner && o.owner !== o.user) return 'replace';
  if (o.pending || !o.hasRemote) return 'push';
  return 'pull';
}

/**
 * Saved places after signing in. Your account's list, plus the places saved here that it lacks when this is the
 * browser's first sign-in or when saves didn't reach it yet, minus removals that didn't reach it.
 * Another account's places are never uploaded.
 */
export function mergeSaved(o: { owner: string; user: string; local: SavedPlace[]; remote: SavedPlace[]; adds: string[]; removes: string[] }):
  { list: SavedPlace[]; upload: SavedPlace[]; remove: string[] } {
  if (o.owner && o.owner !== o.user) return { list: o.remote, upload: [], remove: [] };
  const remoteIds = new Set(o.remote.map((s) => s.id));
  const removes = new Set(o.removes);
  const first = !o.owner;
  const upload = o.local.filter((s) => !remoteIds.has(s.id) && !removes.has(s.id) && (first || o.adds.includes(s.id)));
  const remove = o.remote.filter((s) => removes.has(s.id)).map((s) => s.id);
  const list = [...upload, ...o.remote.filter((s) => !removes.has(s.id))];
  return { list, upload, remove };
}
