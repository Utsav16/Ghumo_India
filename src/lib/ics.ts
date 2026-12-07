// The trip as a calendar file (.ics, RFC 5545), for Google Calendar, Apple Calendar or Outlook. Each stay, travel day
// and booking deadline becomes an all-day event.
import type { Destination } from '../data/types';
import type { CheckItem } from './checklist';
import { legHours } from './advice';
import { addDays } from './dates';
import { fmtHours, legBetween, schedule, type Trip } from './trip';

const MODE = { flight: 'Flight', train: 'Train', road: 'Car with driver' } as const;

/** Backslashes, commas, semicolons and line breaks are escaped in text values. */
export const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** Lines over 75 bytes are folded: a line break, then a space (RFC 5545, section 3.1). */
export function fold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > 75) { out.push(cur); cur = ' '; bytes = 1; }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n');
}

interface Ev { uid: string; date: string; until?: string; title: string; text?: string }

/** Everything in the trip with a date. Empty without a start date. */
export function tripEvents(trip: Trip, find: (id: string) => Destination | undefined, items: CheckItem[]): Ev[] {
  if (!trip.start || !trip.stops.length) return [];
  const sched = schedule(trip);
  const evs: Ev[] = [];
  sched.stops.forEach((s, i) => {
    const d = find(s.dest);
    if (!d || !s.arrive || !s.depart) return;
    const sights = (d.walk?.ids || []).map((id) => d.highlights?.find((h) => h.id === id)?.name).filter(Boolean).slice(0, 8);
    if (s.nights > 0) {
      evs.push({ uid: 'stay-' + s.id, date: s.arrive, until: s.depart, title: d.name + ' · ' + s.nights + (s.nights === 1 ? ' night' : ' nights'),
        text: sights.length ? 'Famous places, in a good order: ' + sights.join(', ') : undefined });
    }
    const next = sched.stops[i + 1];
    const nd = next && find(next.dest);
    if (nd) {
      evs.push({ uid: 'leg-' + s.id, date: s.depart, title: 'Travel: ' + d.name + ' → ' + nd.name,
        text: MODE[legBetween(d, nd).mode] + ', about ' + fmtHours(Math.round(legHours(d, nd))) + ' door to door (an estimate: check the timetable)' });
    }
  });
  for (const it of items) {
    if (it.opens) evs.push({ uid: 'opens-' + it.id, date: it.opens, title: 'Booking opens: ' + it.title, text: it.detail });
    if (it.due) evs.push({ uid: 'due-' + it.id, date: it.due, title: 'To do: ' + it.title, text: it.detail });
  }
  return evs;
}

export function tripIcs(trip: Trip, find: (id: string) => Destination | undefined, items: CheckItem[], now = new Date()): string {
  const evs = tripEvents(trip, find, items);
  if (!evs.length) return '';
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const day = (iso: string) => iso.replace(/-/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ghumo India//Trip plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:' + icsText(trip.name)];
  for (const e of evs) {
    // All-day events end on the day after (DTEND is not included); a stay ends on the morning you leave.
    const end = e.until && e.until > e.date ? e.until : addDays(e.date, 1);
    lines.push('BEGIN:VEVENT', 'UID:' + e.uid + '-' + day(trip.start) + '@ghumo-india', 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + day(e.date), 'DTEND;VALUE=DATE:' + day(end), 'SUMMARY:' + icsText(e.title));
    if (e.text) lines.push('DESCRIPTION:' + icsText(e.text));
    lines.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** A file name from the trip's name: "My India trip" gives "my-india-trip". */
export const fileName = (name: string) => (name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'india-trip').slice(0, 60);
