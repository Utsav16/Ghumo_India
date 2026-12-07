// What the app remembers in this browser: saved places, the trip, travel style and the last destination.
// When you sign in, src/backend/sync.tsx keeps the same data in your account too.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { destination } from '../data/catalog';
import type { Place } from '../data/types';
import { load, save } from '../lib/storage';
import { cleanTrip, emptyTrip, type Trip } from '../lib/trip';
import { cleanChecks, cleanPrefs, cleanSaved, DEFAULT_PREFS, type Prefs, type SavedPlace } from '../lib/prefs';

export type { Prefs, SavedPlace } from '../lib/prefs';
export { DEFAULT_PREFS } from '../lib/prefs';

const known = (id: string) => !!destination(id);

/** Everything the store holds, for loading your account's copy in one go. */
export interface Snapshot {
  trip: Trip;
  prefs: Prefs;
  saved: SavedPlace[];
  checks: Record<string, boolean>;
  lastDest: string;
}

interface Store extends Snapshot {
  isSaved: (id: string) => boolean;
  toggleSave: (p: Place | SavedPlace) => boolean;
  updateTrip: (fn: (t: Trip) => Trip) => void;
  setPrefs: (p: Prefs) => void;
  setLastDest: (id: string) => void;
  /** Booking checklist: which items are done (by item id). */
  setCheck: (id: string, done: boolean) => void;
  /** Replaces the given parts at once (used when your account's copy is loaded). */
  hydrate: (d: Partial<Snapshot>) => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(() => load('saved', [], (r) => cleanSaved(r, known)));
  const [trip, setTrip] = useState(() => load('trip', emptyTrip(), (r) => cleanTrip(r, known)));
  const [prefs, setPrefs] = useState(() => load('prefs', DEFAULT_PREFS, cleanPrefs));
  const [lastDest, setLastDest] = useState(() => load('lastDest', '', (r) => (typeof r === 'string' && known(r) ? r : '')));
  const [checks, setChecks] = useState<Record<string, boolean>>(() => load('checks', {}, cleanChecks));

  useEffect(() => save('checks', checks), [checks]);
  useEffect(() => save('saved', saved), [saved]);
  useEffect(() => save('trip', trip), [trip]);
  useEffect(() => save('prefs', prefs), [prefs]);
  useEffect(() => { if (lastDest) save('lastDest', lastDest); }, [lastDest]);

  const savedIds = useMemo(() => new Set(saved.map((s) => s.id)), [saved]);
  const isSaved = useCallback((id: string) => savedIds.has(id), [savedIds]);
  const toggleSave = useCallback((p: Place | SavedPlace) => {
    const on = !savedIds.has(p.id);
    setSaved((list) => (on
      ? [{ id: p.id, dest: p.dest, name: p.name, cat: p.cat, sub: p.sub, lat: p.lat, lon: p.lon, km: p.km }, ...list.filter((s) => s.id !== p.id)]
      : list.filter((s) => s.id !== p.id)));
    return on;
  }, [savedIds]);
  const updateTrip = useCallback((fn: (t: Trip) => Trip) => setTrip((t) => fn(t)), []);

  const setCheck = useCallback((id: string, done: boolean) => setChecks((c) => {
    const next = { ...c };
    if (done) next[id] = true; else delete next[id];
    return next;
  }), []);

  const hydrate = useCallback((d: Partial<Snapshot>) => {
    if (d.trip) setTrip(d.trip);
    if (d.prefs) setPrefs(d.prefs);
    if (d.saved) setSaved(d.saved);
    if (d.checks) setChecks(d.checks);
    if (d.lastDest !== undefined) setLastDest(d.lastDest);
  }, []);

  const value = useMemo<Store>(() => ({ saved, isSaved, toggleSave, trip, updateTrip, prefs, setPrefs, lastDest, setLastDest, checks, setCheck, hydrate }),
    [saved, isSaved, toggleSave, trip, updateTrip, prefs, lastDest, checks, setCheck, hydrate]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
