// Complete India tours: ready-made trips across regions, and a day-by-day plan worked out from each city's famous
// places (in their suggested order), its day of food and its dishes, and the journeys between cities.
import type { Destination } from '../data/types';
import { legBetween, fmtHours, type RouteTemplate } from './trip';
import { addDays } from './dates';
import { legHours } from './advice';

export interface TourPackage extends RouteTemplate {
  weeks: string;
  regions: string;
  highlights: string[];
}

export const TOURS: TourPackage[] = [
  { id: 'full-india', name: 'Full India: all 15 destinations', weeks: 'About 5½ weeks', regions: 'North, west and south',
    blurb: 'Every Ghumo India destination in one journey: Delhi and the Himalayan foothills, Rajasthan\'s forts, the Ganges, Mumbai, Goa\'s beaches, the Deccan ruins, the coffee hills and Kerala\'s backwaters.',
    highlights: ['Taj Mahal at sunrise', 'Aarti on the Ganges', 'Rajasthan\'s forts and lakes', 'Goa and Gokarna beaches', 'Hampi\'s ruins', 'Kerala backwaters'],
    stops: [['delhi', 2], ['rishikesh', 3], ['agra', 2], ['jaipur', 3], ['jodhpur', 2], ['udaipur', 3], ['varanasi', 3], ['mumbai', 3], ['goa', 4], ['gokarna', 2],
      ['hampi', 2], ['chikmagalur', 2], ['coorg', 2], ['kochi', 3], ['alleppey', 2]] },
  { id: 'classic-india', name: 'Classic India in 3 weeks', weeks: '3 weeks', regions: 'North, west and south',
    blurb: 'The first-timer\'s India: the Golden Triangle, lake-side Udaipur, Mumbai, Goa\'s beaches and Kerala\'s backwaters.',
    highlights: ['Old Delhi', 'Taj Mahal', 'Jaipur\'s forts', 'Udaipur\'s lakes', 'Goa beaches', 'A houseboat in Alleppey'],
    stops: [['delhi', 3], ['agra', 1], ['jaipur', 3], ['udaipur', 3], ['mumbai', 2], ['goa', 4], ['kochi', 2], ['alleppey', 2]] },
  { id: 'north-india', name: 'North India in 2 weeks', weeks: '2 weeks', regions: 'North',
    blurb: 'Mughal monuments, the holy city of Varanasi and Rajasthan\'s pink, blue and lake cities.',
    highlights: ['Varanasi\'s ghats', 'Taj Mahal', 'Amber Fort', 'Mehrangarh', 'Udaipur at sunset'],
    stops: [['delhi', 2], ['varanasi', 2], ['agra', 1], ['jaipur', 3], ['jodhpur', 2], ['udaipur', 3]] },
  { id: 'south-india', name: 'South India in 2 weeks', weeks: '2 weeks', regions: 'West and south',
    blurb: 'Beaches, ruins, coffee hills and backwaters, from Goa down to Kerala.',
    highlights: ['Goa and Om Beach', 'Hampi\'s boulders and temples', 'Coffee estates', 'Kodava food in Coorg', 'Alleppey backwaters'],
    stops: [['goa', 4], ['gokarna', 2], ['hampi', 2], ['chikmagalur', 2], ['coorg', 2], ['kochi', 2], ['alleppey', 2]] },
];

export function tourById(id: string): TourPackage | undefined {
  return TOURS.find((t) => t.id === id);
}

export interface DayPart { when: 'Travel' | 'Morning' | 'Afternoon' | 'Evening'; text: string; dest?: string; ids?: string[] }
export interface DayPlan { day: number; date?: string; dest: string; parts: DayPart[] }

const MODE_TEXT = { flight: 'a flight', train: 'a train', road: 'a car with driver' } as const;

/**
 * A day-by-day plan: on arrival days the journey first, then the city's famous places in their suggested order (two
 * or three at a time), one afternoon for its day of food, and every evening a dish to try. The last day is the flight home.
 */
export function dayPlans(tour: RouteTemplate, find: (id: string) => Destination | undefined, start?: string): DayPlan[] {
  const stops = tour.stops.map(([id, nights]) => ({ d: find(id), nights })).filter((x): x is { d: Destination; nights: number } => !!x.d);
  const plans: DayPlan[] = [];
  let day = 1;
  stops.forEach(({ d, nights }, i) => {
    const prev = i ? stops[i - 1].d : undefined;
    const walk = (d.walk?.ids || []).map((id) => d.highlights?.find((h) => h.id === id)).filter((h): h is NonNullable<typeof h> => !!h);
    const dinners = (d.food?.dishes || []).filter((x) => x.meal === 'dinner' || x.meal === 'lunch');
    let w = 0, foodDay = false, dinner = 0;
    const sights = (n: number): DayPart | null => {
      const chunk = walk.slice(w, w + n);
      w += chunk.length;
      return chunk.length ? { when: 'Morning', text: chunk.map((h) => h.name).join(', '), dest: d.id, ids: chunk.map((h) => h.id) } : null;
    };
    const evening = (): DayPart => {
      const dish = dinners.length ? dinners[dinner++ % dinners.length] : undefined;
      return { when: 'Evening', dest: d.id, text: dish ? 'Dinner: try ' + dish.name.toLowerCase().replace(/^./, (c) => c.toUpperCase()) : 'Dinner near your stay' };
    };
    for (let k = 0; k < Math.max(1, nights); k++, day++) {
      const parts: DayPart[] = [];
      if (k === 0 && prev) {
        const leg = legBetween(prev, d);
        parts.push({ when: 'Travel', text: prev.name + ' → ' + d.name + ': ' + MODE_TEXT[leg.mode] + ', about ' + fmtHours(Math.round(legHours(prev, d))) + ' door to door' });
      } else if (k === 0) {
        parts.push({ when: 'Travel', text: 'Arrive in ' + d.name + '. Rest, and keep the first day light.' });
      }
      const morning = k === 0 ? null : sights(3);
      if (morning) parts.push(morning);
      const after = sights(k === 0 ? 2 : 2);
      if (after) parts.push({ ...after, when: 'Afternoon' });
      else if (!foodDay && d.food) { parts.push({ when: 'Afternoon', dest: d.id, text: 'A day of food in ' + d.name + ': follow the food route' }); foodDay = true; }
      else if (k > 0) parts.push({ when: 'Afternoon', dest: d.id, text: 'Free time: markets, a rest, or a trip out of town' });
      parts.push(evening());
      plans.push({ day, date: start ? addDays(start, day - 1) : undefined, dest: d.id, parts });
    }
    if (nights === 0) day--;
  });
  const last = stops[stops.length - 1];
  if (last) plans.push({ day, date: start ? addDays(start, day - 1) : undefined, dest: last.d.id, parts: [{ when: 'Travel', text: 'Fly home from ' + last.d.name + ', or stay longer' }] });
  return plans;
}

export function tourNights(t: RouteTemplate): number {
  return t.stops.reduce((n, [, x]) => n + x, 0);
}
