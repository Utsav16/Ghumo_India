// Turning the advice into warnings for this traveller's trip: pace, closed days, festivals, notices, seasons,
// and the safest way to make each journey. Pure functions, unit-tested.
import type { Destination, Place } from '../data/types';
import { CITY, EVENTS, NOTICES, PLACE_RULES, S, SCAMS, type Notice, type PlaceRule, type ScamLine, type Src } from '../data/advice';
import { addDays, fmtDay } from './dates';
import { fmtHours, legBetween, schedule, type Trip } from './trip';

export type Tone = 'info' | 'warn' | 'alert';
export interface Note { id: string; tone: Tone; text: string; src?: Src[]; link?: Src }

export const TRAIN_BOOKING_DAYS = 60; // most long-distance trains open for booking 60 days ahead (Seat61, Oct 2026)

/** 0 = Sunday ... 6 = Saturday, for a "2027-03-12" date. */
export function weekday(iso: string): number {
  return new Date(iso + 'T00:00:00Z').getUTCDay();
}

/** Every calendar day of a stay, from the arrival day to the departure day. */
export function daysOf(arrive: string, nights: number): string[] {
  const out: string[] = [];
  for (let i = 0; i <= Math.max(0, nights); i++) out.push(addDays(arrive, i));
  return out;
}

export function addMonths(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  t.setUTCDate(Math.min(d, last));
  return t.toISOString().slice(0, 10);
}

const overlaps = (aFrom: string, aTo: string, bFrom: string, bTo: string) => aFrom <= bTo && bFrom <= aTo;
const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function placeRule(p: Pick<Place, 'dest' | 'name'>): PlaceRule | undefined {
  return PLACE_RULES.find((r) => r.dest === p.dest && r.match.test(p.name));
}

/** Dated notices for a place (or a whole destination) that are not over yet. */
export function noticesFor(dest: string, today: string, name?: string): Notice[] {
  return NOTICES.filter((n) => n.dest === dest && n.until >= today && (!name || !n.match || n.match.test(name)));
}

export function scamsFor(dest: string): ScamLine[] {
  const ids = CITY[dest]?.scams || [];
  return ids.map((id) => SCAMS.find((s) => s.id === id)).filter((s): s is ScamLine => !!s);
}

const RELIGIOUS = /temple|mandir|mosque|masjid|church|cathedral|chapel|basilica|gurdwara|shrine|dargah|place of worship|monastery|stupa|synagogue|ghat/i;
export function isReligious(p: Pick<Place, 'sub' | 'name'>): boolean {
  return RELIGIOUS.test(p.sub) || RELIGIOUS.test(p.name);
}

/** Visiting rules for a place of worship, by its kind. */
export function etiquette(p: Pick<Place, 'sub' | 'name' | 'dest'>): string[] {
  const out = ['Take your shoes off where others do, and cover shoulders and knees.'];
  if (/gurdwara|dargah|mosque|masjid/i.test(p.sub + ' ' + p.name)) out.push('Cover your head (a scarf is fine).');
  if (p.dest === 'varanasi' && /temple|mandir/i.test(p.sub + ' ' + p.name)) out.push('Many temples in Varanasi are only open to Hindus.');
  out.push('Ask before taking photos of people or ceremonies.');
  return out;
}

// ---------- the trip ----------

export type Pace = 'relaxed' | 'balanced' | 'packed';
const NIGHTS_PER_CITY: Record<Pace, number> = { relaxed: 3, balanced: 2.5, packed: 1.5 };
const GUIDES: Src[] = [
  { label: 'Rough Guides: India travel tips', url: 'https://www.roughguides.com/india/travel-tips/' },
  { label: 'Hippie in Heels: 100 India travel tips (2020)', url: 'https://hippie-inheels.com/100-india-travel-tips/' },
];

/** Hours spent getting from a to b, door to door, the way Ghumo suggests. */
export function legHours(a: Destination, b: Destination): number {
  const leg = legBetween(a, b);
  return leg.mode === 'flight' ? (leg.hours.flight || 2) + 3 : leg.mode === 'train' ? leg.hours.train : leg.hours.road;
}

