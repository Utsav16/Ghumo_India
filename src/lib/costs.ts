// What a trip is likely to cost: every figure has a source and the date it was read, and is shown as a low–high range
// marked "estimate". Ghumo India has no live prices, so stays link out to today's prices. Where no source gives a
// figure (an upper limit for luxury, flights), the estimate says so instead of guessing.
import type { Destination } from '../data/types';
import { PLACE_RULES, S, type Src } from '../data/advice';
import { legBetween, schedule, type Level, type Trip } from './trip';

export { LEVELS, type Level } from './trip';
export const LEVEL_LABEL: Record<Level, string> = { budget: 'Budget', mid: 'Mid-range', comfort: 'Comfort' };

const WV_COSTS: Src = { label: 'Wikivoyage: India, "Costs" (read 7 Dec 2026)', url: 'https://en.wikivoyage.org/wiki/India#Costs' };
const WV_CAR: Src = { label: 'Wikivoyage: Chikmagalur (edited 20 Oct 2026)', url: 'https://en.wikivoyage.org/wiki/Chikmagalur' };

interface Rate { low: number; high: number | null; basis: string; src: Src }

/** A room for the night (two people share a room). */
export const STAY: Record<Level, Rate> = {
  budget: { low: 200, high: 800, basis: 'a simple hotel room, often without AC', src: WV_COSTS },
  mid: { low: 2500, high: 5000, basis: 'a room in a good hotel', src: WV_COSTS },
  comfort: { low: 5000, high: null, basis: 'above a good hotel; no figure is given for luxury', src: WV_COSTS },
};
/** Food and drinks for one person for a day. */
export const FOOD: Record<Level, Rate> = {
  budget: { low: 450, high: 450, basis: '2 full meals and fruit (₹350), plus chai, water and soft drinks (₹100)', src: WV_COSTS },
  mid: { low: 1200, high: 1200, basis: 'good meals', src: WV_COSTS },
  comfort: { low: 1200, high: null, basis: 'from ₹1,200; no upper figure is given', src: WV_COSTS },
};
/** Getting around a city for a day: per person on buses and shared autos, per group by taxi. */
export const LOCAL: Record<Level, Rate & { per: 'person' | 'group' }> = {
  budget: { low: 100, high: 200, per: 'person', basis: 'buses, shared autos and rickshaws', src: WV_COSTS },
  mid: { low: 1800, high: 1800, per: 'group', basis: 'taxi and bus', src: WV_COSTS },
  comfort: { low: 1800, high: null, per: 'group', basis: 'taxis; from ₹1,800', src: WV_COSTS },
};

// Seat61's example fares (₹, page of 15 Oct 2026) on four routes of known length (km), by class.
const TRAIN_FARES: Record<'SL' | '3A' | '2A' | '1A', Array<[number, number]>> = {
  SL: [[235, 174], [742, 430], [886, 434], [1518, 622]],
  '3A': [[235, 555], [742, 1128], [886, 1143], [1518, 1624]],
  '2A': [[235, 759], [742, 1595], [886, 1604], [1518, 2338]],
  '1A': [[742, 2679], [886, 2693], [1518, 3962]],
};
/** A straight line through the example fares (least squares): the fare per km falls with distance, so not one flat rate. */
function line(points: Array<[number, number]>): (km: number) => number {
  const n = points.length, sx = points.reduce((s, [x]) => s + x, 0), sy = points.reduce((s, [, y]) => s + y, 0);
  const sxx = points.reduce((s, [x]) => s + x * x, 0), sxy = points.reduce((s, [x, y]) => s + x * y, 0);
  const b = (n * sxy - sx * sy) / (n * sxx - sx * sx), a = (sy - b * sx) / n;
  return (km) => Math.max(0, a + b * km);
}
const FARE = Object.fromEntries(Object.entries(TRAIN_FARES).map(([k, v]) => [k, line(v)])) as Record<keyof typeof TRAIN_FARES, (km: number) => number>;
/** Which classes each level travels in: the low end of the range is the first class, the high end the second. */
const TRAIN_CLASS: Record<Level, [keyof typeof TRAIN_FARES, keyof typeof TRAIN_FARES]> = { budget: ['SL', '3A'], mid: ['3A', '2A'], comfort: ['2A', '1A'] };
const BUS_PER_KM = 2; // Wikivoyage: India, read 5 Dec 2026
const CAR_PER_KM = 10; // one source so far: Wikivoyage Chikmagalur

export interface CostLine { id: string; label: string; low: number; high: number | null; basis: string; src?: Src }
export interface Estimate {
  lines: CostLine[];
  low: number;
  high: number | null; // null: open-ended (a figure without an upper limit)
  unknown: string[]; // what is not in the estimate
  budget?: number;
  status?: 'fits' | 'tight' | 'over';
}

const round = (n: number) => Math.round(n / 50) * 50;
const times = (r: { low: number; high: number | null }, k: number) => ({ low: round(r.low * k), high: r.high === null ? null : round(r.high * k) });

/** A ticket price for foreign visitors, when the rules list one ("₹1,100 (₹50 less online)" gives 1100), and its source. */
export function foreignTicket(dest: string, name: string): { fee: number; src?: Src } | undefined {
  const r = PLACE_RULES.find((x) => x.dest === dest && x.match.test(name));
  const t = r?.tickets?.find(([who]) => /^foreign/i.test(who));
  const m = t && /₹\s?([\d,]+)/.exec(t[1]);
  return m && r ? { fee: Number(m[1].replace(/,/g, '')), src: r.src[0] } : undefined;
}

