// Turns a request's trip (cities and nights) into the complete trip: a start date, a stay in every city that suits the
// price level, the places to see in order, and places to eat for the dinners. Everything comes from Ghumo India's data
// and stays open to change on the trip page.
import { loadDestination } from '../data/catalog';
import type { Destination, DestinationData, Place } from '../data/types';
import { addDays, isIsoDate } from './dates';
import { seeAt } from './picks';
import type { Choice, Level, Trip } from './trip';

/** Which kinds of stay suit each price level, best first (the kinds in the data come from OpenStreetMap). */
const STAY_KINDS: Record<Level, string[]> = {
  budget: ['Hostel', 'Guest house / homestay', 'Motel', 'Hotel'],
  mid: ['Hotel', 'Guest house / homestay', 'Cottage', 'Resort'],
  comfort: ['Resort', 'Hotel', 'Cottage'],
};

/** A stay near the centre, of a kind that suits the level, preferring places with a website or phone listed. */
export function pickStay(places: Place[], level: Level): Place | undefined {
  const kinds = STAY_KINDS[level];
  const near = places.filter((p) => p.cat === 'stay').sort((a, b) => a.km - b.km).slice(0, 60);
  const score = (p: Place) => {
    const k = kinds.indexOf(p.sub);
    const known = p.info && (p.info.web || p.info.phone || p.info.wikidata) ? 2 : 0;
    const stars = Number(p.info?.stars) || 0; // more stars for comfort, fewer for budget
    const fit = level === 'comfort' ? stars : level === 'budget' ? -stars : stars >= 4 ? -1 : stars;
    return (k < 0 ? 0 : (kinds.length - k) * 4) + known + fit - p.km * 0.6;
  };
  return near.sort((a, b) => score(b) - score(a))[0];
}

/** Places to eat for the dinners: the travel guide's picks first, then the best near the centre. */
export function pickEats(data: DestinationData, nights: number): Choice[] {
  const ids = [...(data.food?.wv || []), ...(data.food?.best || [])];
  const seen = new Set<string>();
  const out: Choice[] = [];
  for (const id of ids) {
    if (seen.has(id)) continue;
    seen.add(id);
    const p = data.places.find((x) => x.id === id);
    if (p) out.push({ id: p.id, name: p.name });
    if (out.length >= Math.min(3, Math.max(2, nights))) break;
  }
  return out;
}

/** A start date when the request had none: the 1st of the month asked for, or about a month from today. */
export function defaultStart(today: string, month?: number): string {
  if (month) {
    let y = Number(today.slice(0, 4));
    const first = (yy: number) => yy + '-' + String(month).padStart(2, '0') + '-01';
    if (first(y) <= today) y += 1;
    return first(y);
  }
  return addDays(today, 30);
}

export async function completeTrip(trip: Trip, level: Level, find: (id: string) => Destination | undefined, today: string, month?: number):
  Promise<{ trip: Trip; notes: string[] }> {
  const notes: string[] = [];
  const out: Trip = { ...trip };
  if (!isIsoDate(out.start)) {
    out.start = defaultStart(today, month);
    notes.push('Start date set to ' + out.start + ': change it on the trip.');
  }
  const datas = await Promise.all(out.stops.map((s) => loadDestination(s.dest).catch(() => undefined)));
  out.stops = out.stops.map((s, i) => {
    const d = find(s.dest), data = datas[i];
    const lvl = s.stay?.level || level;
    const stay = data ? pickStay(data.places, lvl) : undefined;
    return {
      ...s,
      stay: { level: lvl, ...(stay ? { place: { id: stay.id, name: stay.name } } : {}) },
      ...(d ? { see: seeAt(s, d) } : {}),
      ...(data ? { eat: pickEats(data, s.nights) } : {}),
    };
  });
  if (datas.some((x) => !x)) notes.push('Some cities could not load their places just now: choose their stays on the trip.');
  return { trip: out, notes };
}
