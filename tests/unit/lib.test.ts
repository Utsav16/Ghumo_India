import { describe, expect, it } from 'vitest';
import { addDays, fmtDate, fmtDay, isIsoDate, todayIso } from '../../src/lib/dates';
import { filterPlaces } from '../../src/lib/filter';
import { atHub, fmtKm, fromHub, km, nearest, placeDetail } from '../../src/lib/geo';
import { directionsUrl, flightsUrl, hostOf, httpUrl, osmEditUrl, osmUrl, telHref, wikidataUrl, wikipediaUrl, youtubeSearchUrl } from '../../src/lib/links';
import { parseHash, pageHash, withPlace } from '../../src/app/router';
import type { Place } from '../../src/data/types';

const place = (id: string, cat: Place['cat'], name: string, lat = 26.9, lon = 75.8, sub = 'x'): Place =>
  ({ id, dest: 'jaipur', cat, sub, name, lat, lon, km: 0, info: {} });

describe('geo', () => {
  it('measures distance', () => {
    expect(km(28.6315, 77.2167, 27.1751, 78.0421)).toBeCloseTo(180, -1);
    expect(km(10, 70, 10, 70)).toBe(0);
  });
  it('formats distances', () => {
    expect(fmtKm(0.04)).toBe('100 m');
    expect(fmtKm(0.44)).toBe('400 m');
    expect(fmtKm(4.44)).toBe('4.4 km');
    expect(fmtKm(26.6)).toBe('27 km');
    expect(fromHub(0.1, 'Hampi')).toBe('100 m from Hampi');
    expect(fromHub(7.4, 'Madikeri')).toBe('7.4 km from Madikeri');
  });
  it('leaves the distance off the reference place itself', () => {
    expect(placeDetail({ name: 'Hawa Mahal', sub: 'Monument', km: 0.02 }, 'Hawa Mahal')).toBe('Monument');
    expect(placeDetail({ name: 'Wind View Café', sub: 'Café', km: 0.1 }, 'Hawa Mahal')).toBe('Café · 100 m from Hawa Mahal');
    expect(placeDetail({ name: 'Amber Fort', sub: 'Fort', km: 11 }, 'Hawa Mahal')).toBe('Fort · 11 km from Hawa Mahal');
    expect(atHub({ name: 'hawa mahal ', km: 3 }, 'Hawa Mahal')).toBe(true);
  });
  it('finds the nearest items with limits', () => {
    const items = [place('n1', 'eat', 'A', 26.9, 75.8), place('n2', 'eat', 'B', 26.91, 75.8), place('n3', 'eat', 'C', 27.5, 75.8)];
    const r = nearest(items, { lat: 26.9, lon: 75.8 }, { maxKm: 5, limit: 5 });
    expect(r.map((x) => x.item.id)).toEqual(['n1', 'n2']);
    expect(nearest(items, { lat: 26.9, lon: 75.8 }, { skip: (x) => x.id === 'n1', limit: 1 })[0].item.id).toBe('n2');
  });
});

describe('dates', () => {
  it('validates calendar days', () => {
    expect(isIsoDate('2027-03-12')).toBe(true);
    expect(isIsoDate('2027-02-29')).toBe(false);
    expect(isIsoDate('2028-02-29')).toBe(true);
    expect(isIsoDate('12-03-2027')).toBe(false);
    expect(isIsoDate(20270312)).toBe(false);
  });
  it('adds days across months and years', () => {
    expect(addDays('2027-12-30', 3)).toBe('2028-01-02');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });
  it('formats in English without time-zone drift', () => {
    expect(fmtDay('2027-03-12')).toBe('Fri 12 Mar');
    expect(fmtDate('2027-03-12')).toBe('12 Mar 2027');
    expect(todayIso(new Date(2027, 2, 12, 23, 59))).toBe('2027-03-12');
  });
});

