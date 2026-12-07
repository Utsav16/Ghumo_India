// Everything to book or sort out for a trip, in order, worked out from the route and dates.
// Rules checked on 5 Dec 2026 against indianvisaonline.gov.in and GOV.UK travel advice for India.
import type { Destination } from '../data/types';
import { addDays, fmtDay } from './dates';
import { BUSES_URL, TRAINS_URL } from './links';
import { legBetween, schedule, type Trip } from './trip';
import { stopNotes, TRAIN_BOOKING_DAYS } from './advice';

export const EVISA_URL = 'https://indianvisaonline.gov.in/evisa/tvoa.html';
export const EARRIVAL_URL = 'https://indianvisaonline.gov.in/earrival/';
export const AIR_SUVIDHA_URL = 'https://airsuvidha.civilaviation.gov.in/';
export const GOVUK_INDIA = 'https://www.gov.uk/foreign-travel-advice/india';
export const EVISA_MIN_DAYS = 4; // apply at least 4 days before arrival
export const EVISA_MAX_DAYS = 120; // and no earlier than 120 days before
export const ARRIVAL_CARD_HOURS = 72;

export type CheckGroup = 'before' | 'stays' | 'travel' | 'ready';

export interface CheckLink {
  label: string;
  url: string;
}

export interface CheckItem {
  id: string;
  group: CheckGroup;
  title: string;
  detail: string;
  due?: string; // do it by this day
  opens?: string; // not before this day
  links: CheckLink[];
  dest?: string;
}

export const GROUP_TITLES: Record<CheckGroup, string> = {
  before: 'Before you fly',
  stays: 'Where you sleep',
  travel: 'Getting between cities',
  ready: 'Ready to go',
};

const q = encodeURIComponent;
export const staysUrl = (city: string, checkin?: string, checkout?: string) =>
  'https://www.booking.com/searchresults.html?ss=' + q(city + ', India') + (checkin && checkout ? '&checkin=' + checkin + '&checkout=' + checkout : '');
export const toursUrl = (city: string) => 'https://www.getyourguide.com/s/?q=' + q(city);
export const flightsToUrl = (city: string, date?: string) => 'https://www.google.com/travel/flights?q=' + q('Flights to ' + city + (date ? ' on ' + date : ''));
export const flightsFromUrl = (city: string, date?: string) => 'https://www.google.com/travel/flights?q=' + q('Flights from ' + city + (date ? ' on ' + date : ''));
const flightsBetween = (a: string, b: string, date?: string) => 'https://www.google.com/travel/flights?q=' + q('Flights from ' + a + ' to ' + b + (date ? ' on ' + date : ''));
const CAR_WITH_DRIVER = 'https://www.savaari.com/';

