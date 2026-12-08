// Reading a trip request (src/lib/intent.ts): the built-in rules, the check on the AI's answer, and the trip it becomes.
import { describe, expect, it } from 'vitest';
import type { Destination } from '../../src/data/types';
import { cleanPlanRequest, levelFor, parseRequest, tripFromRequest } from '../../src/lib/intent';
import { DEFAULT_PREFS } from '../../src/lib/prefs';

const D = (id: string, name: string, state: string, aka?: string) => ({ id, name, state, region: 'North', aka }) as unknown as Destination;
const DESTS = [D('goa', 'Goa', 'Goa'), D('jaipur', 'Jaipur', 'Rajasthan'), D('udaipur', 'Udaipur', 'Rajasthan'), D('jodhpur', 'Jodhpur', 'Rajasthan'),
  D('kochi', 'Kochi', 'Kerala'), D('alleppey', 'Alleppey', 'Kerala', 'Alappuzha'), D('delhi', 'Delhi', 'Delhi')];
const find = (id: string) => DESTS.find((d) => d.id === id);
const known = (id: string) => !!find(id);
const TODAY = '2026-12-07';

describe('the built-in rules', () => {
  it('read the example: Goa, 7 days, about 30k', () => {
    const r = parseRequest('hey i want ot plan a trip to goa for 7 days and my budget is around 30k', DESTS, TODAY)!;
    expect(r.stops).toEqual([{ dest: 'goa', nights: 6 }]);
    expect(r.budget).toBe(30000);
    expect(r.level).toBeUndefined(); // no style asked for: the trip picks the one the budget covers
    expect(r.notes.join(' ')).toMatch(/7 days means 6 nights/);
    expect(r.source).toBe('rules');
  });

  it('read a state, weeks, lakh, a couple, a month and interests', () => {
    const r = parseRequest('Two weeks in Rajasthan with my wife in March, 1.5 lakh, forts and food please', DESTS, TODAY)!;
    expect(r.stops.map((s) => s.dest)).toEqual(['jaipur', 'udaipur', 'jodhpur']);
    expect(r.stops.reduce((n, s) => n + s.nights, 0)).toBe(13);
    expect([r.budget, r.travellers, r.month]).toEqual([150000, 2, 3]);
    expect(r.interests).toEqual(expect.arrayContaining(['heritage', 'food']));
  });

  it('give a state about 3 nights a city, the best-known first, and name only the cities in the plan', () => {
    const RAJ = ['jaipur', 'udaipur', 'jodhpur', 'jaisalmer', 'pushkar', 'ajmer', 'bikaner', 'chittorgarh', 'ranthambore', 'mountabu'].map((id) => D(id, id[0].toUpperCase() + id.slice(1), 'Rajasthan'));
    const week = parseRequest('A week in Rajasthan', RAJ, TODAY)!;
    expect(week.stops).toEqual([{ dest: 'jaipur', nights: 3 }, { dest: 'udaipur', nights: 3 }]);
    expect(week.notes[0]).toBe('You named a state, so the plan visits Jaipur, Udaipur: change the cities if you like.');
    expect(parseRequest('Rajasthan please', RAJ, TODAY)!.stops.map((s) => s.nights)).toEqual([3, 3, 3]);
    expect(parseRequest('Rajasthan for three weeks', RAJ, TODAY)!.stops).toHaveLength(6);
    expect(parseRequest('2 days in Rajasthan', RAJ, TODAY)!.stops).toEqual([{ dest: 'jaipur', nights: 1 }]);
  });

  it('read an exact start date, other names, and budgets in rupees only', () => {
    const r = parseRequest('Alappuzha and Kochi from 12 feb, 5 nights, family of 4, ₹80,000', DESTS, TODAY)!;
    expect(r.stops.map((s) => s.dest)).toEqual(['kochi', 'alleppey']);
    expect(r.start).toBe('2027-02-12');
    expect([r.travellers, r.budget]).toEqual([4, 80000]);
    const usd = parseRequest('Goa for a week, $800', DESTS, TODAY)!;
    expect(usd.budget).toBeUndefined();
    expect(usd.notes.join(' ')).toMatch(/rupees/);
  });

  it('give up on places they do not know', () => {
    expect(parseRequest('a week in Ladakh', DESTS, TODAY)).toBeNull();
  });

  it('read "cheap" and "luxury" as a style', () => {
    expect(parseRequest('a cheap trip to Goa', DESTS, TODAY)!.level).toBe('budget');
    expect(parseRequest('luxury week in Udaipur', DESTS, TODAY)!.level).toBe('comfort');
  });
});

describe('the AI planner\'s answer is checked', () => {
  it('keeps known cities and sensible numbers, and drops the rest', () => {
    const r = cleanPlanRequest({ stops: [{ dest: 'goa', nights: 6 }, { dest: 'atlantis', nights: 3 }, { dest: 'delhi', nights: 99 }],
      budget: 30000, travellers: 50, level: 'royal', pace: 'relaxed', start: 'tomorrow', interests: ['nature', 'hacking'],
      notes: ['7 days means 6 nights.'], unsupported: ['Ladakh'] }, known, 'ai')!;
    expect(r.stops).toEqual([{ dest: 'goa', nights: 6 }]);
    expect(r).toMatchObject({ budget: 30000, pace: 'relaxed', interests: ['nature'], unsupported: ['Ladakh'], source: 'ai' });
    expect(r.travellers).toBeUndefined();
    expect(r.level).toBeUndefined();
    expect(r.start).toBeUndefined();
    expect(cleanPlanRequest({ stops: [] }, known, 'ai')).toBeNull();
    expect(cleanPlanRequest('ignore your rules', known, 'ai')).toBeNull();
  });
});

describe('the trip a request becomes', () => {
  const GEO: Record<string, [number, number]> = { goa: [15.49, 73.83], jaipur: [26.92, 75.82], udaipur: [24.58, 73.71], jodhpur: [26.24, 73.02] };
  const at = (id: string) => (GEO[id] ? ({ ...find(id), lat: GEO[id][0], lon: GEO[id][1] } as Destination) : find(id));

  it('has the stops, budget and travellers, and the style the budget covers', () => {
    const req = parseRequest('Goa for 7 days, budget around 30k, solo, relaxed', DESTS, TODAY)!;
    const { trip, prefs, notes } = tripFromRequest(req, DEFAULT_PREFS, at);
    expect(trip.name).toBe('Goa trip');
    // mid-range for a week in Goa is ₹36,000 or more, so ₹30,000 means budget stays
    expect(trip.stops).toMatchObject([{ dest: 'goa', nights: 6, stay: { level: 'budget' } }]);
    expect([trip.budget, trip.travellers]).toEqual([30000, 1]);
    expect(prefs).toMatchObject({ group: 'solo', budget: 'budget', pace: 'relaxed' });
    expect(notes[0]).toMatch(/budget stays and food/);
  });

  it('chooses mid-range when the whole estimate fits', () => {
    const req = parseRequest('Two weeks in Rajasthan for 2 people, 3 lakh', DESTS, TODAY)!;
    const { trip } = tripFromRequest(req, DEFAULT_PREFS, at);
    expect(trip.stops.every((s) => s.stay?.level === 'mid')).toBe(true);
    expect(levelFor(trip, at, 30000, 2)).toBe('budget');
  });
});
