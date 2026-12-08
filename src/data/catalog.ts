// Loads the generated data files. They are plain scripts (not JSON), so they also load when the app
// is opened straight from disk, where browsers block fetch().
import type { CatId, DataIndex, Destination, DestinationData } from './types';
import type { IconName } from '../components/Icon';

export interface CatMeta {
  id: CatId;
  label: string;
  icon: IconName;
  color: string;
  one: string;
  many: string;
}

export const CATS: CatMeta[] = [
  { id: 'nature', label: 'Nature', icon: 'mountain', color: '#2e7d32', one: 'nature spot', many: 'nature spots' },
  { id: 'heritage', label: 'Heritage', icon: 'temple', color: '#9a5800', one: 'heritage site', many: 'heritage sites' },
  { id: 'sight', label: 'Sights', icon: 'camera', color: '#7b3fbf', one: 'sight', many: 'sights' },
  { id: 'eat', label: 'Eat', icon: 'food', color: '#b3401a', one: 'place to eat', many: 'places to eat' },
  { id: 'stay', label: 'Stays', icon: 'bed', color: '#1f63c6', one: 'stay', many: 'stays' },
];

const catById = new Map(CATS.map((c) => [c.id, c]));
export function cat(id: CatId): CatMeta {
  return catById.get(id)!;
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      s.remove();
      reject(new Error('Could not load ' + src));
    };
    document.head.appendChild(s);
  });
}

/**
 * The data file keeps each food article (text, link, photo) once, and dishes refer to it by title ("ref"), because a
 * state's dishes repeat in each of its cities. This puts every dish back together, once, in place.
 */
export function expandFood(x: DataIndex): DataIndex {
  const foods = x.foods;
  if (!foods) return x;
  const whole = <T extends object>(v: T | null): T | null => {
    const r = v && (v as { ref?: unknown }).ref;
    if (typeof r !== 'string' || !foods[r]) return v;
    const { ref: _ref, ...rest } = v as T & { ref: string };
    return { ...foods[r], ...rest } as T;
  };
  for (const d of x.destinations) {
    if (!d.food) continue;
    d.food = { cuisine: whole(d.food.cuisine), dishes: d.food.dishes.map((dish) => whole(dish)!) };
  }
  delete x.foods;
  return x;
}
if (typeof window !== 'undefined' && window.GHUMO_INDEX) expandFood(window.GHUMO_INDEX);

let indexPromise: Promise<DataIndex> | null = null;
export function loadIndex(): Promise<DataIndex> {
  if (window.GHUMO_INDEX) return Promise.resolve(window.GHUMO_INDEX);
  if (!indexPromise) {
    indexPromise = loadScript('data/index.js').then(() => {
      if (!window.GHUMO_INDEX) throw new Error('The place data is missing. Run the data pipeline first.');
      return expandFood(window.GHUMO_INDEX);
    });
    indexPromise.catch(() => { indexPromise = null; });
  }
  return indexPromise;
}

export function destinations(): Destination[] {
  return window.GHUMO_INDEX ? window.GHUMO_INDEX.destinations : [];
}

export function destination(id: string | undefined | null): Destination | undefined {
  return id ? destinations().find((d) => d.id === id) : undefined;
}

const loading = new Map<string, Promise<DestinationData>>();

/** Places, food, stays, help and tips for one destination. Only known destination ids are ever loaded. */
export function loadDestination(id: string): Promise<DestinationData> {
  const ready = window.GHUMO_DEST && window.GHUMO_DEST[id];
  if (ready) return Promise.resolve(ready);
  if (!destination(id)) return Promise.reject(new Error('Unknown destination: ' + id));
  let p = loading.get(id);
  if (!p) {
    p = loadScript('data/dest-' + id + '.js').then(() => {
      const d = window.GHUMO_DEST && window.GHUMO_DEST[id];
      if (!d) throw new Error('The data file for ' + id + ' is empty.');
      return d;
    });
    p.catch(() => loading.delete(id));
    loading.set(id, p);
  }
  return p;
}

/** Data already loaded for a destination, without waiting. */
export function loaded(id: string): DestinationData | undefined {
  return window.GHUMO_DEST ? window.GHUMO_DEST[id] : undefined;
}
