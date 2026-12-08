// Searching India (src/lib/search.ts) and completing a planned trip (src/lib/complete.ts).
import { describe, expect, it } from 'vitest';
import type { Destination, DestinationData, Place } from '../../src/data/types';
import { defaultStart, pickEats, pickStay } from '../../src/lib/complete';
import { searchIndia } from '../../src/lib/search';

const H = (id: string, name: string) => ({ id, name, cat: 'heritage', sub: 'Monument', lat: 0, lon: 0 });
const D = (id: string, name: string, state: string, extra: object = {}) => ({ id, name, state, region: 'North', ...extra }) as unknown as Destination;
const DESTS = [
  D('agra', 'Agra', 'Uttar Pradesh', { highlights: [H('w1', 'Taj Mahal'), H('w2', 'Agra Fort')], food: { cuisine: null, dishes: [{ name: 'Petha', meal: 'sweet', text: '' }] } }),
  D('jaipur', 'Jaipur', 'Rajasthan'), D('udaipur', 'Udaipur', 'Rajasthan'), D('jodhpur', 'Jodhpur', 'Rajasthan'),
  D('alleppey', 'Alleppey', 'Kerala', { aka: 'Alappuzha' }), D('goa', 'Goa', 'Goa'),
];

describe('search', () => {
  it('finds cities first, by name or other name', () => {
    expect(searchIndia('jai', DESTS)[0]).toMatchObject({ kind: 'city', label: 'Jaipur', href: '#/d/jaipur' });
    expect(searchIndia('alappuzha', DESTS)[0]).toMatchObject({ kind: 'city', label: 'Alleppey' });
  });
  it('finds a state with its cities, but not a city that is its own state', () => {
    expect(searchIndia('rajasthan', DESTS)[0]).toMatchObject({ kind: 'state', sub: '3 cities: Jaipur, Udaipur, Jodhpur', href: '#/d/jaipur' });
    expect(searchIndia('goa', DESTS).filter((r) => r.kind === 'state')).toEqual([]);
  });
  it('finds famous places and dishes, opening them on their city', () => {
    expect(searchIndia('taj', DESTS)[0]).toMatchObject({ kind: 'place', label: 'Taj Mahal', href: '#/d/agra?place=agra.w1' });
    expect(searchIndia('fort', DESTS)[0]).toMatchObject({ label: 'Agra Fort', sub: 'Monument · Agra' });
    expect(searchIndia('petha', DESTS)[0]).toMatchObject({ kind: 'dish', href: '#/food/agra' });
  });
  it('needs 2 letters, and finds nothing for nonsense', () => {
    expect(searchIndia('a', DESTS)).toEqual([]);
    expect(searchIndia('qqqq', DESTS)).toEqual([]);
  });
});

const P = (id: string, sub: string, km: number, info: object = {}) => ({ id, dest: 'goa', cat: 'stay', sub, name: sub + ' ' + id, lat: 15.5, lon: 73.8, km, info }) as Place;
describe('completing a trip', () => {
  const stays = [P('n1', 'Hotel', 0.3, { stars: '5' }), P('n2', 'Hostel', 0.4), P('n3', 'Guest house / homestay', 0.2), P('n4', 'Resort', 2, { web: 'x' })];
  it('picks a stay that suits the price level, near the centre', () => {
    expect(pickStay(stays, 'budget')!.sub).toBe('Hostel');
    expect(pickStay(stays, 'mid')!.sub).toBe('Hotel');
    expect(pickStay(stays, 'comfort')!.id).toBe('n1'); // the 5-star hotel near the centre
    expect(pickStay(stays.filter((s) => s.id !== 'n1'), 'comfort')!.sub).toBe('Resort');
    expect(pickStay([], 'mid')).toBeUndefined();
  });
  it('picks dinners from the travel guide first', () => {
    const data = { places: [{ id: 'e1', name: 'Ritz Classic' }, { id: 'e2', name: 'Vinayak' }, { id: 'e3', name: 'Mum\'s Kitchen' }],
      food: { wv: ['e3'], best: ['e1', 'e3', 'e2'], day: null } } as unknown as DestinationData;
    expect(pickEats(data, 6).map((e) => e.name)).toEqual(['Mum\'s Kitchen', 'Ritz Classic', 'Vinayak']);
    expect(pickEats(data, 1)).toHaveLength(2);
  });
  it('sets a start date: the 1st of the month asked for, or a month from today', () => {
    expect(defaultStart('2026-12-08', 1)).toBe('2027-01-01');
    expect(defaultStart('2026-12-08', 12)).toBe('2027-12-01');
    expect(defaultStart('2026-12-08')).toBe('2027-01-07');
  });
});
