// "Plan it for me": the traveller writes their trip in a sentence, and it becomes the trip below, ready to customise.
// Signed in, the AI planner reads it (Gemini, through the Supabase function); otherwise, or if the AI can't be
// reached, simple built-in rules do. Either way the result is the normal trip, with every assumption listed.
import { useState, type FormEvent } from 'react';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { destination, destinations } from '../data/catalog';
import { useAuth } from '../backend/auth';
import { askPlanner } from '../backend/ai';
import { todayIso } from '../lib/dates';
import { parseRequest, tripFromRequest, type PlanRequest } from '../lib/intent';
import { Icon } from './Icon';

const known = (id: string) => !!destination(id);
const EXAMPLE = 'Hey, I want to plan a trip to Goa for 7 days and my budget is around 30k';

export function PlanWithAi() {
  const { trip, updateTrip, prefs, setPrefs } = useStore();
  const auth = useAuth();
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ req: PlanRequest; notes: string[]; why?: string; left?: number | null } | null>(null);
  const [error, setError] = useState('');
  const useAi = auth.available && !!auth.user;

  const apply = (req: PlanRequest, why?: string, left?: number | null) => {
    const before = { trip, prefs };
    const next = tripFromRequest(req, prefs, destination);
    updateTrip(() => next.trip);
    setPrefs(next.prefs);
    setResult({ req, notes: [...req.notes, ...next.notes], why, left });
    toast('Your ' + next.trip.name.replace(/ trip$/, '') + ' trip is ready. Customise it below.',
      before.trip.stops.length ? { label: 'Undo', run: () => { updateTrip(() => before.trip); setPrefs(before.prefs); setResult(null); } } : undefined);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 5 || busy) return;
    setError('');
    setResult(null);
    const rules = () => parseRequest(t, destinations(), todayIso());
    if (!useAi) {
      const req = rules();
      if (req) apply(req);
      else setError('Name a city or state Ghumo India covers, for example Goa, Jaipur or Kerala.');
      return;
    }
    setBusy(true);
    try {
      const a = await askPlanner(t, known);
      if (a.ok) apply(a.req, undefined, a.left);
      else {
        const req = rules();
        if (req) apply(req, a.error);
        else setError(a.error);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel ai-plan" aria-labelledby="ai-plan-h">
      <h2 id="ai-plan-h"><Icon name="sparkle" />Plan it for me</h2>
      <p className="muted">Write your trip in a sentence: where, how long, your budget, who's going. It becomes the trip below, with stays,
        places, food and prices you can change.</p>
      <form onSubmit={submit} className="ai-form">
        <label className="sr-only" htmlFor="ai-text">Your trip in a sentence</label>
        <textarea id="ai-text" rows={2} maxLength={600} value={text} placeholder={EXAMPLE} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <button type="submit" className="btn btn-primary" id="ai-go" disabled={busy || text.trim().length < 5}>
          <Icon name="sparkle" />{busy ? 'Planning…' : 'Plan my trip'}</button>
      </form>
      {!text && <button type="button" className="link-btn" onClick={() => setText(EXAMPLE)}>Try the example</button>}
      {error && <p className="warn" role="alert">{error}</p>}
      {result && (
        <div className="ai-result" id="ai-result" aria-live="polite">
          <p className="ai-by"><strong>{result.req.source === 'ai' ? 'Planned by the AI planner.' : 'Planned with Ghumo India\'s built-in rules.'}</strong>
            {result.why && <> {result.why}</>}
            {result.left !== undefined && result.left !== null && <> {result.left} AI plans left today.</>}</p>
          {result.notes.length > 0 && <ul className="ai-notes">{result.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>}
          {result.req.unsupported.length > 0 && (
            <p className="warn">Not in Ghumo India yet: {result.req.unsupported.join(', ')}. The plan uses places it covers.</p>
          )}
          <p className="fine">Next: open <strong>Stay, places and food</strong> on each city to customise it, and check the <a href="#budget">budget and prices</a>.</p>
        </div>
      )}
      <p className="fine">
        {useAi ? <>The AI planner sends your sentence to Google's Gemini. On its free plan, Google may use it to improve its products, so leave out
          names, phone numbers and other personal details. 5 AI plans a day. <a href="privacy.html">Privacy</a></>
          : auth.available ? <>Signed out, Ghumo India reads your sentence with its built-in rules, on this device. <a href="#/account">Sign in</a> for the AI planner.</>
          : <>Ghumo India reads your sentence with its built-in rules, on this device.</>}
      </p>
    </section>
  );
}