export function buildChecklist(trip: Trip, find: (id: string) => Destination | undefined): CheckItem[] {
  const s = schedule(trip);
  const stops = s.stops.map((x) => ({ ...x, d: find(x.dest) })).filter((x): x is typeof x & { d: Destination } => !!x.d);
  const first = stops[0], last = stops[stops.length - 1];
  const start = trip.start || undefined;
  const items: CheckItem[] = [];

  // In the order they have to happen: check you can go, book flights, then the e-Visa (it asks for your arrival),
  // then everything for the weeks and the last days before you land.
  items.push({
    id: 'entry', group: 'before', title: 'Check which visa you need',
    detail: 'Most visitors can get an e-Visa. Japan, South Korea and some UAE citizens can get a visa on arrival; Nepal and Bhutan need none. '
      + 'People with a Pakistani passport or Pakistani origin need a regular visa from an Indian mission.',
    links: [{ label: 'Check your entry rules', url: '#/ready' }],
  });
  items.push({
    id: 'passport', group: 'before', title: 'Check your passport',
    detail: 'It must be valid for at least 6 months after you arrive, with at least 2 blank pages.',
    links: [{ label: 'GOV.UK entry rules', url: GOVUK_INDIA + '/entry-requirements' }],
  });
  if (first) {
    items.push({
      id: 'flight-in', group: 'before', title: 'Book your flight to ' + first.d.name,
      detail: start ? 'You arrive on ' + fmtDay(start) + '.' : 'Pick a start date for your trip to see the day.',
      due: start, links: [{ label: 'Search flights', url: flightsToUrl(first.d.name, start) }],
    });
  }
  if (last && last.depart) {
    items.push({
      id: 'flight-out', group: 'before', title: 'Book your flight home from ' + last.d.name,
      detail: 'You leave on ' + fmtDay(last.depart) + '.', due: last.depart,
      links: [{ label: 'Search flights', url: flightsFromUrl(last.d.name, last.depart) }],
    });
  }
  items.push({
    id: 'visa', group: 'before', title: 'Apply for your e-Visa',
    detail: 'Apply online at least ' + EVISA_MIN_DAYS + ' days before you arrive (and no more than ' + EVISA_MAX_DAYS + ' days before). '
      + 'Travel only once the status shows "GRANTED", and carry a copy. An e-Visa is not valid for protected or restricted areas. Use only the official site.',
    due: start ? addDays(start, -EVISA_MIN_DAYS) : undefined,
    opens: start ? addDays(start, -EVISA_MAX_DAYS) : undefined,
    links: [{ label: 'Official e-Visa site', url: EVISA_URL }],
  });
  items.push({
    id: 'insurance', group: 'before', title: 'Buy travel insurance',
    detail: 'Choose cover for medical care and getting you home, for every day of the trip. Many hospitals ask for payment or proof of insurance first.', links: [],
  });
  items.push({
    id: 'health', group: 'before', title: 'See a doctor or travel clinic about vaccines',
    detail: 'Ideally weeks before you go (hepatitis A, typhoid, malaria tablets for some areas). If you arrive from a country with yellow fever risk, you need proof of vaccination.',
    links: [{ label: 'GOV.UK health advice', url: GOVUK_INDIA + '/health' }],
  });
  items.push({
    id: 'money', group: 'before', title: 'Sort out money',
    detail: 'Bring two different cards and some cash. ATMs usually pay out at most ₹10,000 at a time; always choose to pay in rupees.',
    links: [{ label: 'Money tips', url: '#/ready' }],
  });
  items.push({
    id: 'phone', group: 'before', title: 'Plan your phone and internet',
    detail: 'Set up an eSIM before you fly, or buy a SIM at an operator\'s own store with your passport and visa.',
    links: [{ label: 'Phone and SIM tips', url: '#/ready' }],
  });
  items.push({
    id: 'arrival-plan', group: 'before', title: 'Plan how you get from the airport to your hotel',
    detail: 'A prepaid taxi counter, an app cab at its official pickup point, the airport metro, or a hotel driver who shows ID. Never a stranger who approaches you.',
    due: start, links: [{ label: 'Arrival guide', url: '#/arrive' }],
  });
  items.push({
    id: 'arrival-card', group: 'before', title: 'Fill in the e-Arrival card',
    detail: 'Online, in the ' + ARRIVAL_CARD_HOURS + ' hours before you land. It is not a visa.',
    opens: start ? addDays(start, -3) : undefined, due: start,
    links: [{ label: 'Official e-Arrival card', url: EARRIVAL_URL }],
  });
  items.push({
    id: 'air-suvidha', group: 'before', title: 'Fill in the Air Suvidha health declaration',
    detail: 'Mandatory for all international passengers, up to 24 hours before arrival. Use only the official site; ignore sites that charge for it.',
    opens: start ? addDays(start, -1) : undefined, due: start,
    links: [{ label: 'Official Air Suvidha', url: AIR_SUVIDHA_URL }],
  });

  for (const x of stops) {
    if (x.nights === 0) continue;
    items.push({
      id: 'stay-' + x.id, group: 'stays', dest: x.d.id,
      title: 'Book ' + x.nights + (x.nights === 1 ? ' night' : ' nights') + ' in ' + x.d.name,
      detail: x.arrive && x.depart ? 'Check in ' + fmtDay(x.arrive) + ', check out ' + fmtDay(x.depart) + '.' : 'Pick a start date to see the days.',
      due: x.arrive,
      links: [{ label: 'Stays on Booking.com', url: staysUrl(x.d.name, x.arrive, x.depart) }, { label: 'Stays on the city map', url: '#/d/' + x.d.id }],
    });
  }

  stops.forEach((x, i) => {
    const next = stops[i + 1];
    if (!next) return;
    const leg = legBetween(x.d, next.d);
    const date = x.depart;
    const how = leg.mode === 'flight' ? 'a flight' : leg.mode === 'train' ? 'a train' : 'a car with driver, a bus or a train';
    const links: CheckLink[] = [];
    if (leg.mode === 'flight') links.push({ label: 'Flights', url: flightsBetween(x.d.name, next.d.name, date) });
    links.push({ label: 'Trains (IRCTC)', url: TRAINS_URL });
    if (leg.km < 700) links.push({ label: 'Car with driver', url: CAR_WITH_DRIVER }, { label: 'Buses', url: BUSES_URL });
    const train = leg.mode === 'train';
    items.push({
      id: 'leg-' + x.id, group: 'travel', dest: next.d.id, title: x.d.name + ' → ' + next.d.name + (date ? ' on ' + fmtDay(date) : ''),
      detail: 'About ' + leg.roadKm + ' km. We suggest ' + how + '. Popular trains and flights fill up early in peak season.'
        + (train ? ' Train bookings open ' + TRAIN_BOOKING_DAYS + ' days ahead. As a foreign visitor, look for the Foreign Tourist quota (on IRCTC or at an'
          + ' International Tourist Bureau); online last-minute Tatkal tickets need an Aadhaar number.' : '')
        + (leg.mode === 'road' ? ' Travel by day: avoid the roads at night and in fog.' : ''),
      due: date, opens: train && date ? addDays(date, -TRAIN_BOOKING_DAYS) : undefined, links,
    });
  });

  const notes = stopNotes(trip, find);
  for (const x of stops) {
    const watch = (notes[x.id] || []).filter((n) => n.tone !== 'info').map((n) => n.text);
    items.push({
      id: 'plan-' + x.id, group: 'ready', dest: x.d.id, title: 'Plan your days in ' + x.d.name,
      detail: 'Save the places you want to see, and book a guide or tours if you like.' + (watch.length ? ' Watch out: ' + watch.join(' ') : ''),
      due: x.arrive,
      links: [{ label: 'Famous places on the map', url: '#/d/' + x.d.id + '/map' }, { label: 'Tours and guides', url: toursUrl(x.d.name) }],
    });
  }
  items.push({
    id: 'safety', group: 'ready', title: 'Save India’s emergency numbers',
    detail: '112 for police, fire and ambulance; 1363 tourist helpline; 1091 women in distress; 1930 cyber fraud.',
    links: [{ label: 'Safety page', url: '#/safety' }],
  });
  items.push({
    id: 'share', group: 'ready', title: 'Share your plan with family or a friend',
    detail: 'Send them your route and dates, and check in when you move between cities.', links: [{ label: 'Your route', url: '#/trip' }],
  });
  return items;
}

/** "Overdue", "Due in 3 days", "Due Mon 8 Mar" or "Opens Fri 12 Nov", from today's date. */
export function dueLabel(item: CheckItem, today: string): { text: string; tone: 'late' | 'soon' | 'later' | 'wait' } | null {
  if (item.opens && today < item.opens) return { text: 'Opens ' + fmtDay(item.opens), tone: 'wait' };
  if (!item.due) return null;
  if (item.due < today) return { text: 'Overdue', tone: 'late' };
  const days = Math.round((Date.parse(item.due) - Date.parse(today)) / 86400000);
  if (days <= 14) return { text: days === 0 ? 'Due today' : 'Due in ' + days + (days === 1 ? ' day' : ' days'), tone: 'soon' };
  return { text: 'By ' + fmtDay(item.due), tone: 'later' };
}
