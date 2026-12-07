// Cleaning what the app keeps for you (saved places, travel style, checklist ticks), whether it comes from this
// browser's storage or from your account online: anything malformed or unknown is dropped.
import type { CatId } from '../data/types';
import { PASSPORTS, type PassportKind } from './advice';

export interface SavedPlace {
  id: string;
  dest: string;
  name: string;
  cat: CatId;
  sub: string;
  lat: number;
  lon: number;
  km: number;
}

export interface Prefs {
  month: string;
  budget: 'budget' | 'mid' | 'comfort';
  group: 'solo' | 'couple' | 'friends' | 'family';
  pace: 'relaxed' | 'balanced' | 'packed';
  interests: string[];
  passport: PassportKind; // which entry rules apply (Get ready)
}

export const DEFAULT_PREFS: Prefs = { month: '', budget: 'mid', group: 'friends', pace: 'balanced', interests: ['heritage', 'food'], passport: '' };
export const MAX_SAVED = 500;

const CAT_IDS = new Set<CatId>(['nature', 'heritage', 'sight', 'eat', 'stay']);

export function cleanSaved(raw: unknown, known: (dest: string) => boolean): SavedPlace[] {
  if (!Array.isArray(raw)) return [];
  const out: SavedPlace[] = [];
  const seen = new Set<string>();
  for (const x of raw) {
    if (!x || typeof x !== 'object') continue;
    const s = x as Record<string, unknown>;
    if (typeof s.id !== 'string' || !/^[nwr]\d+$/.test(s.id) || seen.has(s.id)) continue;
    if (typeof s.dest !== 'string' || !known(s.dest) || typeof s.name !== 'string' || !CAT_IDS.has(s.cat as CatId)) continue;
    if (typeof s.lat !== 'number' || typeof s.lon !== 'number') continue;
    seen.add(s.id);
    out.push({ id: s.id, dest: s.dest, name: s.name.slice(0, 120), cat: s.cat as CatId, sub: typeof s.sub === 'string' ? s.sub.slice(0, 80) : '',
      lat: s.lat, lon: s.lon, km: typeof s.km === 'number' ? s.km : 0 });
  }
  return out.slice(0, MAX_SAVED);
}

function pick<T extends string>(v: unknown, options: readonly T[], fallback: T): T {
  return options.includes(v as T) ? (v as T) : fallback;
}

export function cleanPrefs(raw: unknown): Prefs {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return {
    month: typeof r.month === 'string' && /^(|[1-9]|1[0-2])$/.test(r.month) ? r.month : '',
    budget: pick(r.budget, ['budget', 'mid', 'comfort'] as const, DEFAULT_PREFS.budget),
    group: pick(r.group, ['solo', 'couple', 'friends', 'family'] as const, DEFAULT_PREFS.group),
    pace: pick(r.pace, ['relaxed', 'balanced', 'packed'] as const, DEFAULT_PREFS.pace),
    interests: Array.isArray(r.interests) ? r.interests.filter((x): x is string => typeof x === 'string').slice(0, 12) : DEFAULT_PREFS.interests,
    passport: pick(r.passport, PASSPORTS.map(([k]) => k), ''),
  };
}

/** Booking-checklist ticks: item id to true; anything else is dropped. */
export function cleanChecks(raw: unknown): Record<string, boolean> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  return Object.fromEntries(Object.entries(raw as Record<string, unknown>).filter(([k, v]) => v === true && k.length < 80)) as Record<string, boolean>;
}
