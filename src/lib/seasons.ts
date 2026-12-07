// India's travel seasons, and how good each month is at each destination (from 10 years of weather).
import type { Destination, MonthClimate } from '../data/types';
import type { RouteTemplate } from './trip';

export type SeasonId = 'winter' | 'summer' | 'monsoon' | 'autumn';

export const SEASONS: Record<SeasonId, { name: string; months: number[]; blurb: string }> = {
  winter: { name: 'Winter', months: [12, 1, 2], blurb: 'Cool, dry and sunny across most of India: the best time for the north, the deserts and the beaches.' },
  summer: { name: 'Summer', months: [3, 4, 5], blurb: 'Hot on the plains from April. The hills and the Himalayan foothills are the pleasant places to be.' },
  monsoon: { name: 'Monsoon', months: [6, 7, 8, 9], blurb: 'Rain almost everywhere, heaviest on the west coast and in Kerala. Green, quiet, with fewer visitors.' },
  autumn: { name: 'After the monsoon', months: [10, 11], blurb: 'Green after the rains and festival time (Dussehra, Diwali). Pleasant in most of the country.' },
};

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const MON = MONTHS.map((m) => m.slice(0, 3));

export function seasonOf(month: number): SeasonId {
  return (Object.keys(SEASONS) as SeasonId[]).find((s) => SEASONS[s].months.includes(month))!;
}

export type Rating = 'best' | 'good' | 'fair' | 'poor';

export function rating(score: number): Rating {
  return score >= 75 ? 'best' : score >= 50 ? 'good' : score >= 25 ? 'fair' : 'poor';
}

export const RATING_LABEL: Record<Rating, string> = { best: 'Great time', good: 'Good time', fair: 'Mixed weather', poor: 'Not ideal' };

export function monthOf(d: Destination, month: number): MonthClimate | undefined {
  return d.months ? d.months.find((m) => m.m === month) : undefined;
}

/** Plain-language reasons a month is hard going. */
export function concerns(m: MonthClimate): string[] {
  const out: string[] = [];
  if (m.hi >= 37) out.push('very hot (average high ' + Math.round(m.hi) + '°C)');
  else if (m.feels >= 38) out.push('hot and humid (feels like ' + Math.round(m.feels) + '°C)');
  if (m.rain >= 250) out.push('monsoon rain (' + m.rain + ' mm in the month)');
  else if (m.rain >= 120) out.push('frequent rain (' + m.rain + ' mm)');
  if (m.lo <= 8) out.push('cold nights (around ' + Math.round(m.lo) + '°C)');
  return out;
}

/** "Oct–Mar" or "Jan, Aug, Nov–Dec": the months that are a great time, with neighbouring months joined. */
export function bestMonths(months: MonthClimate[], min = 75): string {
  const good = new Set(months.filter((m) => m.score >= min).map((m) => m.m));
  if (!good.size) return '';
  if (good.size === 12) return 'all year';
  // Start the scan just after a month that is not good, so a run across December–January stays together.
  const start = [...Array(12).keys()].map((i) => i + 1).find((m) => !good.has(m))!;
  const runs: number[][] = [];
  for (let k = 1; k <= 12; k++) {
    const m = ((start - 1 + k) % 12) + 1;
    if (!good.has(m)) continue;
    const last = runs[runs.length - 1];
    if (last && last[last.length - 1] % 12 + 1 === m) last.push(m);
    else runs.push([m]);
  }
  return runs.map((r) => (r.length === 1 ? MON[r[0] - 1] : MON[r[0] - 1] + '–' + MON[r[r.length - 1] - 1])).join(', ');
}

/** Destinations from best to worst for a month. */
export function rankForMonth(dests: Destination[], month: number): Array<{ d: Destination; score: number }> {
  return dests
    .map((d) => ({ d, score: monthOf(d, month)?.score ?? -1 }))
    .filter((x) => x.score >= 0)
    .sort((a, b) => b.score - a.score);
}

/** How good a route is in a month: the nights-weighted pleasant-day share of its stops. */
export function routeScore(tpl: RouteTemplate, month: number, find: (id: string) => Destination | undefined): number {
  let sum = 0, weight = 0;
  for (const [id, nights] of tpl.stops) {
    const d = find(id);
    const m = d ? monthOf(d, month) : undefined;
    if (!m) continue;
    const w = Math.max(1, nights);
    sum += m.score * w;
    weight += w;
  }
  return weight ? Math.round(sum / weight) : 0;
}
