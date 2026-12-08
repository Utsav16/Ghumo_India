import { describe, expect, it } from 'vitest';
import { expandFood } from '../../src/data/catalog';
import type { DataIndex } from '../../src/data/types';

describe('the start-up data', () => {
  it('keeps each food article once, and puts every dish back together', () => {
    const article = { title: 'Masala dosa', text: 'A dish of South India.', url: 'https://en.wikipedia.org/wiki/Masala_dosa', photo: null };
    const x = {
      generated: '', regions: ['South'], foods: { 'Masala dosa': article, 'Karnataka cuisine': { ...article, title: 'Karnataka cuisine' } },
      destinations: [
        { id: 'hampi', food: { cuisine: { ref: 'Karnataka cuisine' }, dishes: [{ name: 'Masala dosa', meal: 'breakfast', ref: 'Masala dosa', months: [1] }] } },
        { id: 'udupi', food: { cuisine: null, dishes: [{ name: 'Goli baje', meal: 'snack', text: 'From the city guide.', wv: true }] } },
      ],
    } as unknown as DataIndex;
    expandFood(x);
    expect(x.foods).toBeUndefined();
    expect(x.destinations[0].food!.dishes[0]).toEqual({ ...article, name: 'Masala dosa', meal: 'breakfast', months: [1] });
    expect(x.destinations[0].food!.cuisine!.title).toBe('Karnataka cuisine');
    expect(x.destinations[1].food!.dishes[0].text).toBe('From the city guide.');
    expect(expandFood(x)).toBe(x); // a second time changes nothing
  });
});
