// The places a stop's days hold: your own list, or the city's famous places in their suggested order, as many as fit.
import type { Destination } from '../data/types';
import type { Choice } from './trip';

/** How many famous places the day plan fits in for a number of nights: 2 on the day you arrive, then 5 a day. */
export const seeCapacity = (nights: number) => (nights <= 0 ? 2 : 2 + (nights - 1) * 5);

/** The city's famous places in their suggested order, then the rest of its highlights. */
export function highlightsInOrder(d: Destination): Choice[] {
  const hs = d.highlights || [];
  const walk = (d.walk?.ids || []).map((id) => hs.find((h) => h.id === id)).filter((h): h is NonNullable<typeof h> => !!h);
  return [...walk, ...hs.filter((h) => !walk.includes(h))].map((h) => ({ id: h.id, name: h.name }));
}

/** The places to see at a stop: your own list, or the suggestion. */
export function seeAt(stop: { see?: Choice[]; nights: number }, d: Destination): Choice[] {
  return stop.see || highlightsInOrder(d).slice(0, seeCapacity(stop.nights));
}
