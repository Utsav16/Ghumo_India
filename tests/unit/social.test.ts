import { describe, expect, it } from 'vitest';
import { allowed, findMatches, monthsOf, overlapOf, planFromSchedule, trustScore } from '../../src/social/match';
import { demoReply, demoTravellers } from '../../src/social/demo';
import { DEFAULT_FILTERS, type Filters, type PlanStop, type Profile, type Traveller } from '../../src/social/types';

const base: Profile = {
  id: 'me', name: 'Asha', country: 'Canada', languages: ['English', 'French'], ageRange: '25-34', gender: 'woman', bio: '',
  budget: 'mid', pace: 'balanced', interests: ['heritage', 'food'], verified: { email: true, phone: false, id: false }, womenOnly: false, visible: true,
};
const person = (id: string, over: Partial<Profile> = {}): Profile => ({ ...base, id, name: id, ...over });
const stop = (dest: string, from: string, to: string): PlanStop => ({ dest, from, to });
const names = (d: string) => d[0].toUpperCase() + d.slice(1);
const f = (over: Partial<Filters> = {}): Filters => ({ ...DEFAULT_FILTERS, sharedLanguage: false, ...over });

describe('overlapOf', () => {
  it('counts shared days inclusively', () => {
    expect(overlapOf(stop('jaipur', '2027-03-12', '2027-03-15'), stop('jaipur', '2027-03-14', '2027-03-20'), 0))
      .toEqual({ dest: 'jaipur', from: '2027-03-14', to: '2027-03-15', days: 2, exact: true });
  });
  it('arriving the day the other leaves still overlaps one day', () => {
    expect(overlapOf(stop('agra', '2027-03-15', '2027-03-16'), stop('agra', '2027-03-12', '2027-03-15'), 0)?.days).toBe(1);
  });
  it('different places never overlap', () => {
    expect(overlapOf(stop('agra', '2027-03-12', '2027-03-15'), stop('jaipur', '2027-03-12', '2027-03-15'), 7)).toBeNull();
  });
  it('flexibility widens the other window and is marked as not exact', () => {
    const mine = stop('goa', '2027-01-10', '2027-01-12');
    const theirs = stop('goa', '2027-01-14', '2027-01-16');
    expect(overlapOf(mine, theirs, 1)).toBeNull();
    expect(overlapOf(mine, theirs, 3)).toEqual({ dest: 'goa', from: '2027-01-11', to: '2027-01-12', days: 2, exact: false });
  });
  it('works across a month and year boundary', () => {
    expect(overlapOf(stop('kochi', '2026-12-30', '2027-01-02'), stop('kochi', '2027-01-01', '2027-01-05'), 0)?.days).toBe(2);
  });
});

describe('allowed', () => {
  const none = new Set<string>();
  it('respects women-only travellers and filters', () => {
    const me = person('me', { gender: 'man' });
    expect(allowed(me, person('w', { womenOnly: true }), f(), none)).toBe(false);
    expect(allowed(person('me'), person('w', { womenOnly: true }), f(), none)).toBe(true);
    expect(allowed(person('me'), person('m', { gender: 'man' }), f({ womenOnly: true }), none)).toBe(false);
  });
  it('drops hidden, blocked, unverified (when asked) and language-less travellers', () => {
    const me = person('me');
    expect(allowed(me, person('h', { visible: false }), f(), none)).toBe(false);
    expect(allowed(me, person('b'), f(), new Set(['b']))).toBe(false);
    expect(allowed(me, person('u'), f({ verifiedOnly: true }), none)).toBe(false);
    expect(allowed(me, person('v', { verified: { email: true, phone: true, id: true } }), f({ verifiedOnly: true }), none)).toBe(true);
    expect(allowed(me, person('j', { languages: ['Japanese'] }), f({ sharedLanguage: true }), none)).toBe(false);
    expect(allowed(me, me, f(), none)).toBe(false);
  });
});

