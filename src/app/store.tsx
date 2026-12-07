// What the app remembers in this browser: saved places, the trip, travel style and the last destination.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { destination } from '../data/catalog';
import type { CatId, Place } from '../data/types';
import { load, save } from '../lib/storage';
import { cleanTrip, emptyTrip, type Trip } from '../lib/trip';
import { PASSPORTS, type PassportKind } from '../lib/advice';

export interface SavedPlace {
  id: string;
  dest: string;
  name: string;
  cat: CatId;
  sub: string;
  lat: number;
  lon: number;
  km: number;
}

export interface Prefs {
  month: string;
  budget: 'budget' | 'mid' | 'comfort';
  group: 'solo' | 'couple' | 'friends' | 'family';
  pace: 'relaxed' | 'balanced' | 'packed';
  interests: string[];
  passport: PassportKind; // which entry rules apply (Get ready)
}

export const DEFAULT_PREFS: Prefs = { month: '', budget: 'mid', group: 'friends', pace: 'balanced', interests: ['heritage', 'food'], passport: '' };

const CAT_IDS = new Set<CatId>(['nature', 'heritage', 'sight', 'eat', 'stay']);
const known = (id: string) => !!destination(id);

function cleanSaved(raw: unknown): SavedPlace[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedPlace[] = [];
  const seen = new Set<string>();
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue;
    const s = x as Record<string, unknown>;
    if (typeof s.id !== 'string' || !/^[nwr]\d+$/.test(s.id) || seen.has(s.id)) continue;
    if (typeof s.dest !== 'string' || !known(s.dest) || typeof s.name !== 'string' || !CAT_IDS.has(s.cat as CatId)) continue;
    if (typeof s.lat !== 'number' || typeof s.lon !== 'number') continue;
    seen.add(s.id);
    out.push({ id: s.id, dest: s.dest, name: s.name.slice(0, 120), cat: s.cat as CatId, sub: typeof s.sub === 'string' ? s.sub.slice(0, 80) : '',
      lat: s.lat, lon: s.lon, km: typeof s.km === 'number' ? s.km : 0 });
  }
  return out.slice(0, 500);
}

function pick<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}

function cleanPrefs(raw: unknown): Prefs {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    month: typeof r.month === 'string' && /^(|[1-9]|1[0-2])$/.test(r.month) ? r.month : '',
    budget: pick(r.budget, ['budget', 'mid', 'comfort'] as const, DEFAULT_PREFS.budget),
    group: pick(r.group, ['solo', 'couple', 'friends', 'family'] as const, DEFAULT_PREFS.group),
    pace: pick(r.pace, ['relaxed', 'balanced', 'packed'] as const, DEFAULT_PREFS.pace),
    interests: Array.isArray(r.interests) ? r.interests.filter((x): x is string => typeof x === 'string').slice(0, 12) : DEFAULT_PREFS.interests,
    passport: pick(r.passport, PASSPORTS.map(([k]) => k), ''),
  };
}

interface Store {
  saved: SavedPlace[];
  isSaved: (id: string) => boolean;
  toggleSave: (p: Place | SavedPlace) => boolean;
  trip: Trip;
  updateTrip: (fn: (t: Trip) => Trip) => void;
  prefs: Prefs;
  setPrefs: (p: Prefs) => void;
  lastDest: string;
  setLastDest: (id: string) => void;
  /** Booking checklist: which items are done (by item id). */
  checks: Record<string, boolean>;
  setCheck: (id: string, done: boolean) => void;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState(() => load('saved', [], cleanSaved));
  const [trip, setTrip] = useState(() => load('trip', emptyTrip(), (r) => cleanTrip(r, known)));
  const [prefs, setPrefs] = useState(() => load('prefs', DEFAULT_PREFS, cleanPrefs));
  const [lastDest, setLastDest] = useState(() => load('lastDest', '', (r) => (typeof r === 'string' && known(r) ? r : '')));
  const [checks, setChecks] = useState<Record<string, boolean>>(() => load('checks', {}, (r) =>
    r && typeof r === 'object' ? Object.fromEntries(Object.entries(r as Record<string, unknown>).filter(([k, v]) => v === true && k.length < 80)) as Record<string, boolean> : {}));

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

  const value = useMemo<Store>(() => ({ saved, isSaved, toggleSave, trip, updateTrip, prefs, setPrefs, lastDest, setLastDest, checks, setCheck }),
    [saved, isSaved, toggleSave, trip, updateTrip, prefs, lastDest, checks, setCheck]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): Store {
  const s = useContext(StoreContext);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}
