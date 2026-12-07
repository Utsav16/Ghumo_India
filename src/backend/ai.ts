// Asking the AI planner (the Supabase function "plan-trip", which calls Gemini). Signed-in travellers only; the answer
// is checked by cleanPlanRequest before it is used.
import { FunctionsHttpError } from '@supabase/supabase-js';
import { destinations } from '../data/catalog';
import { todayIso } from '../lib/dates';
import { cleanPlanRequest, type PlanRequest } from '../lib/intent';
import { supabase } from './client';

export type AiAnswer = { ok: true; req: PlanRequest; left: number | null } | { ok: false; error: string };

export async function askPlanner(text: string, known: (dest: string) => boolean): Promise<AiAnswer> {
  const sb = supabase();
  if (!sb) return { ok: false, error: 'The AI planner is not connected in this copy of Ghumo India.' };
  const list = destinations().map((d) => ({ id: d.id, name: d.name, state: d.state, region: d.region }));
  const { data, error } = await sb.functions.invoke('plan-trip', { body: { text: text.slice(0, 600), today: todayIso(), destinations: list } });
  if (error) {
    let message = 'The AI planner could not be reached.';
    if (error instanceof FunctionsHttpError) {
      const body = await error.context.json().catch(() => null) as { error?: unknown } | null;
      if (body && typeof body.error === 'string') message = body.error;
      else if (error.context.status === 401) message = 'Sign in again to use the AI planner.';
    }
    return { ok: false, error: message.slice(0, 200) };
  }
  const req = cleanPlanRequest((data as { plan?: unknown } | null)?.plan, known, 'ai');
  if (!req) return { ok: false, error: 'The AI planner did not find a trip in that. Try naming a city, for example Goa or Jaipur.' };
  const left = (data as { left?: unknown }).left;
  return { ok: true, req, left: typeof left === 'number' ? left : null };
}
