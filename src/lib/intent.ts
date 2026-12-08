// "Hey, I want to plan a trip to Goa for 7 days, my budget is around 30k": what the traveller asked for, as data.
// The AI planner (supabase/functions/plan-trip) returns this shape; when it can't be reached, simple rules read the
// sentence instead. Either way the result is checked here before it becomes a trip, and every assumption is said.
import type { Destination } from '../data/types';
import { addDays, isIsoDate } from './dates';
import type { Prefs } from './prefs';
import { emptyTrip, LEVELS, MAX_NIGHTS, MAX_STOPS, MAX_TRAVELLERS, newId, type Level, type Trip } from './trip';
import { estimate, GROUP_SIZE, LEVEL_LABEL } from './costs';

export const INTEREST_IDS = ['heritage', 'nature', 'food', 'adventure', 'spiritual', 'shopping', 'photo', 'quiet'] as const;
const PACES = ['relaxed', 'balanced', 'packed'] as const;

export interface PlanRequest {
  stops: Array<{ dest: string; nights: number }>;
  start?: string; // "2027-01-10"
  month?: number; // 1-12
  budget?: number; // rupees, for the whole trip
  travellers?: number;
  level?: Level;
  pace?: Prefs['pace'];
  interests: string[];
  notes: string[]; // assumptions and things to know, in plain words
  unsupported: string[]; // places asked for that Ghumo India doesn't cover yet
  source: 'ai' | 'rules';
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : undefined);

/** Checks a request from the AI (or anywhere): unknown cities, impossible numbers and long texts are dropped. */
export function cleanPlanRequest(raw: unknown, known: (dest: string) => boolean, source: PlanRequest['source']): PlanRequest | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const stops = (Array.isArray(r.stops) ? r.stops : []).flatMap((s) => {
    const x = s && typeof s === 'object' ? (s as Record<string, unknown>) : {};
    const dest = str(x.dest, 40), nights = int(x.nights, 0, MAX_NIGHTS);
    return dest && known(dest) && nights !== undefined ? [{ dest, nights }] : [];
  }).slice(0, MAX_STOPS);
  if (!stops.length) return null;
  const list = (v: unknown, max: number, len: number) => (Array.isArray(v) ? v.map((x) => str(x, len)).filter(Boolean).slice(0, max) : []);
  const out: PlanRequest = {
    stops,
    interests: list(r.interests, 8, 20).filter((x) => (INTEREST_IDS as readonly string[]).includes(x)),
    notes: list(r.notes, 6, 200),
    unsupported: list(r.unsupported, 6, 60),
    source,
  };
  if (isIsoDate(r.start)) out.start = r.start;
  const month = int(r.month, 1, 12), budget = int(r.budget, 1, 10_000_000), travellers = int(r.travellers, 1, MAX_TRAVELLERS);
  if (month) out.month = month;
  if (budget) out.budget = budget;
  if (travellers) out.travellers = travellers;
  if (LEVELS.includes(r.level as Level)) out.level = r.level as Level;
  if ((PACES as readonly string[]).includes(r.pace as string)) out.pace = r.pace as Prefs['pace'];
  return out;
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15 };
const num = (s: string) => (/^\d+$/.test(s) ? Number(s) : WORDS[s.toLowerCase()]);
const INTEREST_WORDS: Array<[RegExp, string]> = [
  [/\b(beach|beaches|sea|nature|hills?|mountains?|views?|wildlife|backwaters?)\b/i, 'nature'], [/\b(food|eat|cuisine|street food|foodie)\b/i, 'food'],
  [/\b(history|heritage|forts?|palaces?|temples?|monuments?|culture)\b/i, 'heritage'], [/\b(trek|trekking|rafting|adventure|hiking)\b/i, 'adventure'],
  [/\b(yoga|spiritual|meditation|ashram)\b/i, 'spiritual'], [/\b(shopping|markets?|bazaars?)\b/i, 'shopping'], [/\b(photo|photography)\b/i, 'photo'],
  [/\b(quiet|offbeat|peaceful|relax(ing)?)\b/i, 'quiet'],
];

