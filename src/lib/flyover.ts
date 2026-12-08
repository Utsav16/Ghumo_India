// What the India fly-over and the seasons chart show: the classic 15 in a line down the country, or one region in
// flying order.
import type { Destination, RegionId } from '../data/types';

/** The classic fly-over, north to south, so it follows a sensible line down the country. */
export const TOUR = ['rishikesh', 'delhi', 'agra', 'varanasi', 'jaipur', 'jodhpur', 'udaipur', 'mumbai', 'goa', 'gokarna', 'hampi', 'chikmagalur', 'coorg', 'kochi', 'alleppey'];

export type FlyPick = 'classic' | RegionId;

/** Destinations in flying order: from the northernmost, always on to the nearest one not yet visited. */
export function flyingOrder(dests: Destination[]): Destination[] {
  const left = [...dests];
  const out: Destination[] = [];
  let at: Destination | undefined = left.reduce<Destination | undefined>((a, d) => (!a || d.lat > a.lat ? d : a), undefined);
  while (at) {
    const here: Destination = at;
    out.push(here);
    left.splice(left.indexOf(here), 1);
    const dist = (d: Destination) => Math.hypot(d.lat - here.lat, (d.lon - here.lon) * Math.cos((here.lat * Math.PI) / 180));
    at = left.reduce<Destination | undefined>((a, d) => (!a || dist(d) < dist(a) ? d : a), undefined);
  }
  return out;
}

export function picked(pick: FlyPick, all: Destination[]): Destination[] {
  if (pick === 'classic') return TOUR.map((id) => all.find((d) => d.id === id)).filter((d): d is Destination => !!d);
  return flyingOrder(all.filter((d) => d.region === pick));
}