describe('findMatches', () => {
  const me: Traveller = { profile: person('me'), plan: [stop('jaipur', '2027-03-12', '2027-03-15'), stop('udaipur', '2027-03-15', '2027-03-18')] };
  const close: Traveller = { profile: person('close', { verified: { email: true, phone: true, id: true }, rating: { avg: 4.9, count: 12 } }),
    plan: [stop('jaipur', '2027-03-12', '2027-03-15'), stop('udaipur', '2027-03-15', '2027-03-17')] };
  const brief: Traveller = { profile: person('brief', { interests: ['adventure'], budget: 'comfort', pace: 'packed' }), plan: [stop('jaipur', '2027-03-15', '2027-03-16')] };
  const later: Traveller = { profile: person('later'), plan: [stop('jaipur', '2027-04-20', '2027-04-25')] };

  it('finds only people with overlapping dates, best first', () => {
    const r = findMatches(me, [brief, later, close], f(), names);
    expect(r.map((m) => m.traveller.profile.id)).toEqual(['close', 'brief']);
    expect(r[0].score).toBeGreaterThan(r[1].score);
    expect(r[0].score).toBeLessThanOrEqual(100);
  });
  it('explains why', () => {
    const [m] = findMatches(me, [close], f(), names);
    expect(m.reasons[0]).toBe('In Jaipur with you Fri 12 Mar – Mon 15 Mar (4 days)');
    expect(m.reasons).toContain('Also together in Udaipur');
    expect(m.reasons).toContain('Both into history & temples and food');
    expect(m.reasons).toContain('ID verified');
    expect(m.sharedDays).toBe(4 + 3); // real overlaps are not stretched by the flexibility
  });
  it('a real overlap reports the real dates, even with flexible dates on', () => {
    expect(overlapOf(stop('udaipur', '2027-03-15', '2027-03-18'), stop('udaipur', '2027-03-15', '2027-03-17'), 3))
      .toEqual({ dest: 'udaipur', from: '2027-03-15', to: '2027-03-17', days: 3, exact: true });
  });
  it('can look at one destination only', () => {
    expect(findMatches(me, [close], f({ dest: 'udaipur' }), names)[0].overlaps.map((o) => o.dest)).toEqual(['udaipur']);
  });
  it('wider date flexibility finds more people', () => {
    const near: Traveller = { profile: person('near'), plan: [stop('udaipur', '2027-03-20', '2027-03-22')] };
    expect(findMatches(me, [near], f({ flexDays: 1 }), names)).toHaveLength(0);
    expect(findMatches(me, [near], f({ flexDays: 3 }), names)).toHaveLength(1);
  });
});

describe('helpers', () => {
  it('scores trust from verification and reviews', () => {
    expect(trustScore(person('x'))).toBeCloseTo(0.1);
    expect(trustScore(person('y', { verified: { email: true, phone: true, id: true }, rating: { avg: 5, count: 20 } }))).toBeCloseTo(1);
  });
  it('turns a trip schedule into a plan, skipping stops without dates', () => {
    expect(planFromSchedule([{ dest: 'a', arrive: '2027-01-01', depart: '2027-01-03' }, { dest: 'b' }])).toEqual([stop('a', '2027-01-01', '2027-01-03')]);
  });
  it('lists the months a stop touches', () => {
    expect(monthsOf(stop('goa', '2027-01-30', '2027-02-02'))).toEqual(['2027-01', '2027-02']);
  });
});

describe('demo travellers', () => {
  const plan = [stop('jaipur', '2027-03-12', '2027-03-15'), stop('udaipur', '2027-03-15', '2027-03-18')];
  const dests = ['jaipur', 'udaipur', 'jodhpur', 'delhi'];
  it('are the same for the same trip, and all marked demo', () => {
    const a = demoTravellers(plan, dests), b = demoTravellers(plan, dests);
    expect(a.map((t) => t.profile.id)).toEqual(b.map((t) => t.profile.id));
    expect(a.length).toBeGreaterThanOrEqual(4);
    expect(a.every((t) => t.profile.demo && t.profile.visible)).toBe(true);
    expect(new Set(a.map((t) => t.profile.name)).size).toBe(a.length);
  });
  it('mostly overlap with the trip, so matching can be tried', () => {
    const r = findMatches({ profile: person('me'), plan }, demoTravellers(plan, dests), f(), names);
    expect(r.length).toBeGreaterThanOrEqual(3);
  });
  it('are empty without dates', () => {
    expect(demoTravellers([], dests)).toEqual([]);
  });
  it('reply in a stable, friendly way', () => {
    const t = demoReply('hello', { me: 'Asha', dest: 'Jaipur', days: '12–15 Mar' }, 'seed');
    expect(t).toBe(demoReply('hello', { me: 'Asha', dest: 'Jaipur', days: '12–15 Mar' }, 'seed'));
    expect(t).toMatch(/Jaipur|Asha/);
  });
});
