import { describe, expect, it } from 'vitest';
import { dishesFor, inSeason, monthsLabel, sortDishes } from '../../src/lib/food';
import { dayPlans, TOURS, tourById, tourNights } from '../../src/lib/tours';
import type { Destination, Dish } from '../../src/data/types';

const dish = (name: string, meal: Dish['meal'], months?: number[]): Dish => ({ name, meal, text: '', ...(months ? { months } : {}) });
const DISHES = [dish('Paratha', 'breakfast'), dish('Chaat', 'snack'), dish('Daulat ki chaat', 'sweet', [11, 12, 1, 2]),
  dish('Aam panna', 'drink', [4, 5, 6]), dish('Butter chicken', 'dinner'), dish('Lassi', 'drink')];

describe('food', () => {
  it('labels seasons, also across the new year', () => {
    expect(monthsLabel([11, 12, 1, 2])).toBe('Nov–Feb');
    expect(monthsLabel([7, 8])).toBe('Jul–Aug');
    expect(monthsLabel([12])).toBe('Dec');
    expect(monthsLabel([4, 8, 9])).toBe('Apr, Aug, Sep');
  });
  it('knows what is in season, and puts it first', () => {
    expect(inSeason(DISHES[2], 12)).toBe(true);
    expect(inSeason(DISHES[2], 6)).toBe(false);
    expect(sortDishes(DISHES, 12)[0].name).toBe('Daulat ki chaat');
    expect(sortDishes(DISHES, 6).map((d) => d.name).slice(0, 2)).toEqual(['Aam panna', 'Paratha']);
  });
  it('suggests dishes for each stop of the day, only when they are in season', () => {
    expect(dishesFor('breakfast', DISHES, 12).map((d) => d.name)).toEqual(['Paratha']);
    expect(dishesFor('snack', DISHES, 12).map((d) => d.name)).toEqual(['Chaat', 'Daulat ki chaat', 'Lassi']);
    expect(dishesFor('snack', DISHES, 6).map((d) => d.name)).toEqual(['Chaat', 'Aam panna', 'Lassi']);
  });
});

const D = (id: string, name: string, lat: number, lon: number): Destination => ({
  id, name, state: '', region: 'North', hub: name, lat, lon, radius_km: 10, blurb: '', services: 0, hasTips: false, months: [],
  counts: { nature: 0, heritage: 0, sight: 0, eat: 0, stay: 0 }, help: { medical: 0, police: 0 },
});
const PLACES: Record<string, Destination> = {
  delhi: { ...D('delhi', 'Delhi', 28.6315, 77.2167),
    highlights: [{ id: 'n1', name: 'Red Fort', cat: 'heritage', sub: '', lat: 28.656, lon: 77.241 }, { id: 'n2', name: 'Jama Masjid', cat: 'heritage', sub: '', lat: 28.651, lon: 77.233 },
      { id: 'n3', name: "Humayun's Tomb", cat: 'heritage', sub: '', lat: 28.593, lon: 77.251 }],
    walk: { ids: ['n1', 'n2', 'n3'], km: 8 }, food: { cuisine: null, dishes: [dish('Butter chicken', 'dinner')] } },
  varanasi: D('varanasi', 'Varanasi', 25.3176, 83.0062), agra: D('agra', 'Agra', 27.1751, 78.0421), jaipur: D('jaipur', 'Jaipur', 26.9239, 75.8267),
  jodhpur: D('jodhpur', 'Jodhpur', 26.2389, 73.0243), udaipur: D('udaipur', 'Udaipur', 24.5764, 73.6913),
};
const find = (id: string) => PLACES[id];

describe('tours', () => {
  it('uses only Ghumo destinations, and the full tour visits all 15', () => {
    const ids = new Set(['delhi', 'agra', 'jaipur', 'udaipur', 'jodhpur', 'varanasi', 'rishikesh', 'mumbai', 'goa', 'kochi', 'alleppey', 'hampi', 'coorg', 'chikmagalur', 'gokarna']);
    for (const t of TOURS) expect(t.stops.every(([d]) => ids.has(d))).toBe(true);
    expect(new Set(tourById('full-india')!.stops.map(([d]) => d)).size).toBe(15);
    expect(tourNights(tourById('classic-india')!)).toBe(20);
  });
  it('plans every day: arrive, the city\'s famous places in order, dinner, travel, and the flight home', () => {
    const t = tourById('north-india')!;
    const plans = dayPlans(t, find, '2027-02-01');
    expect(plans.length).toBe(tourNights(t) + 1);
    expect(plans[0].parts[0].text).toBe('Arrive in Delhi. Rest, and keep the first day light.');
    expect(plans[0].parts.find((p) => p.when === 'Afternoon')!.text).toBe('Red Fort, Jama Masjid');
    expect(plans[0].parts.at(-1)!.text).toBe('Dinner: try Butter chicken');
    expect(plans[2].parts[0].text).toMatch(/^Delhi → Varanasi: a train, about \d+ h door to door$/);
    expect(plans[2].date).toBe('2027-02-03');
    expect(plans.at(-1)!.parts[0].text).toBe('Fly home from Udaipur, or stay longer');
  });

  describe('closed days', () => {
    const taj = { id: 'w1', name: 'Taj Mahal', cat: 'heritage' as const, sub: '', lat: 27.175, lon: 78.042 };
    const fort = { id: 'w2', name: 'Agra Fort', cat: 'heritage' as const, sub: '', lat: 27.18, lon: 78.021 };
    const agra: Destination = { ...D('agra', 'Agra', 27.1751, 78.0421), highlights: [taj, fort], walk: { ids: ['w1', 'w2'], km: 3 } };
    const at = (id: string) => (id === 'agra' ? agra : PLACES[id]);
    const names = (p: { parts: Array<{ ids?: string[] }> }) => p.parts.flatMap((x) => x.ids || []);

    it('never suggests the Taj Mahal on a Friday: it waits for the next day in Agra', () => {
      const plans = dayPlans({ id: 't', name: 't', blurb: '', stops: [['agra', 2]] }, at, '2027-03-12'); // Fri 12 Mar
      expect(names(plans[0])).toEqual(['w2']);
      expect(names(plans[1])).toContain('w1');
    });

    it('with one night in Agra on a Friday, suggests it at sunrise before you leave', () => {
      const plans = dayPlans({ id: 't', name: 't', blurb: '', stops: [['agra', 1], ['delhi', 2]] }, at, '2027-03-12');
      expect(names(plans[0])).toEqual(['w2']);
      expect(plans[1].parts[0]).toMatchObject({ when: 'Morning', ids: ['w1'], text: 'Before you leave Agra: Taj Mahal at sunrise (closed on Fridays)' });
      expect(plans[1].parts[1].when).toBe('Travel');
    });

    it('and on the last day of the trip, before the flight home', () => {
      const plans = dayPlans({ id: 't', name: 't', blurb: '', stops: [['agra', 1]] }, at, '2027-03-12');
      expect(plans.at(-1)!.parts.map((p) => p.when)).toEqual(['Morning', 'Travel']);
    });

    it('changes nothing without dates (the tours)', () => {
      const plans = dayPlans({ id: 't', name: 't', blurb: '', stops: [['agra', 1]] }, at);
      expect(names(plans[0])).toEqual(['w1', 'w2']);
    });
  });
});
