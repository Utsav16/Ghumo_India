import { describe, expect, it } from 'vitest';
import { buildChecklist, dueLabel, staysUrl, AIR_SUVIDHA_URL, EVISA_URL, EARRIVAL_URL } from '../../src/lib/checklist';
import { addStop, emptyTrip, setNights, setStart } from '../../src/lib/trip';
import type { Destination } from '../../src/data/types';

const D = (id: string, name: string, lat: number, lon: number): Destination => ({
  id, name, state: '', region: 'North', hub: name, lat, lon, radius_km: 10, blurb: '', services: 0, hasTips: false, months: [],
  counts: { nature: 0, heritage: 0, sight: 0, eat: 0, stay: 0 }, help: { medical: 0, police: 0 },
});
const PLACES: Record<string, Destination> = {
  delhi: D('delhi', 'Delhi', 28.6315, 77.2167), agra: D('agra', 'Agra', 27.1751, 78.0421), kochi: D('kochi', 'Kochi', 9.9658, 76.2421),
  varanasi: D('varanasi', 'Varanasi', 25.3176, 83.0062),
};
const find = (id: string) => PLACES[id];

function trip() {
  let t = emptyTrip();
  t = addStop(t, 'delhi', 3);
  t = addStop(t, 'agra', 1);
  t = addStop(t, 'kochi', 2);
  return setStart(t, '2027-03-12');
}

describe('buildChecklist', () => {
  const items = buildChecklist(trip(), find);
  const byId = (id: string) => items.find((i) => i.id === id)!;

  it('puts what to do before flying in the order it has to happen', () => {
    expect(items.filter((i) => i.group === 'before').map((i) => i.id)).toEqual(
      ['entry', 'passport', 'flight-in', 'flight-out', 'visa', 'insurance', 'health', 'money', 'phone', 'arrival-plan', 'arrival-card', 'air-suvidha']);
  });
  it('has the e-Visa with the official link and the right window', () => {
    const visa = byId('visa');
    expect(visa.links[0].url).toBe(EVISA_URL);
    expect(visa.due).toBe('2027-03-08'); // 4 days before arrival
    expect(visa.opens).toBe('2026-11-12'); // 120 days before
  });
  it('books flights in and out on the right days', () => {
    expect(byId('flight-in').title).toBe('Book your flight to Delhi');
    expect(byId('flight-in').due).toBe('2027-03-12');
    expect(byId('flight-out').title).toBe('Book your flight home from Kochi');
    expect(byId('flight-out').due).toBe('2027-03-18');
  });
  it('has the e-Arrival card for the 3 days before landing, and the health declaration for the last day', () => {
    expect(byId('arrival-card').links[0].url).toBe(EARRIVAL_URL);
    expect(byId('arrival-card').opens).toBe('2027-03-09');
    expect(byId('air-suvidha').links[0].url).toBe(AIR_SUVIDHA_URL);
    expect([byId('air-suvidha').opens, byId('air-suvidha').due]).toEqual(['2027-03-11', '2027-03-12']);
  });
  it('says when train bookings open, and how a foreign visitor books', () => {
    let t = addStop(addStop(emptyTrip(), 'delhi', 2), 'varanasi', 2);
    t = setStart(t, '2027-03-12');
    const leg = buildChecklist(t, find).find((i) => i.group === 'travel')!;
    expect(leg.title).toBe('Delhi → Varanasi on Sun 14 Mar');
    expect(leg.opens).toBe('2027-01-13'); // 60 days before the ride
    expect(leg.detail).toContain('Foreign Tourist quota');
    expect(leg.detail).toContain('Aadhaar');
  });
  it('warns when the only day in Agra is a Friday, when the Taj Mahal is closed', () => {
    const t = setStart(addStop(emptyTrip(), 'agra', 0), '2027-03-19');
    const plan = buildChecklist(t, find).find((i) => i.id.startsWith('plan-'))!;
    expect(plan.detail).toContain('only on a Friday');
  });
  it('has one stay per stop with check-in and check-out', () => {
    const stays = items.filter((i) => i.group === 'stays');
    expect(stays.map((i) => i.title)).toEqual(['Book 3 nights in Delhi', 'Book 1 night in Agra', 'Book 2 nights in Kochi']);
    expect(stays[0].links[0].url).toBe(staysUrl('Delhi', '2027-03-12', '2027-03-15'));
    expect(stays[0].links[0].url).toContain('checkin=2027-03-12&checkout=2027-03-15');
  });
  it('suggests how to travel each leg', () => {
    const legs = items.filter((i) => i.group === 'travel');
    expect(legs.map((i) => i.title)).toEqual(['Delhi → Agra on Mon 15 Mar', 'Agra → Kochi on Tue 16 Mar']);
    expect(legs[0].detail).toContain('car with driver');
    expect(legs[1].detail).toContain('a flight');
    expect(legs[1].links[0].label).toBe('Flights');
  });
  it('skips the stay for a day visit', () => {
    const t = trip();
    const dayTrip = setNights(t, t.stops[1].id, 0);
    expect(buildChecklist(dayTrip, find).filter((i) => i.group === 'stays').map((i) => i.title)).toEqual(['Book 3 nights in Delhi', 'Book 2 nights in Kochi']);
  });
  it('works without dates, without inventing them', () => {
    const t = { ...trip(), start: '' };
    const list = buildChecklist(t, find);
    expect(list.find((i) => i.id === 'visa')!.due).toBeUndefined();
    expect(list.find((i) => i.id === 'flight-out')).toBeUndefined();
  });
  it('has stable ids, so ticks survive edits', () => {
    expect(new Set(items.map((i) => i.id)).size).toBe(items.length);
    expect(buildChecklist(trip(), find).length).toBe(items.length);
  });
});

describe('dueLabel', () => {
  const item = { id: 'x', group: 'before' as const, title: '', detail: '', links: [], due: '2027-03-08', opens: '2026-11-12' };
  it('says when something opens, is due soon, later, or is overdue', () => {
    expect(dueLabel(item, '2026-11-01')).toEqual({ text: 'Opens Thu 12 Nov', tone: 'wait' });
    expect(dueLabel(item, '2027-02-01')).toEqual({ text: 'By Mon 8 Mar', tone: 'later' });
    expect(dueLabel(item, '2027-03-05')).toEqual({ text: 'Due in 3 days', tone: 'soon' });
    expect(dueLabel(item, '2027-03-08')).toEqual({ text: 'Due today', tone: 'soon' });
    expect(dueLabel(item, '2027-03-09')).toEqual({ text: 'Overdue', tone: 'late' });
    expect(dueLabel({ ...item, due: undefined, opens: undefined }, '2027-01-01')).toBeNull();
  });
});
