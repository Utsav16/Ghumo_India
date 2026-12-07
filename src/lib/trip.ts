// The trip: an ordered list of destinations with nights at each. Dates follow from the start date.
import { addDays, isIsoDate } from './dates';
import { kmBetween, type LatLon } from './geo';

export interface TripStop {
  id: string;
  dest: string;
  nights: number;
}

export interface Trip {
  v: 1;
  name: string;
  start: string; // "2027-03-12" or "" when not chosen yet
  stops: TripStop[];
}

export const MAX_STOPS = 20;
export const MAX_NIGHTS = 30;
export const DEFAULT_NIGHTS = 2;

let seq = 0;
export function newId(): string {
  seq += 1;
  return Date.now().toString(36) + seq.toString(36) + Math.random().toString(36).slice(2, 6);
}

export function emptyTrip(): Trip {
  return { v: 1, name: 'My India trip', start: '', stops: [] };
}

const clampNights = (n: number) => Math.min(MAX_NIGHTS, Math.max(0, Math.round(n)));

/** Rebuild a trip from storage, dropping anything malformed or unknown. */
export function cleanTrip(raw: unknown, known: (dest: string) => boolean): Trip {
  const t = emptyTrip();
  if (!raw || typeof raw !== 'object') return t;
  const r = raw as Record<string, unknown>;
  if (typeof r.name === 'string' && r.name.trim()) t.name = r.name.trim().slice(0, 80);
  if (isIsoDate(r.start)) t.start = r.start;
  if (Array.isArray(r.stops)) {
    for (const s of r.stops) {
      if (t.stops.length >= MAX_STOPS) break;
      if (!s || typeof s !== 'object') continue;
      const x = s as Record<string, unknown>;
      if (typeof x.dest !== 'string' || !known(x.dest)) continue;
      const nights = typeof x.nights === 'number' && Number.isFinite(x.nights) ? clampNights(x.nights) : DEFAULT_NIGHTS;
      t.stops.push({ id: typeof x.id === 'string' && x.id ? x.id.slice(0, 40) : newId(), dest: x.dest, nights });
    }
  }
  return t;
}

export function addStop(t: Trip, dest: string, nights = DEFAULT_NIGHTS): Trip {
  if (t.stops.length >= MAX_STOPS) return t;
  return { ...t, stops: [...t.stops, { id: newId(), dest, nights: clampNights(nights) }] };
}

export function removeStop(t: Trip, id: string): Trip {
  return { ...t, stops: t.stops.filter((s) => s.id !== id) };
}

export function moveStop(t: Trip, id: string, delta: number): Trip {
  const i = t.stops.findIndex((s) => s.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= t.stops.length) return t;
  const stops = t.stops.slice();
  [stops[i], stops[j]] = [stops[j], stops[i]];
  return { ...t, stops };
}

export function setNights(t: Trip, id: string, nights: number): Trip {
  return { ...t, stops: t.stops.map((s) => (s.id === id ? { ...s, nights: clampNights(nights) } : s)) };
}

export function setStart(t: Trip, start: string): Trip {
  return { ...t, start: isIsoDate(start) ? start : '' };
}

export function rename(t: Trip, name: string): Trip {
  return { ...t, name: name.slice(0, 80) };
}

export interface ScheduledStop extends TripStop {
  index: number;
  dayStart: number; // day 1 is the start date
  dayEnd: number;
  arrive?: string;
  depart?: string;
}

export interface Schedule {
  stops: ScheduledStop[];
  nights: number;
  days: number;
  end?: string;
}

/** Days and dates for every stop. You travel on the morning you leave one stop and arrive at the next. */
export function schedule(t: Trip): Schedule {
  let day = 1;
  const stops = t.stops.map((s, index) => {
    const dayStart = day;
    const dayEnd = day + s.nights;
    day = dayEnd;
    const out: ScheduledStop = { ...s, index, dayStart, dayEnd };
    if (t.start) {
      out.arrive = addDays(t.start, dayStart - 1);
      out.depart = addDays(t.start, dayEnd - 1);
    }
    return out;
  });
  const nights = t.stops.reduce((n, s) => n + s.nights, 0);
  return { stops, nights, days: t.stops.length ? nights + 1 : 0, end: t.start && t.stops.length ? addDays(t.start, nights) : undefined };
}

export type LegMode = 'road' | 'train' | 'flight';

export interface Leg {
  km: number; // straight line
  roadKm: number; // rough road distance
  mode: LegMode;
  hours: { road: number; train: number; flight?: number };
}

const half = (h: number) => Math.max(0.5, Math.round(h * 2) / 2);

/** Rough travel between two places: a suggestion of how to go, not a timetable. */
export function legBetween(a: LatLon, b: LatLon): Leg {
  const d = kmBetween(a, b);
  const roadKm = Math.round(d * 1.3);
  return {
    km: Math.round(d),
    roadKm,
    mode: d > 750 ? 'flight' : d > 280 ? 'train' : 'road',
    hours: {
      road: half(roadKm / 50),
      train: half(roadKm / 55),
      flight: d > 500 ? half(1 + d / 750) : undefined,
    },
  };
}

export function fmtHours(h: number): string {
  if (h < 1) return 'under an hour';
  return (Number.isInteger(h) ? String(h) : h.toFixed(1)) + ' h';
}

export interface RouteTemplate {
  id: string;
  name: string;
  blurb: string;
  stops: Array<[string, number]>;
}

/** Popular first routes for visitors to India. */
export const ROUTE_TEMPLATES: RouteTemplate[] = [
  { id: 'golden-triangle', name: 'Golden Triangle', blurb: "India's classic first trip: Mughal Delhi, the Taj Mahal and Jaipur's forts.", stops: [['delhi', 3], ['agra', 1], ['jaipur', 2]] },
  { id: 'royal-rajasthan', name: 'Royal Rajasthan', blurb: 'The pink, blue and lake cities: forts, palaces and the desert.', stops: [['delhi', 2], ['jaipur', 3], ['jodhpur', 2], ['udaipur', 3]] },
  { id: 'ganges', name: 'Along the Ganges', blurb: 'Yoga in Rishikesh and the ancient ghats of Varanasi.', stops: [['delhi', 2], ['rishikesh', 3], ['varanasi', 3]] },
  { id: 'kerala', name: 'Kerala backwaters', blurb: 'Old Kochi, then houseboats and canals around Alleppey.', stops: [['kochi', 3], ['alleppey', 2]] },
  { id: 'beaches-ruins', name: 'Beaches and ruins', blurb: "Goa's beaches, quiet Gokarna and the ruins of Hampi.", stops: [['goa', 3], ['gokarna', 2], ['hampi', 3]] },
  { id: 'coffee-hills', name: 'Coffee hills', blurb: 'Misty estates and Western Ghats treks in Coorg and Chikmagalur.', stops: [['coorg', 3], ['chikmagalur', 2]] },
];

export function applyTemplate(t: Trip, tpl: RouteTemplate, known: (dest: string) => boolean): Trip {
  return { ...t, stops: tpl.stops.filter(([d]) => known(d)).map(([dest, nights]) => ({ id: newId(), dest, nights })) };
}