/** Is the trip trying to do too much? */
export function paceCheck(trip: Trip, find: (id: string) => Destination | undefined, pace: Pace = 'balanced'): Note[] {
  const s = schedule(trip);
  const stops = s.stops.map((x) => ({ ...x, d: find(x.dest) })).filter((x): x is typeof x & { d: Destination } => !!x.d);
  if (stops.length < 2) return [];
  const notes: Note[] = [];
  const perCity = s.nights / stops.length;
  const want = NIGHTS_PER_CITY[pace];
  if (perCity < want) {
    notes.push({ id: 'pace', tone: perCity < want - 1 ? 'alert' : 'warn', src: GUIDES,
      text: stops.length + ' cities in ' + s.nights + ' nights (' + perCity.toFixed(1).replace('.0', '') + ' a city) is a fast pace for India. '
        + 'Travel guides suggest about 3 nights per city, and one region at a time.' });
  }
  const short = stops.filter((x) => x.nights === 1).map((x) => x.d.name);
  if (short.length) {
    notes.push({ id: 'short', tone: 'info', text: '1 night in ' + short.join(', ') + ': much of it goes on arriving and leaving. A second night gives you a full day.' });
  }
  let hours = 0;
  for (let i = 1; i < stops.length; i++) hours += legHours(stops[i - 1].d, stops[i].d);
  const awake = Math.max(1, s.days) * 14;
  if (hours / awake > 0.2) {
    notes.push({ id: 'transit', tone: 'warn', text: 'About ' + fmtHours(Math.round(hours)) + ' of travel between cities: '
      + Math.round((100 * hours) / awake) + '% of your waking time. Drop a city, or fly the longest legs.' });
  }
  if (s.nights >= 10 && !stops.some((x) => x.nights >= 4)) {
    notes.push({ id: 'rest', tone: 'info', src: GUIDES, text: 'Plan a free day about once a week: rest days make a long trip in India much easier.' });
  }
  return notes;
}

/** Safety and timing notes for the journey from a to b, leaving on `date`. */
export function legNotes(a: Destination, b: Destination, date?: string): Note[] {
  const leg = legBetween(a, b);
  const notes: Note[] = [];
  const month = date ? Number(date.slice(5, 7)) : 0;
  if (leg.mode === 'road' && leg.hours.road >= 5) {
    notes.push({ id: 'day', tone: 'warn', src: [S.fcdoSafety], text: 'About ' + fmtHours(leg.hours.road) + ' by road: leave early and arrive before dark. Avoid travelling at night and in fog; a train is safer than a bus.' });
  }
  if (leg.mode === 'train' && leg.hours.train >= 8) {
    notes.push({ id: 'overnight', tone: 'info', src: [S.jodhpur, S.fcdoSafety], text: 'A long train ride (about ' + fmtHours(leg.hours.train) + '), perhaps overnight: lock your bag to the berth and do not accept food or drinks from strangers.' });
  }
  if ((month === 12 || month === 1) && (a.region === 'North' || b.region === 'North')) {
    notes.push({ id: 'fog', tone: 'warn', src: [S.agra, S.fcdoSafety], text: 'Fog season: trains and flights in the north are often late in late December and early January. Leave spare time for connections.' });
  }
  if (leg.mode === 'flight' && (a.id === 'goa' || b.id === 'goa')) {
    notes.push({ id: 'goa-airports', tone: 'info', src: [S.goa], text: 'Goa has two airports (Dabolim and Mopa): check which one your flight uses.' });
  }
  if (date && leg.mode !== 'flight') {
    const opens = addDays(date, -TRAIN_BOOKING_DAYS);
    notes.push({ id: 'opens', tone: 'info', src: [S.seat61], text: 'Train bookings open ' + TRAIN_BOOKING_DAYS + ' days ahead: from ' + fmtDay(opens) + ' for this ride. Look for the Foreign Tourist quota; online last-minute (Tatkal) tickets need an Aadhaar number.' });
  }
  return notes;
}

