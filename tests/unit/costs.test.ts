// Trip cost estimates (src/lib/costs.ts) and the trip's own choices (stay, places to see and eat, budget).
import { describe, expect, it } from 'vitest';
import type { Destination } from '../../src/data/types';
import { estimate, foreignTicket, range } from '../../src/lib/costs';
import { cleanTrip, setBudget, setStop, type Trip } from '../../src/lib/trip';
import { dayPlans } from '../../src/lib/tours';

const D = (id: string, name: string, lat: number, lon: number) => ({ id, name, lat, lon }) as unknown as Destination;
const DESTS: Record<string, Destination> = { goa: D('goa', 'Goa', 15.49, 73.83), delhi: D('delhi', 'Delhi', 28.61, 77.21), agra: D('agra', 'Agra', 27.18, 78.01),
  mumbai: D('mumbai', 'Mumbai', 19.07, 72.88) };
const find = (id: string) => DESTS[id];
const goa: Trip = { v: 1, name: 'Goa', start: '2027-01-10', stops: [{ id: 'g', dest: 'goa', nights: 6 }] };

describe('cost estimates', () => {
  it('a week in Goa on a budget fits ₹30,000 easily', () => {
    const e = estimate(goa, find, { level: 'budget', travellers: 1, budget: 30000 });
    expect(e.lines.map((l) => [l.id, l.low, l.high])).toEqual([['stay-g', 1200, 4800], ['food', 3150, 3150], ['local', 700, 1400]]);
    expect([e.low, e.high, e.status]).toEqual([5050, 9350, 'fits']);
    expect(e.lines.every((l) => l.src && /Wikivoyage/.test(l.src.label))).toBe(true);
  });

  it('mid-range is over that budget, and two people share a room but not their food', () => {
    expect(estimate(goa, find, { level: 'mid', travellers: 1, budget: 30000 })).toMatchObject({ low: 36000, high: 51000, status: 'over' });
    const two = estimate(goa, find, { level: 'mid', travellers: 2 });
    expect([two.low, two.high]).toEqual([15000 + 16800 + 12600, 30000 + 16800 + 12600]);
    expect(two.status).toBeUndefined();
  });

  it('a stop can choose its own stay level, and comfort has no upper figure', () => {
    const t = setStop(goa, 'g', { stay: { level: 'mid' } });
    expect(estimate(t, find, { level: 'budget', travellers: 1 }).lines[0]).toMatchObject({ low: 15000, high: 30000 });
    const c = estimate(goa, find, { level: 'comfort', travellers: 1, budget: 30000 });
    expect(c.high).toBeNull();
    expect(c.status).toBe('over');
    expect(range(c.low, c.high)).toMatch(/^from ₹/);
  });

  it('prices buses and trains by distance, adds known tickets, and lists what it leaves out', () => {
    const t: Trip = { v: 1, name: 'x', start: '2027-03-12', stops: [{ id: 'd', dest: 'delhi', nights: 2 }, { id: 'a', dest: 'agra', nights: 1 },
      { id: 'm', dest: 'mumbai', nights: 2 }, { id: 'g', dest: 'goa', nights: 2 }] };
    const e = estimate(t, find, { level: 'budget', travellers: 2, sights: { a: ['Taj Mahal'] } });
    const bus = e.lines.find((l) => l.id === 'leg-d')!; // Delhi to Agra is a road leg
    expect(bus.label).toBe('Bus Delhi → Agra');
    expect(bus.high!).toBeGreaterThan(bus.low);
    const train = e.lines.find((l) => l.id === 'leg-m')!; // Mumbai to Goa goes by train
    expect(train.label).toBe('Train Mumbai → Goa, 2 people');
    expect(train.src!.label).toMatch(/Seat61/);
    expect(train.high!).toBeGreaterThan(train.low);
    expect(e.unknown).toContain('Flight Agra → Mumbai (check a fare search)');
    expect(e.lines.find((l) => l.id.startsWith('ticket-'))).toMatchObject({ low: 2200, high: 2200 });
    expect(e.unknown[0]).toBe('Flights to India and back');
    expect(foreignTicket('agra', 'Taj Mahal')!.fee).toBe(1100);
    expect(foreignTicket('agra', 'Some shop')).toBeUndefined();
  });

  it('formats ranges in rupees, Indian style', () => {
    expect(range(5050, 9350)).toBe('₹5,050–9,350');
    expect(range(150000, 150000)).toBe('₹1,50,000');
  });
});

describe('the trip keeps your choices', () => {
  const known = (d: string) => d in DESTS;
  it('cleans stays, places and budget from storage or your account', () => {
    const t = cleanTrip({ v: 1, name: 'x', start: '', budget: 30000.4, travellers: 2, stops: [{ id: 'g', dest: 'goa', nights: 3,
      stay: { level: 'mid', place: { id: 'n12', name: 'Sea View Inn' } },
      see: [{ id: 'w1', name: 'Fort Aguada' }, { id: 'w1', name: 'twice' }, { id: 'bad', name: 'x' }, { id: 'n2', name: '' }],
      eat: [{ id: 'n3', name: 'Ritz Classic' }] }] }, known);
    expect(t.budget).toBe(30000);
    expect(t.travellers).toBe(2);
    expect(t.stops[0].stay).toEqual({ level: 'mid', place: { id: 'n12', name: 'Sea View Inn' } });
    expect(t.stops[0].see).toEqual([{ id: 'w1', name: 'Fort Aguada' }]);
    expect(t.stops[0].eat).toEqual([{ id: 'n3', name: 'Ritz Classic' }]);
    expect(cleanTrip({ stops: [{ dest: 'goa', nights: 2, stay: { level: 'palace' } }], budget: -5, travellers: 0 }, known)).toMatchObject({ stops: [{ nights: 2 }] });
    expect(setBudget(t, undefined, undefined)).not.toHaveProperty('budget');
  });

  it('plans the days with the places and restaurants you chose', () => {
    const plans = dayPlans({ id: 't', name: 't', blurb: '', stops: [['goa', 2]] }, find, '2027-01-10',
      [{ see: [{ id: 'w1', name: 'Fort Aguada' }, { id: 'w2', name: 'Basilica of Bom Jesus' }], eat: [{ id: 'n3', name: 'Ritz Classic' }] }]);
    expect(plans[0].parts.find((p) => p.when === 'Afternoon')!.text).toBe('Fort Aguada, Basilica of Bom Jesus');
    expect(plans[0].parts.at(-1)!.text).toBe('Dinner at Ritz Classic');
  });
});
