import { describe, expect, it } from 'vitest';
import type { Destination } from '../../src/data/types';
import { flyingOrder, picked, TOUR } from '../../src/lib/flyover';

const D = (id: string, lat: number, lon: number, region: Destination['region'] = 'North') => ({ id, name: id, lat, lon, region }) as Destination;

describe('the fly-over', () => {
  const north = [D('jaipur', 26.9, 75.8), D('leh', 34.2, 77.6), D('delhi', 28.6, 77.2), D('amritsar', 31.6, 74.9), D('agra', 27.2, 78.0)];

  it('flies a region from its northernmost city, always on to the nearest one left', () => {
    expect(flyingOrder(north).map((d) => d.id)).toEqual(['leh', 'amritsar', 'delhi', 'agra', 'jaipur']);
    expect(flyingOrder([])).toEqual([]);
  });

  it('shows the classic 15 in their order, or only the chosen region', () => {
    const all = [...north, D('goa', 15.5, 73.8, 'West'), D('kochi', 9.97, 76.2, 'South')];
    expect(picked('classic', all).map((d) => d.id)).toEqual(TOUR.filter((id) => all.some((d) => d.id === id)));
    expect(picked('West', all).map((d) => d.id)).toEqual(['goa']);
    expect(picked('North', all)).toHaveLength(5);
  });
});
