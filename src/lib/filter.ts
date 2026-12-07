import type { CatId, Place } from '../data/types';

/** "see" = everything worth visiting: all categories except food and stays. */
export type CatFilter = 'see' | CatId;

export type Counts = Record<CatFilter, number>;

export function isSee(p: Place): boolean {
  return p.cat !== 'stay' && p.cat !== 'eat';
}

export function matchesQuery(p: Place, q: string): boolean {
  const needle = q.trim().toLowerCase();
  if (!needle) return true;
  return (p.name + ' ' + p.sub + ' ' + (p.local || '')).toLowerCase().includes(needle);
}

/** Places matching the search and the category, plus counts per category for the current search. */
export function filterPlaces(places: readonly Place[], q: string, cat: CatFilter): { list: Place[]; counts: Counts } {
  const found = places.filter((p) => matchesQuery(p, q));
  const counts: Counts = { see: 0, nature: 0, heritage: 0, sight: 0, eat: 0, stay: 0 };
  for (const p of found) {
    counts[p.cat]++;
    if (isSee(p)) counts.see++;
  }
  const list = found.filter((p) => (cat === 'see' ? isSee(p) : p.cat === cat));
  return { list, counts };
}
