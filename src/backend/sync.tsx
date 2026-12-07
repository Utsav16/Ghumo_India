// Keeps your trip, travel style, checklist ticks and saved places in your account. Which copy wins when this browser
// and your account differ is decided in rows.ts. Changes go out about a second after you make them. If that fails
// (offline), they are remembered in this browser and sent when the connection is back or on the next start.
// The data in this browser belongs to whoever last signed in here, so their changes count even while signed out.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { destination } from '../data/catalog';
import { useStore, type Snapshot } from '../app/store';
import { useToast } from '../app/toasts';
import { load, save } from '../lib/storage';
import { emptyTrip, type Trip } from '../lib/trip';
import { DEFAULT_PREFS, type SavedPlace } from '../lib/prefs';
import { useAuth } from './auth';
import { supabase } from './client';
import { mergeSaved, PREFS_COLUMNS, prefsPlan, prefsToRow, rowsToSaved, rowToPrefs, rowToTrip, SAVED_COLUMNS, sameTrip, savedToRow,
  TRIP_COLUMNS, tripPlan, tripToRow, type PrefsRow, type SavedRow, type TripRow } from './rows';

export type SyncStatus = 'off' | 'loading' | 'saving' | 'saved' | 'offline';

export interface Sync {
  status: SyncStatus;
  /** The first sign-in here found a different trip in your account: which one to keep. */
  conflict: { account: Trip; browser: Trip } | null;
  resolve: (keep: 'account' | 'browser') => void;
}

/** What still has to reach your account, and whose data this browser holds. */
interface Pending { owner: string; trip: boolean; prefs: boolean; adds: string[]; removes: string[] }
const KEY = 'sync';
const NONE: Pending = { owner: '', trip: false, prefs: false, adds: [], removes: [] };
const ids = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && /^[nwr]\d{1,15}$/.test(x)).slice(0, 600) : []);
function cleanPending(raw: unknown): Pending {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return { owner: typeof r.owner === 'string' && /^[0-9a-f-]{36}$/.test(r.owner) ? r.owner : '', trip: r.trip === true, prefs: r.prefs === true,
    adds: ids(r.adds), removes: ids(r.removes) };
}

const known = (id: string) => !!destination(id);
const SyncContext = createContext<Sync | null>(null);

/** Runs fn when value changes, but not on the first render. */
function useChange(value: unknown, fn: () => void) {
  const first = useRef(true);
  const cb = useRef(fn);
  cb.current = fn;
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    cb.current();
  }, [value]);
}

