// What to eat when: meal times, seasons and festivals, and which dishes suit each stop of a day of food.
import type { Dish, FoodSlot, Meal } from '../data/types';
import { MON } from './seasons';

export const MEAL_LABEL: Record<Meal, string> = {
  breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Afternoon snack', dinner: 'Dinner', sweet: 'Something sweet', drink: 'To drink',
};
export const MEAL_ORDER: Meal[] = ['breakfast', 'lunch', 'snack', 'dinner', 'sweet', 'drink'];

/** Usual times in India (dinner is late). Suggestions, not rules. */
export const SLOT: Record<FoodSlot, { label: string; time: string }> = {
  breakfast: { label: 'Breakfast', time: 'about 8–10 am' },
  lunch: { label: 'Lunch', time: 'about 1–3 pm' },
  snack: { label: 'Afternoon snack', time: 'about 4–6 pm' },
  dinner: { label: 'Dinner', time: 'about 8–10 pm' },
};

/** Dishes to try at a stop of the day: the slot's own meal first, then sweets and drinks for the snack stop. */
export function dishesFor(slot: FoodSlot, dishes: Dish[], month: number): Dish[] {
  const meals: Meal[] = slot === 'snack' ? ['snack', 'sweet', 'drink'] : slot === 'dinner' ? ['dinner', 'sweet'] : [slot];
  return dishes.filter((d) => meals.includes(d.meal) && (!d.months || d.months.includes(month))).slice(0, 3);
}

/** "Nov–Feb", "Jul–Aug", "Dec": the months a dish is in season. */
export function monthsLabel(months: number[]): string {
  if (!months.length) return '';
  if (months.length === 1) return MON[months[0] - 1];
  // a run of months, possibly wrapping past December
  let start = 0;
  for (let i = 0; i < months.length; i++) {
    const prev = months[(i - 1 + months.length) % months.length];
    if ((prev % 12) + 1 !== months[i]) { start = i; break; }
  }
  const run = [...months.slice(start), ...months.slice(0, start)];
  const contiguous = run.every((m, i) => i === 0 || (run[i - 1] % 12) + 1 === m);
  return contiguous ? MON[run[0] - 1] + '–' + MON[run[run.length - 1] - 1] : months.map((m) => MON[m - 1]).join(', ');
}

export function inSeason(d: Dish, month: number): boolean {
  return !!d.months && d.months.includes(month);
}

/** In-season dishes first, then in meal order; out-of-season ones last. */
export function sortDishes(dishes: Dish[], month: number): Dish[] {
  const rank = (d: Dish) => (inSeason(d, month) ? 0 : d.months ? 2 : 1) * 10 + MEAL_ORDER.indexOf(d.meal);
  return [...dishes].sort((a, b) => rank(a) - rank(b));
}
