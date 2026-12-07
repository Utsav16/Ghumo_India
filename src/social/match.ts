// Finding the best travel companions: people in the same place at the same time, who travel the way you do,
// and who have shown they can be trusted. Every match explains itself.
import { addDays, fmtDay } from '../lib/dates';
import { AGE_RANGES, type Filters, type Match, type Overlap, type PlanStop, type Profile, type Traveller } from './types';

const DAY = 86400000;
const toMs = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** Days two stops share in the same destination, counted inclusively (arriving the day they leave still gives
 *  one day). When the real dates do not meet, flex widens the other traveller's window by that many days each
 *  side, since plans move; such an overlap is marked as not exact. */
export function overlapOf(mine: PlanStop, theirs: PlanStop, flex: number): Overlap | null {
  if (mine.dest !== theirs.dest) return null;
  const span = (pad: number) => {
    const from = Math.max(toMs(mine.from), toMs(theirs.from) - pad * DAY);
    const to = Math.min(toMs(mine.to), toMs(theirs.to) + pad * DAY);
    return to < from ? null : { dest: mine.dest, from: toIso(from), to: toIso(to), days: Math.round((to - from) / DAY) + 1 };
  };
  const exact = span(0);
  if (exact) return { ...exact, exact: true };
  const near = flex > 0 ? span(flex) : null;
  return near ? { ...near, exact: false } : null;
}

const jaccard = (a: string[], b: string[]) => {
  const A = new Set(a), B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  const union = new Set([...A, ...B]).size;
  return union ? inter / union : 0;
};
const stepScore = (a: number, b: number) => [1, 0.5, 0][Math.min(2, Math.abs(a - b))];
const BUDGETS = ['budget', 'mid', 'comfort'];
const PACES = ['relaxed', 'balanced', 'packed'];

export function trustScore(p: Profile): number {
  let t = (p.verified.id ? 0.5 : 0) + (p.verified.phone ? 0.25 : 0) + (p.verified.email ? 0.1 : 0);
  if (p.rating && p.rating.count > 0) t += 0.15 * (p.rating.avg / 5) * Math.min(1, p.rating.count / 10);
  return Math.min(1, t);
}

/** May these two travellers see and message each other, given the filters? */
export function allowed(me: Profile, other: Profile, f: Filters, blocked: Set<string>): boolean {
  if (other.id === me.id || blocked.has(other.id) || !other.visible) return false;
  if (other.womenOnly && me.gender !== 'woman') return false; // they only accept women
  if (f.womenOnly && other.gender !== 'woman') return false;
  if (f.verifiedOnly && !other.verified.id) return false;
  if (f.sharedLanguage && !other.languages.some((l) => me.languages.includes(l))) return false;
  return true;
}

const INTEREST_LABEL: Record<string, string> = {
  heritage: 'history & temples', nature: 'nature & views', food: 'food', adventure: 'treks & adventure',
  spiritual: 'yoga & spiritual', shopping: 'markets & shopping', photo: 'photography', quiet: 'quiet places',
};

function range(o: Overlap): string {
  return o.from === o.to ? fmtDay(o.from) : fmtDay(o.from) + ' – ' + fmtDay(o.to);
}

export function findMatches(me: Traveller, others: Traveller[], f: Filters, names: (dest: string) => string,
  blocked: Set<string> = new Set()): Match[] {
  const out: Match[] = [];
  const myStops = f.dest === 'all' ? me.plan : me.plan.filter((s) => s.dest === f.dest);
  for (const t of others) {
    if (!allowed(me.profile, t.profile, f, blocked)) continue;
    const overlaps: Overlap[] = [];
    for (const a of myStops) for (const b of t.plan) {
      const o = overlapOf(a, b, f.flexDays);
      if (o) overlaps.push(o);
    }
    if (!overlaps.length) continue;
    overlaps.sort((x, y) => y.days - x.days || (y.exact ? 1 : 0) - (x.exact ? 1 : 0));
    const exactDays = overlaps.reduce((n, o) => n + (o.exact ? o.days : 0), 0);
    const flexDays = overlaps.reduce((n, o) => n + (o.exact ? 0 : o.days), 0);
    const sharedDays = exactDays + flexDays;
    const time = Math.min(1, (exactDays + 0.5 * flexDays) / 3);
    const p = me.profile, q = t.profile;
    const interests = jaccard(p.interests, q.interests);
    const langs = q.languages.filter((l) => p.languages.includes(l));
    const ageGap = Math.abs(AGE_RANGES.indexOf(p.ageRange) - AGE_RANGES.indexOf(q.ageRange));
    const compat = 0.4 * interests + 0.2 * stepScore(BUDGETS.indexOf(p.budget), BUDGETS.indexOf(q.budget))
      + 0.15 * stepScore(PACES.indexOf(p.pace), PACES.indexOf(q.pace)) + 0.15 * (langs.length ? 1 : 0) + 0.1 * [1, 0.6, 0.2][Math.min(2, ageGap)];
    const trust = trustScore(q);
    const route = jaccard(me.plan.map((s) => s.dest), t.plan.map((s) => s.dest));
    const score = Math.round(100 * (0.4 * time + 0.3 * compat + 0.2 * trust + 0.1 * route));

    const top = overlaps[0];
    const reasons = ['In ' + names(top.dest) + ' with you ' + range(top) + ' (' + top.days + (top.days === 1 ? ' day' : ' days') + ')'];
    if (overlaps.length > 1) reasons.push('Also together in ' + [...new Set(overlaps.slice(1).map((o) => names(o.dest)))].join(', '));
    const shared = q.interests.filter((i) => p.interests.includes(i)).map((i) => INTEREST_LABEL[i] || i);
    if (shared.length) reasons.push('Both into ' + shared.slice(0, 2).join(' and '));
    if (p.budget === q.budget) reasons.push('Same budget');
    if (p.pace === q.pace) reasons.push('Same pace');
    if (langs.length) reasons.push('Speaks ' + langs.slice(0, 2).join(', '));
    if (q.verified.id) reasons.push('ID verified');
    out.push({ traveller: t, overlaps, sharedDays, score, reasons });
  }
  return out.sort((a, b) => b.score - a.score || b.sharedDays - a.sharedDays);
}

/** My trip as plan stops (needs a start date). Day visits count as that one day. */
export function planFromSchedule(stops: Array<{ dest: string; arrive?: string; depart?: string }>): PlanStop[] {
  return stops.filter((s) => s.arrive && s.depart).map((s) => ({ dest: s.dest, from: s.arrive!, to: s.depart! }));
}

/** The calendar months a plan touches, e.g. ["2027-03"], for group chats per destination and month. */
export function monthsOf(stop: PlanStop): string[] {
  const out: string[] = [];
  for (let d = stop.from; d <= stop.to; d = addDays(d, 1)) {
    const m = d.slice(0, 7);
    if (!out.includes(m)) out.push(m);
  }
  return out;
}
