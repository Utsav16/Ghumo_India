// The trip as a calendar file (src/lib/ics.ts).
import { describe, expect, it } from 'vitest';
import type { Destination } from '../../src/data/types';
import type { CheckItem } from '../../src/lib/checklist';
import { fileName, fold, icsText, tripIcs } from '../../src/lib/ics';
import type { Trip } from '../../src/lib/trip';

const DESTS = {
  delhi: { id: 'delhi', name: 'Delhi', lat: 28.61, lon: 77.21, highlights: [{ id: 'w1', name: 'Red Fort' }], walk: { ids: ['w1'] } },
  agra: { id: 'agra', name: 'Agra', lat: 27.18, lon: 78.01 },
} as unknown as Record<string, Destination>;
const find = (id: string) => DESTS[id];
const trip: Trip = { v: 1, name: 'North; India, 2027', start: '2027-03-12', stops: [{ id: 'a', dest: 'delhi', nights: 3 }, { id: 'b', dest: 'agra', nights: 1 }] };
const items: CheckItem[] = [
  { id: 'visa', group: 'before', title: 'Apply for the e-Visa', detail: 'Online, at least 4 days before you fly', due: '2027-03-01', links: [] },
  { id: 'train', group: 'travel', title: 'Train Delhi → Agra', detail: 'Book on IRCTC', opens: '2027-01-14', links: [] },
];

describe('the calendar file', () => {
  const ics = tripIcs(trip, find, items, new Date('2026-12-07T10:15:30.000Z'));
  const events = ics.split('BEGIN:VEVENT').slice(1);

  it('has a stay per city, a travel day, and each deadline', () => {
    expect(events).toHaveLength(2 + 1 + 2);
    expect(ics).toContain('SUMMARY:Delhi · 3 nights');
    expect(ics).toContain('SUMMARY:Travel: Delhi → Agra');
    expect(ics).toContain('SUMMARY:To do: Apply for the e-Visa');
    expect(ics).toContain('SUMMARY:Booking opens: Train Delhi → Agra');
  });

  it('runs a stay from the arrival day to the morning you leave', () => {
    const delhi = events.find((e) => e.includes('Delhi · 3 nights'))!;
    expect(delhi).toContain('DTSTART;VALUE=DATE:20270312');
    expect(delhi).toContain('DTEND;VALUE=DATE:20270315');
    const travel = events.find((e) => e.includes('Travel:'))!;
    expect(travel).toContain('DTSTART;VALUE=DATE:20270315');
    expect(travel).toContain('DTEND;VALUE=DATE:20270316');
  });

  it('follows the format: CRLF lines of at most 75 bytes, escaped text, one stamp', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics).toContain('X-WR-CALNAME:North\\; India\\, 2027');
    expect(ics).toContain('DTSTAMP:20261207T101530Z');
  });

  it('is empty until the trip has a start date', () => {
    expect(tripIcs({ ...trip, start: '' }, find, items)).toBe('');
  });
});

describe('text helpers', () => {
  it('escapes and folds', () => {
    expect(icsText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const long = 'DESCRIPTION:' + 'é'.repeat(80);
    const lines = fold(long).split('\r\n');
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(lines.join('').replace(/ /g, '')).toBe(long);
  });
  it('makes a file name from the trip name', () => {
    expect(fileName('My India trip')).toBe('my-india-trip');
    expect(fileName('Rajasthan & Goa: 2027!')).toBe('rajasthan-goa-2027');
    expect(fileName('???')).toBe('india-trip');
  });
});