export function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const store = useStore();
  const toast = useToast();
  const [status, setStatus] = useState<SyncStatus>('off');
  const [conflict, setConflict] = useState<Sync['conflict']>(null);

  const now = useRef(store);
  now.current = store;
  const pending = useRef<Pending>(load(KEY, NONE, cleanPending));
  const live = useRef(false); // your account's copy is loaded: changes here are now sent
  const fromAccount = useRef({ trip: false, prefs: false, saved: false }); // the next change came from your account: don't count it
  const prevSaved = useRef<SavedPlace[]>(store.saved);
  const conflictRef = useRef(conflict);
  conflictRef.current = conflict;
  const timer = useRef(0);
  const uid = user?.id || '';

  const mark = useCallback((p: Partial<Pending>) => {
    pending.current = { ...pending.current, ...p };
    save(KEY, pending.current);
  }, []);

  const flush = useCallback(async () => {
    const sb = supabase();
    if (!sb || !uid || !live.current) return;
    const p = pending.current, s = now.current;
    if (!(p.trip && !conflictRef.current) && !p.prefs && !p.adds.length && !p.removes.length) { setStatus('saved'); return; }
    setStatus('saving');
    try {
      // A change made while a request is on its way stays pending, and goes out next.
      if (p.trip && !conflictRef.current) {
        const { error } = await sb.from('trips').upsert(tripToRow(s.trip, uid) satisfies TripRow);
        if (error) throw error;
        if (now.current.trip === s.trip) mark({ trip: false });
      }
      if (p.prefs) {
        const { error } = await sb.from('preferences').upsert(prefsToRow(s.prefs, s.checks, s.lastDest, uid) satisfies PrefsRow);
        if (error) throw error;
        const c = now.current;
        if (c.prefs === s.prefs && c.checks === s.checks && c.lastDest === s.lastDest) mark({ prefs: false });
      }
      const adds = [...p.adds], removes = [...p.removes];
      const rows: SavedRow[] = s.saved.filter((x) => adds.includes(x.id)).map((x) => savedToRow(x, uid));
      if (rows.length) {
        const { error } = await sb.from('saved_places').upsert(rows, { onConflict: 'user_id,place_id', ignoreDuplicates: true });
        if (error) throw error;
      }
      if (removes.length) {
        const { error } = await sb.from('saved_places').delete().eq('user_id', uid).in('place_id', removes);
        if (error) throw error;
      }
      mark({ adds: pending.current.adds.filter((x) => !adds.includes(x)), removes: pending.current.removes.filter((x) => !removes.includes(x)) });
      const q = pending.current;
      if ((q.trip && !conflictRef.current) || q.prefs || q.adds.length || q.removes.length) { setStatus('saving'); soonRef.current(); return; }
      setStatus('saved');
    } catch {
      setStatus('offline');
    }
  }, [uid, mark]);

  const soon = useCallback(() => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => { void flush(); }, 900);
  }, [flush]);
  const soonRef = useRef(soon);
  soonRef.current = soon;
  useEffect(() => () => clearTimeout(timer.current), []);

  // Changes in this browser: count them if the data here belongs to someone, and send them when signed in.
  useChange(store.trip, () => {
    if (fromAccount.current.trip) { fromAccount.current.trip = false; return; }
    if (pending.current.owner) { mark({ trip: true }); soon(); }
  });
  const prefsKey = useMemo(() => ({}), [store.prefs, store.checks, store.lastDest]); // a new object whenever any of the three changes
  useChange(prefsKey, () => {
    if (fromAccount.current.prefs) { fromAccount.current.prefs = false; return; }
    if (pending.current.owner) { mark({ prefs: true }); soon(); }
  });
  useChange(store.saved, () => {
    const before = new Set(prevSaved.current.map((s) => s.id)), after = new Set(store.saved.map((s) => s.id));
    prevSaved.current = store.saved;
    if (fromAccount.current.saved) { fromAccount.current.saved = false; return; }
    if (!pending.current.owner) return;
    const added = [...after].filter((x) => !before.has(x)), removed = [...before].filter((x) => !after.has(x));
    if (!added.length && !removed.length) return;
    const p = pending.current;
    mark({ adds: [...p.adds.filter((x) => !removed.includes(x)), ...added], removes: [...p.removes.filter((x) => !added.includes(x)), ...removed] });
    soon();
  });

  // Signing in: load your account's copy and settle the differences.
  useEffect(() => {
    live.current = false;
    setConflict(null);
    const sb = supabase();
    if (!sb || !uid) { setStatus('off'); return; }
    let cancelled = false;
    setStatus('loading');
    (async () => {
      const [t, p, s] = await Promise.all([
        sb.from('trips').select(TRIP_COLUMNS).maybeSingle<Omit<TripRow, 'user_id'>>(),
        sb.from('preferences').select(PREFS_COLUMNS).maybeSingle<Omit<PrefsRow, 'user_id'>>(),
        sb.from('saved_places').select(SAVED_COLUMNS).order('saved_at', { ascending: false }).returns<Array<Omit<SavedRow, 'user_id'>>>(),
      ]);
      if (t.error || p.error || s.error) throw t.error || p.error || s.error;
      if (cancelled) return;
      const cur = now.current, pend = pending.current, owner = pend.owner;
      const remoteTrip = t.data ? rowToTrip(t.data, known) : null;
      const tp = tripPlan({ owner, user: uid, local: cur.trip, remote: remoteTrip, pending: pend.trip });
      const pp = prefsPlan({ owner, user: uid, hasRemote: !!p.data, pending: pend.prefs });
      const sv = mergeSaved({ owner, user: uid, local: cur.saved, remote: rowsToSaved(s.data || [], known), adds: pend.adds, removes: pend.removes });

      const next: Partial<Snapshot> = {};
      if (tp === 'pull' || tp === 'replace') next.trip = remoteTrip || emptyTrip();
      if (pp === 'pull' || pp === 'replace') {
        const r = p.data ? rowToPrefs(p.data, known) : { prefs: DEFAULT_PREFS, checks: {}, lastDest: '' };
        Object.assign(next, r);
      }
      next.saved = sv.list;
      fromAccount.current = { trip: !!next.trip && next.trip !== cur.trip, prefs: !!next.prefs, saved: true };
      now.current.hydrate(next);
      mark({ owner: uid, trip: tp === 'push', prefs: pp === 'push', adds: sv.upload.map((x) => x.id), removes: sv.remove });
      setConflict(tp === 'ask' && remoteTrip ? { account: remoteTrip, browser: cur.trip } : null);
      live.current = true;
      await flush();
      if ((tp === 'pull' || tp === 'replace') && remoteTrip?.stops.length && !sameTrip(remoteTrip, cur.trip)) toast('Loaded your trip from your account.');
    })().catch(() => { if (!cancelled) setStatus('offline'); });
    return () => { cancelled = true; };
  }, [uid, mark, flush, toast]);

  // Try again when the connection comes back, or when you return to the tab.
  useEffect(() => {
    if (!uid) return;
    const retry = () => { if (live.current && document.visibilityState === 'visible') void flush(); };
    window.addEventListener('online', retry);
    document.addEventListener('visibilitychange', retry);
    return () => { window.removeEventListener('online', retry); document.removeEventListener('visibilitychange', retry); };
  }, [uid, flush]);

  const resolve = useCallback((keep: 'account' | 'browser') => {
    const c = conflictRef.current;
    if (!c) return;
    setConflict(null);
    conflictRef.current = null;
    if (keep === 'account') {
      fromAccount.current.trip = true;
      now.current.hydrate({ trip: c.account });
    } else {
      mark({ trip: true });
      void flush();
    }
  }, [mark, flush]);

  const value = useMemo<Sync>(() => ({ status, conflict, resolve }), [status, conflict, resolve]);
  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): Sync {
  const s = useContext(SyncContext);
  if (!s) throw new Error('useSync outside SyncProvider');
  return s;
}
