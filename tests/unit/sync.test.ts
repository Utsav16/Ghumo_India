// Your data as database rows, and which copy wins after signing in (src/backend/rows.ts).
import { describe, expect, it } from 'vitest';
import { mergeSaved, prefsPlan, prefsToRow, rowsToSaved, rowToPrefs, rowToTrip, sameTrip, savedToRow, tripPlan, tripToRow } from '../../src/backend/rows';
import { DEFAULT_PREFS, type SavedPlace } from '../../src/lib/prefs';
import type { Trip } from '../../src/lib/trip';

const known = (d: string) => ['delhi', 'agra', 'goa'].includes(d);
const U = '00000000-0000-4000-8000-00000000000a', V = '00000000-0000-4000-8000-00000000000b';
const trip = (stops: Array<[string, number]>, name = 'My India trip'): Trip =>
  ({ v: 1, name, start: '2027-03-12', stops: stops.map(([dest, nights], i) => ({ id: 's' + i, dest, nights })) });
const place = (id: string): SavedPlace => ({ id, dest: 'agra', name: 'Place ' + id, cat: 'heritage', sub: '', lat: 27.1, lon: 78, km: 1 });

describe('rows', () => {
  it('round-trips a trip, keeping only known cities, and caps the name at the database limit', () => {
    const t = trip([['delhi', 3], ['agra', 1]], 'x'.repeat(70));
    const row = tripToRow(t, U);
    expect(row).toMatchObject({ user_id: U, start_date: '2027-03-12', stops: [{ id: 's0', dest: 'delhi', nights: 3 }, { id: 's1', dest: 'agra', nights: 1 }] });
    expect(row.name).toHaveLength(60);
    expect(rowToTrip({ ...row, stops: [...row.stops, { id: 'z', dest: 'atlantis', nights: 2 }] }, known).stops.map((s) => s.dest)).toEqual(['delhi', 'agra']);
    expect(tripToRow({ ...t, name: '  ', start: '' }, U)).toMatchObject({ name: 'My India trip', start_date: null });
  });

  it('round-trips preferences, the checklist and the last city', () => {
    const row = prefsToRow({ ...DEFAULT_PREFS, month: '3', group: 'solo', passport: 'japan' }, { visa: true, bad: false as unknown as true }, 'goa', U);
    expect(row).toMatchObject({ month: 3, travel_group: 'solo', passport: 'japan', checks: { visa: true }, last_dest: 'goa' });
    const back = rowToPrefs(row, known);
    expect(back.prefs).toMatchObject({ month: '3', group: 'solo', passport: 'japan' });
    expect(back.lastDest).toBe('goa');
    expect(rowToPrefs({ ...row, month: null, last_dest: 'atlantis' }, known)).toMatchObject({ prefs: { month: '' }, lastDest: '' });
  });

  it('round-trips saved places and drops ones in unknown cities', () => {
    const rows = [savedToRow(place('n1'), U), { ...savedToRow(place('n2'), U), dest: 'atlantis' }];
    expect(rowsToSaved(rows, known).map((s) => s.id)).toEqual(['n1']);
  });
});

describe('which trip wins after signing in', () => {
  const local = trip([['goa', 3]]), remote = trip([['delhi', 2]]);
  it('never uploads another account\'s data from this browser', () => {
    expect(tripPlan({ owner: V, user: U, local, remote, pending: true })).toBe('replace');
    expect(tripPlan({ owner: V, user: U, local, remote: null, pending: false })).toBe('replace');
  });
  it('sends changes your account has not got yet, or a trip it has not got at all', () => {
    expect(tripPlan({ owner: U, user: U, local, remote, pending: true })).toBe('push');
    expect(tripPlan({ owner: '', user: U, local, remote: null, pending: false })).toBe('push');
  });
  it('asks on the first sign-in here when the two trips differ', () => {
    expect(tripPlan({ owner: '', user: U, local, remote, pending: false })).toBe('ask');
    expect(tripPlan({ owner: '', user: U, local: trip([]), remote, pending: false })).toBe('pull');
    expect(tripPlan({ owner: '', user: U, local: { ...remote, stops: remote.stops.map((s) => ({ ...s, id: 'other' })) }, remote, pending: false })).toBe('pull');
  });
  it("otherwise takes your account's copy", () => {
    expect(tripPlan({ owner: U, user: U, local, remote, pending: false })).toBe('pull');
  });
  it('compares trips by name, start and stops', () => {
    expect(sameTrip(local, { ...local, stops: local.stops.map((s) => ({ ...s, id: 'x' })) })).toBe(true);
    expect(sameTrip(local, { ...local, start: '' })).toBe(false);
  });
  it('treats preferences the same way, without asking', () => {
    expect(prefsPlan({ owner: V, user: U, hasRemote: true, pending: true })).toBe('replace');
    expect(prefsPlan({ owner: '', user: U, hasRemote: false, pending: false })).toBe('push');
    expect(prefsPlan({ owner: U, user: U, hasRemote: true, pending: false })).toBe('pull');
  });
});

describe('saved places after signing in', () => {
  const ids = (l: SavedPlace[]) => l.map((s) => s.id);
  it('adds this browser\'s places to your account on its first sign-in', () => {
    const r = mergeSaved({ owner: '', user: U, local: [place('n1'), place('n2')], remote: [place('n2'), place('n3')], adds: [], removes: [] });
    expect(ids(r.upload)).toEqual(['n1']);
    expect(ids(r.list)).toEqual(['n1', 'n2', 'n3']);
  });
  it('later, uploads only saves and removals that did not get through', () => {
    const r = mergeSaved({ owner: U, user: U, local: [place('n1'), place('n4')], remote: [place('n2'), place('n3')], adds: ['n4'], removes: ['n3'] });
    expect(ids(r.upload)).toEqual(['n4']);
    expect(r.remove).toEqual(['n3']);
    expect(ids(r.list)).toEqual(['n4', 'n2']);
  });
  it("never uploads another account's places", () => {
    const r = mergeSaved({ owner: V, user: U, local: [place('n1')], remote: [place('n2')], adds: ['n1'], removes: [] });
    expect(r).toEqual({ list: [place('n2')], upload: [], remove: [] });
  });
});