/** The best style whose estimate fits the budget: mid-range if even its top end fits, otherwise budget. */
export function levelFor(trip: Trip, find: (id: string) => Destination | undefined, budget: number, people: number): Level {
  return estimate(trip, find, { level: 'mid', travellers: people, budget }).status === 'fits' ? 'mid' : 'budget';
}

/**
 * Reads a request with simple rules, for when the AI planner can't be reached: the cities or states named, the length,
 * the budget, how many travel, the month and a few interests. Everything it assumes goes into the notes.
 */
export function parseRequest(text: string, dests: Destination[], today: string): PlanRequest | null {
  const t = ' ' + text.toLowerCase().replace(/\s+/g, ' ') + ' ';
  const notes: string[] = [];
  const has = (word: string) => new RegExp('\\b' + word.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b').test(t);
  let picked = dests.filter((d) => has(d.name) || (d.aka && has(d.aka)) || has(d.id));
  const state = !picked.length;
  if (state) picked = dests.filter((d) => has(d.state));
  if (!picked.length) return null;
  picked = picked.slice(0, 6);

  // length: "7 days", "10 nights", "a week", "two weeks"
  let nights: number | undefined;
  const m = /\b(\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen)\s*-?\s*(days?|nights?|weeks?|fortnight)\b/.exec(t);
  if (m) {
    const n = num(m[1]) || 1, unit = m[2];
    nights = unit.startsWith('night') ? n : unit.startsWith('week') ? n * 7 - 1 : unit === 'fortnight' ? 13 : Math.max(1, n - 1);
    if (unit.startsWith('day') || unit.startsWith('week')) notes.push(n + ' ' + unit + ' means ' + nights + (nights === 1 ? ' night' : ' nights') + ' in the plan.');
  } else {
    nights = Math.min(MAX_NIGHTS, (state ? Math.min(3, picked.length) : picked.length) * 3);
    notes.push('No length given, so the plan has ' + nights + ' nights: change it below.');
  }
  if (state) {
    // A state can have ten cities: the best-known first, about 3 nights each (as travel guides suggest), up to 6.
    picked = picked.slice(0, Math.max(1, Math.min(6, Math.round(nights / 3))));
    notes.unshift('You named a state, so the plan visits ' + picked.map((d) => d.name).join(', ') + ': change the cities if you like.');
  }
  nights = Math.min(nights, picked.length * MAX_NIGHTS);
  const each = Math.floor(nights / picked.length), extra = nights - each * picked.length;
  const stops = picked.map((d, i) => ({ dest: d.id, nights: each + (i < extra ? 1 : 0) }));

  const out: PlanRequest = { stops, interests: [], notes, unsupported: [], source: 'rules' };
  // budget: "30k", "₹30,000", "rs 30000", "1.5 lakh"; a number in dollars or euros is noted, not converted
  const b = /(?:₹|\brs\.?|\binr)\s*([\d,]+(?:\.\d+)?)\s*(k|thousand|lakh|lac|l)?\b|\b([\d,]+(?:\.\d+)?)\s*(k|thousand|lakh|lakhs|lac)\b|\bbudget\D{0,20}([\d,]{4,})\b/.exec(t);
  if (b) {
    const raw = Number((b[1] || b[3] || b[5]).replace(/,/g, '')), unit = b[2] || b[4] || '';
    const budget = Math.round(raw * (/^(k|thousand)$/.test(unit) ? 1000 : /^(lakh|lakhs|lac|l)$/.test(unit) ? 100000 : 1));
    if (budget >= 1000) out.budget = budget;
  } else if (/[$€£]\s*\d|\d\s*(usd|dollars?|eur|euros?|gbp|pounds?)\b/.test(t)) {
    notes.push('Ghumo India estimates costs in rupees: add your budget in ₹ below.');
  }
  // travellers
  const p = /\b(\d+|two|three|four|five|six|seven|eight|nine|ten)\s*(people|persons|travellers|travelers|adults|friends|of us)\b|\bfamily of (\d+|three|four|five|six)\b/.exec(t);
  if (p) out.travellers = num(p[1] || p[3]);
  else if (/\b(solo|alone|by myself|just me)\b/.test(t)) out.travellers = 1;
  else if (/\b(my|with)\s+(wife|husband|partner|girlfriend|boyfriend|fianc[eé]e?)\b|\bcouple\b|\bhoneymoon\b/.test(t)) out.travellers = 2;
  // month and start date: "in december", "from 12 march"
  const day = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/.exec(t);
  const mon = /\b(january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec)\b/.exec(t);
  if (day) {
    const mi = MONTHS.indexOf(day[2]);
    let y = Number(today.slice(0, 4));
    const iso = (yy: number) => yy + '-' + String(mi + 1).padStart(2, '0') + '-' + String(Number(day[1])).padStart(2, '0');
    if (iso(y) < today) y += 1;
    if (isIsoDate(iso(y))) { out.start = iso(y); out.month = mi + 1; }
  } else if (mon) {
    out.month = MONTHS.indexOf(mon[1].slice(0, 3)) + 1;
    notes.push('Pick a start date in ' + mon[1][0].toUpperCase() + mon[1].slice(1) + ' to see your dates and download the plan.');
  }
  // style and pace
  if (/\b(cheap|budget trip|backpack(ing|er)?|low cost)\b/.test(t)) out.level = 'budget';
  else if (/\b(luxury|luxurious|5[- ]star|five star|premium)\b/.test(t)) out.level = 'comfort';
  if (/\b(relax(ed|ing)?|slow|chill|easy)\b/.test(t)) out.pace = 'relaxed';
  else if (/\b(packed|see everything|as much as possible|fast)\b/.test(t)) out.pace = 'packed';
  out.interests = [...new Set(INTEREST_WORDS.filter(([re]) => re.test(t)).map(([, id]) => id))];
  return out;
}

/** The trip and travel style a request becomes. The day plan, stays and prices then follow from the trip page. */
export function tripFromRequest(req: PlanRequest, prefs: Prefs, find: (id: string) => Destination | undefined): { trip: Trip; prefs: Prefs; notes: string[] } {
  const names = req.stops.map((s) => find(s.dest)?.name || s.dest);
  const trip: Trip = {
    ...emptyTrip(),
    name: (names.length === 1 ? names[0] + ' trip' : names.slice(0, 3).join(', ') + (names.length > 3 ? ' and more' : '')).slice(0, 60),
    start: req.start || '',
    stops: req.stops.map((s) => ({ id: newId(), dest: s.dest, nights: s.nights })),
  };
  if (req.budget) trip.budget = req.budget;
  if (req.travellers) trip.travellers = req.travellers;
  // No style asked for: take the best one the budget covers, by the same estimate the trip page shows.
  const notes: string[] = [];
  const group: Prefs['group'] = req.travellers === 1 ? 'solo' : req.travellers === 2 && prefs.group === 'solo' ? 'couple' : prefs.group;
  const people = req.travellers || GROUP_SIZE[group];
  if (!req.travellers) notes.push('Planned for ' + people + (people === 1 ? ' traveller' : ' travellers') + ', from your travel style: change it below.');
  let level = req.level;
  if (!level && req.budget) {
    level = levelFor(trip, find, req.budget, people);
    notes.push('Your budget covers ' + LEVEL_LABEL[level].toLowerCase() + ' stays and food, so the plan uses them: change any city below.');
  }
  if (level) trip.stops = trip.stops.map((s) => ({ ...s, stay: { level } }));
  return {
    trip,
    prefs: { ...prefs, group, budget: level || prefs.budget, pace: req.pace || prefs.pace,
      interests: req.interests.length ? req.interests : prefs.interests, month: req.month ? String(req.month) : prefs.month },
    notes,
  };
}

/** The trip's last day, for checks: the start plus all its nights. */
export const endOf = (req: PlanRequest) => (req.start ? addDays(req.start, req.stops.reduce((n, s) => n + s.nights, 0)) : undefined);
