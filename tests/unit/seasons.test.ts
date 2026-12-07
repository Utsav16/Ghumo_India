import { describe, expect, it } from 'vitest';
import { bestMonths, concerns, rankForMonth, rating, routeScore, seasonOf } from '../../src/lib/seasons';
import type { Destination, MonthClimate } from '../../src/data/types';

const month = (m: number, score: number, over: Partial<MonthClimate> = {}): MonthClimate =>
  ({ m, hi: 28, lo: 15, feels: 29, rain: 10, wet: 1, score, interest: 1, ...over });
const year = (scores: number[]) => scores.map((s, i) => month(i + 1, s));
const dest = (id: string, scores: number[]): Destination => ({
  id, name: id, state: '', region: 'North', hub: id, lat: 0, lon: 0, radius_km: 10, blurb: '', services: 0, hasTips: false,
  counts: { nature: 0, heritage: 0, sight: 0, eat: 0, stay: 0 }, help: { medical: 0, police: 0 }, months: year(scores),
});

describe('seasons', () => {
  it('names India’s seasons', () => {
    expect([12, 1, 2].map(seasonOf)).toEqual(['winter', 'winter', 'winter']);
    expect(seasonOf(4)).toBe('summer');
    expect(seasonOf(7)).toBe('monsoon');
    expect(seasonOf(10)).toBe('autumn');
  });
  it('rates a month by its pleasant days', () => {
    expect([90, 75, 74, 50, 49, 25, 24, 0].map(rating)).toEqual(['best', 'best', 'good', 'good', 'fair', 'fair', 'poor', 'poor']);
  });
  it('joins best months into ranges, including over the new year', () => {
    // Jaipur-like: great Oct–Mar except January.
    expect(bestMonths(year([67, 98, 90, 21, 4, 3, 11, 42, 46, 81, 99, 84]))).toBe('Feb–Mar, Oct–Dec');
    expect(bestMonths(year([90, 92, 80, 10, 5, 5, 5, 5, 5, 20, 76, 88]))).toBe('Nov–Mar');
    expect(bestMonths(year([10, 10, 10, 10, 10, 10, 10, 80, 10, 10, 10, 10]))).toBe('Aug');
    expect(bestMonths(year(Array(12).fill(10)))).toBe('');
    expect(bestMonths(year(Array(12).fill(90)))).toBe('all year');
  });
  it('explains hard months', () => {
    expect(concerns(month(5, 2, { hi: 40.2 }))).toEqual(['very hot (average high 40°C)']);
    expect(concerns(month(7, 5, { rain: 600 }))).toEqual(['monsoon rain (600 mm in the month)']);
    expect(concerns(month(1, 60, { lo: 6.4 }))).toEqual(['cold nights (around 6°C)']);
    expect(concerns(month(4, 30, { feels: 39 }))).toEqual(['hot and humid (feels like 39°C)']);
  });
  it('ranks destinations and routes for a month', () => {
    const goa = dest('goa', [97, 92, 67, 32, 32, 9, 7, 25, 43, 48, 62, 90]);
    const jaipur = dest('jaipur', [67, 98, 79, 21, 4, 3, 11, 42, 46, 81, 99, 84]);
    expect(rankForMonth([jaipur, goa], 1).map((x) => x.d.id)).toEqual(['goa', 'jaipur']);
    expect(rankForMonth([jaipur, goa], 11).map((x) => x.d.id)).toEqual(['jaipur', 'goa']);
    const find = (id: string) => ({ goa, jaipur } as Record<string, Destination>)[id];
    expect(routeScore({ id: 'r', name: 'r', blurb: '', stops: [['jaipur', 3], ['goa', 1]] }, 1, find)).toBe(Math.round((67 * 3 + 97) / 4));
  });
});
