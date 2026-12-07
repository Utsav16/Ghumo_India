import { describe, expect, it } from 'vitest';
import {
  addStop, applyTemplate, cleanTrip, emptyTrip, fmtHours, legBetween, MAX_NIGHTS, MAX_STOPS, moveStop, removeStop, ROUTE_TEMPLATES,
  schedule, setNights, setStart, type Trip,
} from '../../src/lib/trip';

const known = (id: string) => ['delhi', 'agra', 'jaipur', 'udaipur', 'goa', 'kochi'].includes(id);
const DELHI = { lat: 28.6315, lon: 77.2167 };
const AGRA = { lat: 27.1751, lon: 78.0421 };
const JAIPUR = { lat: 26.9239, lon: 75.8267 };
const KOCHI = { lat: 9.9658, lon: 76.2421 };

function triangle(): Trip {
  let t = emptyTrip();
  t = addStop(t, 'delhi', 3);
  t = addStop(t, 'agra', 1);
  t = addStop(t, 'jaipur', 2);
  return t;
}

describe('schedule', () => {
  it('numbers days without a start date', () => {
    const s = schedule(triangle());
    expect(s.nights).toBe(6);
    expect(s.days).toBe(7);
    expect(s.end).toBeUndefined();
    expect(s.stops.map((x) => [x.dayStart, x.dayEnd])).toEqual([[1, 4], [4, 5], [5, 7]]);
    expect(s.stops[0].arrive).toBeUndefined();
  });

  it('works out dates from the start date, travelling on the morning you leave', () => {
    const s = schedule(setStart(triangle(), '2027-03-12'));
    expect(s.stops.map((x) => [x.arrive, x.depart])).toEqual([
      ['2027-03-12', '2027-03-15'],
      ['2027-03-15', '2027-03-16'],
      ['2027-03-16', '2027-03-18'],
    ]);
    expect(s.end).toBe('2027-03-18');
  });

  it('crosses month and leap-day boundaries', () => {
    const t = setStart(addStop(emptyTrip(), 'goa', 3), '2028-02-27');
    expect(schedule(t).end).toBe('2028-03-01');
  });

  it('handles day visits (0 nights)', () => {
    const base = triangle();
    const t = setStart(setNights(base, base.stops[1].id, 0), '2027-03-12');
    const agra = schedule(t).stops[1];
    expect(agra.nights).toBe(0);
    expect(agra.arrive).toBe(agra.depart);
  });

  it('is empty for an empty trip', () => {
    expect(schedule(emptyTrip())).toEqual({ stops: [], nights: 0, days: 0, end: undefined });
  });
});

describe('editing', () => {
  it('moves, removes and clamps nights', () => {
    const t = triangle();
    const [d, a, j] = t.stops;
    expect(moveStop(t, a.id, -1).stops.map((s) => s.dest)).toEqual(['agra', 'delhi', 'jaipur']);
    expect(moveStop(t, d.id, -1)).toBe(t); // already first
    expect(moveStop(t, j.id, 1)).toBe(t); // already last
    expect(removeStop(t, a.id).stops.map((s) => s.dest)).toEqual(['delhi', 'jaipur']);
    expect(setNights(t, d.id, 99).stops[0].nights).toBe(MAX_NIGHTS);
    expect(setNights(t, d.id, -3).stops[0].nights).toBe(0);
  });

  it('never goes past the stop limit', () => {
    let t = emptyTrip();
    for (let i = 0; i < MAX_STOPS + 5; i++) t = addStop(t, 'delhi');
    expect(t.stops.length).toBe(MAX_STOPS);
  });

  it('gives every stop its own id', () => {
    const ids = triangle().stops.map((s) => s.id);
    expect(new Set(ids).size).toBe(3);
  });

  it('rejects impossible start dates', () => {
    expect(setStart(emptyTrip(), '2027-02-30').start).toBe('');
    expect(setStart(emptyTrip(), 'tomorrow').start).toBe('');
  });
});

describe('cleanTrip', () => {
  it('keeps a good trip', () => {
    const t = setStart(triangle(), '2027-03-12');
    expect(cleanTrip(JSON.parse(JSON.stringify(t)), known)).toEqual(t);
  });

  it('survives junk from storage', () => {
    expect(cleanTrip(null, known)).toEqual(emptyTrip());
    expect(cleanTrip('nope', known)).toEqual(emptyTrip());
    const t = cleanTrip({ name: '  ', start: '12/03/2027', stops: [{ dest: 'mars', nights: 2 }, { dest: 'agra', nights: 'x' }, 5, null, { dest: 'goa', nights: 400 }] }, known);
    expect(t.name).toBe('My India trip');
    expect(t.start).toBe('');
    expect(t.stops.map((s) => [s.dest, s.nights])).toEqual([['agra', 2], ['goa', MAX_NIGHTS]]);
  });
});

describe('legs', () => {
  it('suggests road for short hops, train for medium, flights for long', () => {
    expect(legBetween(DELHI, AGRA).mode).toBe('road');
    expect(legBetween(AGRA, JAIPUR).mode).toBe('road');
    expect(legBetween(DELHI, { lat: 24.5764, lon: 73.6835 }).mode).toBe('train'); // Delhi → Udaipur
    expect(legBetween(DELHI, KOCHI).mode).toBe('flight');
  });

  it('gives sensible distances and times', () => {
    const leg = legBetween(DELHI, AGRA);
    expect(leg.km).toBeGreaterThan(170);
    expect(leg.km).toBeLessThan(200);
    expect(leg.roadKm).toBeGreaterThan(leg.km);
    expect(leg.hours.road).toBeGreaterThanOrEqual(4);
    expect(leg.hours.road).toBeLessThanOrEqual(5.5);
    const far = legBetween(DELHI, KOCHI);
    expect(far.hours.flight).toBeGreaterThan(3);
    expect(far.hours.flight).toBeLessThan(4.5);
  });

  it('formats hours', () => {
    expect(fmtHours(0.5)).toBe('under an hour');
    expect(fmtHours(4)).toBe('4 h');
    expect(fmtHours(4.5)).toBe('4.5 h');
  });
});

describe('route templates', () => {
  it('only uses known destinations when applied', () => {
    const tpl = { id: 'x', name: 'X', blurb: '', stops: [['delhi', 2], ['atlantis', 3], ['goa', 4]] as Array<[string, number]> };
    expect(applyTemplate(emptyTrip(), tpl, known).stops.map((s) => [s.dest, s.nights])).toEqual([['delhi', 2], ['goa', 4]]);
  });

  it('keeps the trip name and start date', () => {
    const t = setStart({ ...emptyTrip(), name: 'Honeymoon' }, '2027-11-01');
    const next = applyTemplate(t, ROUTE_TEMPLATES[0], known);
    expect(next.name).toBe('Honeymoon');
    expect(next.start).toBe('2027-11-01');
    expect(next.stops.map((s) => s.dest)).toEqual(['delhi', 'agra', 'jaipur']);
  });

  it('has unique ids and nights within limits', () => {
    expect(new Set(ROUTE_TEMPLATES.map((r) => r.id)).size).toBe(ROUTE_TEMPLATES.length);
    for (const r of ROUTE_TEMPLATES) for (const [, n] of r.stops) expect(n).toBeGreaterThanOrEqual(0);
  });
});