export interface EstimateOptions {
  level: Level; // the trip's travel style; a stop can choose its own stay level
  travellers: number;
  budget?: number; // in rupees, for the whole trip
  /** The places chosen to see, per stop id (their names), for entry tickets. */
  sights?: Record<string, string[]>;
}

export function estimate(trip: Trip, find: (id: string) => Destination | undefined, o: EstimateOptions): Estimate {
  const people = Math.max(1, Math.round(o.travellers));
  const rooms = Math.ceil(people / 2);
  const sched = schedule(trip);
  const lines: CostLine[] = [];
  const unknown: string[] = ['Flights to India and back', 'Visa fees', 'Shopping and tips'];

  for (const s of sched.stops) {
    const d = find(s.dest);
    if (!d || s.nights <= 0) continue;
    const lvl = s.stay?.level || o.level;
    const r = STAY[lvl];
    lines.push({ id: 'stay-' + s.id, label: 'Stay in ' + d.name + ': ' + s.nights + (s.nights === 1 ? ' night' : ' nights') + (rooms > 1 ? ', ' + rooms + ' rooms' : ''),
      ...times(r, s.nights * rooms), basis: LEVEL_LABEL[lvl] + ': ' + r.basis + ', ₹' + r.low.toLocaleString('en-IN') + (r.high ? '–' + r.high.toLocaleString('en-IN') : '+') + ' a night', src: r.src });
  }

  const days = sched.days;
  if (days) {
    const f = FOOD[o.level];
    lines.push({ id: 'food', label: 'Food and drinks: ' + days + ' days' + (people > 1 ? ', ' + people + ' people' : ''), ...times(f, days * people), basis: f.basis, src: f.src });
    const g = LOCAL[o.level];
    lines.push({ id: 'local', label: 'Getting around in the cities: ' + days + ' days', ...times(g, days * (g.per === 'person' ? people : 1)),
      basis: g.basis + (g.per === 'person' ? ', per person' : ', for your group'), src: g.src });
  }

  sched.stops.forEach((s, i) => {
    const a = find(s.dest), next = sched.stops[i + 1], b = next && find(next.dest);
    if (!a || !b) return;
    const leg = legBetween(a, b);
    const label = a.name + ' → ' + b.name;
    if (leg.mode === 'train') {
      const [lo, hi] = TRAIN_CLASS[o.level];
      lines.push({ id: 'leg-' + s.id, label: 'Train ' + label + (people > 1 ? ', ' + people + ' people' : ''),
        low: round(FARE[lo](leg.roadKm) * 0.8 * people), high: round(FARE[hi](leg.roadKm) * 1.2 * people),
        basis: lo + ' to ' + hi + ' class, about ' + leg.roadKm + ' km, from example fares, ±20%', src: S.seat61 });
    } else if (leg.mode === 'road') {
      const car = o.level !== 'budget';
      lines.push({ id: 'leg-' + s.id, label: (car ? 'Car with driver ' : 'Bus ') + label,
        low: round(leg.roadKm * (car ? CAR_PER_KM : BUS_PER_KM) * (car ? 1 : people) * 0.8), high: round(leg.roadKm * (car ? CAR_PER_KM : BUS_PER_KM) * (car ? 1 : people) * 1.2),
        basis: (car ? '₹' + CAR_PER_KM + ' a km, for the car' : '₹' + BUS_PER_KM + ' a km, per person') + ', about ' + leg.roadKm + ' km, ±20%', src: car ? WV_CAR : S.india });
    } else {
      unknown.push('Flight ' + label + ' (check a fare search)');
    }
  });

  for (const s of sched.stops) {
    for (const name of o.sights?.[s.id] || []) {
      const t = foreignTicket(s.dest, name);
      if (t) lines.push({ id: 'ticket-' + s.id + '-' + name, label: name + ' entry' + (people > 1 ? ', ' + people + ' people' : ''), low: t.fee * people, high: t.fee * people,
        basis: 'the ticket for foreign visitors', src: t.src });
    }
  }
  if (sched.stops.length) unknown.push('Other entry tickets (most are not listed yet)');

  const low = lines.reduce((n, l) => n + l.low, 0);
  const high = lines.some((l) => l.high === null) ? null : lines.reduce((n, l) => n + (l.high as number), 0);
  const out: Estimate = { lines, low, high, unknown };
  if (o.budget && o.budget > 0) {
    out.budget = o.budget;
    out.status = low > o.budget ? 'over' : high !== null && high <= o.budget ? 'fits' : 'tight';
  }
  return out;
}

/** How many travel when the trip doesn't say: from the travel style's group. */
export const GROUP_SIZE = { solo: 1, couple: 2, friends: 3, family: 4 } as const;
export const travellersOf = (trip: Trip, group: keyof typeof GROUP_SIZE): number => trip.travellers || GROUP_SIZE[group];

export const rupees = (n: number) => '₹' + Math.round(n).toLocaleString('en-IN');
export const range = (low: number, high: number | null) => (high === null ? 'from ' + rupees(low) : low === high ? rupees(low) : rupees(low) + '–' + rupees(high).slice(1));