/** Closed days, notices, festivals and seasonal notes for each stop with dates. Keyed by stop id. */
export function stopNotes(trip: Trip, find: (id: string) => Destination | undefined): Record<string, Note[]> {
  const out: Record<string, Note[]> = {};
  for (const x of schedule(trip).stops) {
    const d = find(x.dest);
    if (!d) continue;
    const notes: Note[] = [];
    const month = x.arrive ? Number(x.arrive.slice(5, 7)) : 0;
    if (x.arrive && x.depart) {
      const days = daysOf(x.arrive, x.nights);
      for (const r of PLACE_RULES.filter((p) => p.dest === d.id && p.closedOn !== undefined)) {
        const closed = days.filter((day) => weekday(day) === r.closedOn);
        if (!closed.length) continue;
        const label = r.name;
        notes.push(closed.length === days.length
          ? { id: 'closed-' + d.id, tone: 'alert', src: r.src, text: 'You are in ' + d.name + ' only on a ' + WEEKDAY[r.closedOn!] + ', when the ' + label + ' is closed. Move a day, or add a night.' }
          : { id: 'closed-' + d.id, tone: 'warn', src: r.src, text: 'The ' + label + ' is closed on ' + WEEKDAY[r.closedOn!] + 's: plan it for another day than ' + closed.map(fmtDay).join(', ') + '.' });
      }
      for (const n of NOTICES.filter((k) => k.dest === d.id && overlaps(x.arrive!, x.depart!, k.from, k.until))) {
        notes.push({ id: n.id, tone: 'warn', text: n.title + ': ' + n.text, src: n.src, link: n.link });
      }
      for (const e of EVENTS.filter((k) => (k.where === 'india' || k.where.includes(d.id)) && overlaps(x.arrive!, x.depart!, k.start, k.end || k.start))) {
        notes.push({ id: 'event-' + e.name, tone: 'info', src: e.src,
          text: e.name + ' (' + fmtDay(e.start) + (e.end ? ' – ' + fmtDay(e.end) : '') + (e.tentative ? ', date not final' : '') + '): ' + e.note });
      }
    }
    for (const t of CITY[d.id]?.season || []) {
      if (month && t.months.includes(month)) notes.push({ id: 'season-' + t.months.join('-'), tone: 'info', text: t.text, src: t.src });
    }
    out[x.id] = notes;
  }
  return out;
}

// ---------- who can enter, and how ----------

export type PassportKind = '' | 'other' | 'japan' | 'korea' | 'uae' | 'nepal-bhutan' | 'maldives' | 'pakistan';
export const PASSPORTS: Array<[PassportKind, string]> = [
  ['other', 'Most countries (for example the UK, the US, Germany, Australia)'],
  ['japan', 'Japan'],
  ['korea', 'South Korea'],
  ['uae', 'United Arab Emirates'],
  ['nepal-bhutan', 'Nepal or Bhutan'],
  ['maldives', 'Maldives'],
  ['pakistan', 'Pakistan, or parents or grandparents born or living in Pakistan'],
];

export function entryAdvice(kind: PassportKind): { tone: Tone; title: string; text: string; src: Src[] } | null {
  switch (kind) {
    case 'other': return { tone: 'info', title: 'Apply for an e-Visa', src: [S.evisa],
      text: 'Most nationalities can get an e-Visa online: apply at least 4 days and at most 120 days before you arrive. Check that your country is on the official list first.' };
    case 'japan':
    case 'korea': return { tone: 'info', title: 'e-Visa, or a visa on arrival', src: [S.evisa],
      text: 'You can apply for an e-Visa, or get a visa on arrival at some major airports. Check the conditions before you fly.' };
    case 'uae': return { tone: 'info', title: 'e-Visa (visa on arrival only if you had an Indian visa before)', src: [S.evisa],
      text: 'UAE citizens can get a visa on arrival only if they have held an Indian e-Visa or regular visa before. Otherwise apply for an e-Visa.' };
    case 'nepal-bhutan': return { tone: 'info', title: 'No visa needed', src: [S.boi],
      text: 'Citizens of Nepal and Bhutan do not need a visa for India. Carry your passport or national ID.' };
    case 'maldives': return { tone: 'info', title: 'Visa-free stays', src: [S.boi],
      text: 'Maldivian citizens can visit India without a visa for short stays. Check the time limit before you go.' };
    case 'pakistan': return { tone: 'alert', title: 'Apply for a regular visa at an Indian mission', src: [S.evisa],
      text: 'People with a Pakistani passport, or whose parents or grandparents were born or lived permanently in Pakistan, cannot use the e-Visa or visa on arrival.' };
    default: return null;
  }
}