describe('filterPlaces', () => {
  const places = [
    place('n1', 'heritage', 'Amber Fort', 26.98, 75.85, 'Fort'),
    place('n2', 'eat', 'Laxmi Misthan Bhandar', 26.92, 75.82, 'Restaurant · Indian'),
    place('n3', 'stay', 'Pearl Palace', 26.91, 75.79, 'Hotel'),
    place('n4', 'nature', 'Nahargarh viewpoint', 26.93, 75.81, 'Viewpoint'),
  ];
  it('"To see" leaves out food and stays', () => {
    const r = filterPlaces(places, '', 'see');
    expect(r.list.map((p) => p.id)).toEqual(['n1', 'n4']);
    expect(r.counts).toEqual({ see: 2, nature: 1, heritage: 1, sight: 0, eat: 1, stay: 1 });
  });
  it('filters by category and search together', () => {
    expect(filterPlaces(places, '', 'eat').list.map((p) => p.id)).toEqual(['n2']);
    const r = filterPlaces(places, 'PALACE', 'see');
    expect(r.list).toEqual([]);
    expect(r.counts.stay).toBe(1);
    expect(filterPlaces(places, 'fort', 'see').list.map((p) => p.id)).toEqual(['n1']);
  });
});

describe('links', () => {
  it('only allows web links', () => {
    expect(httpUrl('https://example.com/a')).toBe('https://example.com/a');
    expect(httpUrl('javascript:alert(1)')).toBe('');
    expect(httpUrl('not a url')).toBe('');
    expect(hostOf('https://www.example.com/x')).toBe('example.com');
  });
  it('builds phone and map links', () => {
    expect(telHref('+91 80 1234-5678')).toBe('tel:+918012345678');
    expect(directionsUrl(12.5, 75.5)).toBe('https://www.google.com/maps/dir/?api=1&destination=12.5,75.5');
    expect(osmUrl('w123')).toBe('https://www.openstreetmap.org/way/123');
    expect(osmEditUrl('n9')).toBe('https://www.openstreetmap.org/edit?node=9');
  });
  it('builds Wikipedia, Wikidata, YouTube and flight links', () => {
    expect(wikipediaUrl('en:Amber Fort')).toBe('https://en.wikipedia.org/wiki/Amber_Fort');
    expect(wikipediaUrl('nonsense')).toBe('');
    expect(wikidataUrl('Q42')).toBe('https://www.wikidata.org/wiki/Q42');
    expect(wikidataUrl('42')).toBe('');
    expect(youtubeSearchUrl('Amber Fort', 'Jaipur')).toBe('https://www.youtube.com/results?search_query=Amber%20Fort%20Jaipur%20travel%20vlog');
    expect(youtubeSearchUrl('Jaipur', 'Jaipur')).toContain('Jaipur%20India%20travel%20guide');
    expect(flightsUrl('Delhi', 'Kochi')).toBe('https://www.google.com/travel/flights?q=Flights%20from%20Delhi%20to%20Kochi');
  });
});

describe('routes', () => {
  it('parses every page', () => {
    expect(parseHash('').page).toEqual({ name: 'home' });
    expect(parseHash('#/').page).toEqual({ name: 'home' });
    expect(parseHash('#/d/jaipur').page).toEqual({ name: 'dest', dest: 'jaipur', mode: 'list' });
    expect(parseHash('#/d/jaipur/map').page).toEqual({ name: 'dest', dest: 'jaipur', mode: 'map' });
    expect(parseHash('#/trip').page).toEqual({ name: 'trip' });
    expect(parseHash('#/safety').page).toEqual({ name: 'safety' });
    expect(parseHash('#/nowhere').page).toEqual({ name: 'home' });
  });
  it('reads and writes the place over a page', () => {
    const loc = parseHash(withPlace('#/d/jaipur/map', 'jaipur', 'w123'));
    expect(loc.place).toEqual({ dest: 'jaipur', id: 'w123' });
    expect(loc.base).toBe('#/d/jaipur/map');
    expect(parseHash('#/trip?place=jaipur.x1').place).toBeUndefined();
    expect(parseHash('#/trip?place=../../evil.n1').place).toBeUndefined();
    expect(pageHash({ name: 'dest', dest: 'goa', mode: 'list' })).toBe('#/d/goa');
  });
  it('does not crash on bad escapes', () => {
    expect(parseHash('#/d/%E0%A4%A').page).toEqual({ name: 'home' });
  });
});
