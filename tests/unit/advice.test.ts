import { describe, expect, it } from 'vitest';
import { addMonths, daysOf, entryAdvice, etiquette, isReligious, legNotes, noticesFor, paceCheck, placeRule, scamsFor, stopNotes, weekday } from '../../src/lib/advice';
import { addStop, emptyTrip, setStart } from '../../src/lib/trip';
import type { Destination, RegionId } from '../../src/data/types';

const D = (id: string, name: string, lat: number, lon: number, region: RegionId = 'North'): Destination => ({
  id, name, state: '', region, hub: name, lat, lon, radius_km: 10, blurb: '', services: 0, hasTips: false, months: [],
  counts: { nature: 0, heritage: 0, sight: 0, eat: 0, stay: 0 }, help: { medical: 0, police: 0 },
});
const PLACES: Record<string, Destination> = {
  delhi: D('delhi', 'Delhi', 28.6315, 77.2167), agra: D('agra', 'Agra', 27.1751, 78.0421), jaipur: D('jaipur', 'Jaipur', 26.9239, 75.8267),
  varanasi: D('varanasi', 'Varanasi', 25.3176, 83.0062), goa: D('goa', 'Goa', 15.4909, 73.8278, 'West'), kochi: D('kochi', 'Kochi', 9.9658, 76.2421, 'South'),
  mumbai: D('mumbai', 'Mumbai', 18.922, 72.8347, 'West'),
};
const find = (id: string) => PLACES[id];
const trip = (start: string, ...stops: Array<[string, number]>) => setStart(stops.reduce((t, [d, n]) => addStop(t, d, n), emptyTrip()), start);

describe('dates', () => {
  it('knows the weekday and every day of a stay', () => {
    expect(weekday('2027-03-12')).toBe(5); // a Friday
    expect(daysOf('2027-03-12', 2)).toEqual(['2027-03-12', '2027-03-13', '2027-03-14']);
    expect(daysOf('2027-03-12', 0)).toEqual(['2027-03-12']);
  });
  it('adds months without overflowing short months', () => {
    expect(addMonths('2027-03-12', 6)).toBe('2027-09-12');
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29');
  });
});

describe('paceCheck', () => {
  it('flags too many cities, one-night stops and long travel', () => {
    const notes = paceCheck(trip('2027-03-12', ['delhi', 1], ['agra', 1], ['jaipur', 1], ['goa', 1]), find);
    expect(notes.map((n) => n.id)).toEqual(['pace', 'short', 'transit']);
    expect(notes[0].tone).toBe('alert');
    expect(notes[0].text).toContain('4 cities in 4 nights');
  });
  it('is quiet for a sensible trip, and fits the traveller\'s pace', () => {
    const t = trip('2027-03-12', ['delhi', 3], ['agra', 2], ['jaipur', 3]);
    expect(paceCheck(t, find)).toEqual([]);
    expect(paceCheck(t, find, 'relaxed').map((n) => n.id)).toEqual(['pace']);
  });
  it('suggests rest days on a long trip with no long stop', () => {
    expect(paceCheck(trip('2027-03-12', ['delhi', 3], ['agra', 3], ['jaipur', 3], ['varanasi', 3]), find).map((n) => n.id)).toContain('rest');
  });
});

describe('legNotes', () => {
  it('asks for daylight on long drives and says when trains open', () => {
    const ids = legNotes(PLACES.delhi, PLACES.jaipur, '2027-03-14').map((n) => n.id);
    expect(ids).toContain('day');
    expect(legNotes(PLACES.delhi, PLACES.varanasi, '2027-03-14').find((n) => n.id === 'opens')!.text).toContain('Wed 13 Jan');
  });
  it('warns about fog in the north in December and January, but not in the south', () => {
    expect(legNotes(PLACES.delhi, PLACES.agra, '2027-01-03').map((n) => n.id)).toContain('fog');
    expect(legNotes(PLACES.mumbai, PLACES.kochi, '2027-01-03').map((n) => n.id)).not.toContain('fog');
  });
  it('mentions Goa\'s two airports on flights', () => {
    expect(legNotes(PLACES.delhi, PLACES.goa).map((n) => n.id)).toContain('goa-airports');
  });
});

describe('stopNotes', () => {
  it('warns about the Taj Mahal on Fridays', () => {
    const t = trip('2027-03-18', ['agra', 2]); // Thu 18 to Sat 20 March
    const notes = Object.values(stopNotes(t, find))[0];
    expect(notes.find((n) => n.id === 'closed-agra')!.text).toContain('Fri 19 Mar');
  });
  it('shows the Delhi monument pass while it applies, and festivals on the trip\'s dates', () => {
    const notes = Object.values(stopNotes(trip('2027-03-20', ['delhi', 3]), find))[0].map((n) => n.id);
    expect(notes).toContain('biennale');
    expect(notes).toContain('event-Holi');
    expect(Object.values(stopNotes(trip('2027-04-01', ['delhi', 3]), find))[0].map((n) => n.id)).not.toContain('biennale');
  });
  it('adds seasonal notes for the month', () => {
    expect(Object.values(stopNotes(trip('2027-07-10', ['goa', 3]), find))[0].some((n) => /beach huts close/.test(n.text))).toBe(true);
  });
});

describe('places', () => {
  it('finds tickets and rules for famous places', () => {
    expect(placeRule({ dest: 'agra', name: 'Taj Mahal' })!.closedOn).toBe(5);
    expect(placeRule({ dest: 'agra', name: "I'timād-ud-Daulah's Tomb" })!.tickets![0]).toEqual(['Foreign visitors', '₹310']);
    expect(placeRule({ dest: 'delhi', name: 'Taj Mahal' })).toBeUndefined();
  });
  it('finds dated notices only for the right places and until they end', () => {
    expect(noticesFor('delhi', '2026-12-05', "Humayun's Tomb").map((n) => n.id)).toEqual(['biennale']);
    expect(noticesFor('delhi', '2026-12-05', 'India Gate')).toEqual([]);
    expect(noticesFor('delhi', '2027-03-22', 'Red Fort')).toEqual([]);
  });
  it('gives visiting rules for places of worship', () => {
    expect(isReligious({ sub: 'Temple', name: 'Jagdish Mandir' })).toBe(true);
    expect(isReligious({ sub: 'Fort', name: 'Amber Fort' })).toBe(false);
    expect(etiquette({ sub: 'Gurdwara', name: 'Bangla Sahib', dest: 'delhi' }).join(' ')).toContain('Cover your head');
    expect(etiquette({ sub: 'Temple', name: 'Nepali Mandir', dest: 'varanasi' }).join(' ')).toContain('only open to Hindus');
  });
  it('lists the scams to know in each city', () => {
    expect(scamsFor('varanasi').map((s) => s.id)).toContain('cremation');
    expect(scamsFor('nowhere')).toEqual([]);
  });
});

describe('entryAdvice', () => {
  it('answers by passport', () => {
    expect(entryAdvice('other')!.title).toBe('Apply for an e-Visa');
    expect(entryAdvice('pakistan')!.tone).toBe('alert');
    expect(entryAdvice('uae')!.text).toContain('held an Indian e-Visa');
    expect(entryAdvice('')).toBeNull();
  });
});
