// "Plan it for me": the traveller writes their trip in a sentence, and it becomes the complete trip: the route and
// nights, a start date, a stay in each city, the places to see, places to eat for the dinners, every day, and the
// estimated cost against their budget. Signed in, the AI planner reads the sentence (Gemini, through the Supabase
// function); otherwise, or if the AI can't be reached, simple built-in rules do. Everything stays open to change.
import { useState, type FormEvent } from 'react';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { destination, destinations } from '../data/catalog';
import { useAuth } from '../backend/auth';
import { askPlanner } from '../backend/ai';
import { completeTrip } from '../lib/complete';
import { estimate, LEVEL_LABEL, range, travellersOf } from '../lib/costs';
import { fmtDate, fmtDay, todayIso } from '../lib/dates';
import { parseRequest, tripFromRequest, type PlanRequest } from '../lib/intent';
import { seeAt } from '../lib/picks';
import { dayPlans } from '../lib/tours';
import { schedule } from '../lib/trip';
import { Icon } from './Icon';

const known = (id: string) => !!destination(id);
const EXAMPLE = 'Hey, I want to plan a trip to Goa for 7 days and my budget is around 30k';

/** The whole trip at a glance, right under the box: what it costs, where you stay, what you see and eat, and every day. */
function TripPreview() {
  const { trip, prefs } = useStore();
  const sched = schedule(trip);
  if (!trip.stops.length) return null;
  const people = travellersOf(trip, prefs.group);
  const picks = trip.stops.map((s) => { const d = destination(s.dest); return { see: d ? seeAt(s, d) : s.see, eat: s.eat }; });
  const cost = estimate(trip, destination, { level: prefs.budget, travellers: people, budget: trip.budget,
    sights: Object.fromEntries(trip.stops.map((s, i) => [s.id, (picks[i].see || []).map((x) => x.name)])) });
  const days = dayPlans({ id: 'trip', name: trip.name, blurb: '', stops: trip.stops.map((s) => [s.dest, s.nights]) }, destination, trip.start, picks);
  const status = cost.status === 'fits' ? 'within your budget' : cost.status === 'tight' ? 'may go over your budget' : cost.status === 'over' ? 'over your budget' : '';
  return (
    <div className="ai-trip" id="ai-trip">
      <h3>{trip.name}</h3>
      <p className="ai-trip-sum">
        {trip.start && sched.end ? fmtDate(trip.start) + ' – ' + fmtDate(sched.end) + ' · ' : ''}{sched.nights} {sched.nights === 1 ? 'night' : 'nights'}
        {' · '}{people} {people === 1 ? 'traveller' : 'travellers'} · {LEVEL_LABEL[prefs.budget].toLowerCase()}
      </p>
      <p className={'budget-total' + (cost.status ? ' is-' + cost.status : '')} id="ai-trip-cost">
        Estimated cost: <strong>{range(cost.low, cost.high)}</strong>{status && <> · {status}{cost.budget ? ' of ' + range(cost.budget, cost.budget) : ''}</>}
      </p>
      <ol className="ai-cities">
        {sched.stops.map((s, i) => {
          const d = destination(s.dest);
          if (!d) return null;
          const see = picks[i].see || [];
          return (
            <li key={s.id} className="ai-city">
              <p className="ai-city-name"><strong>{d.name}</strong> · {s.nights} {s.nights === 1 ? 'night' : 'nights'}{s.arrive ? ' from ' + fmtDay(s.arrive) : ''}</p>
              <p><Icon name="bed" /><span><strong>Stay:</strong> {s.stay?.place ? s.stay.place.name : 'choose a place'} ({LEVEL_LABEL[s.stay?.level || prefs.budget].toLowerCase()})</span></p>
              {see.length > 0 && <p><Icon name="temple" /><span><strong>See:</strong> {see.slice(0, 6).map((x) => x.name).join(', ')}{see.length > 6 ? ' and ' + (see.length - 6) + ' more' : ''}</span></p>}
              {s.eat && s.eat.length > 0 && <p><Icon name="food" /><span><strong>Dinners at:</strong> {s.eat.map((x) => x.name).join(', ')}</span></p>}
            </li>
          );
        })}
      </ol>
      <details className="ai-days">
        <summary>Every day ({days.length})</summary>
        <ol>
          {days.map((d) => (
            <li key={d.day}><strong>Day {d.day}{d.date ? ' · ' + fmtDay(d.date) : ''}</strong>
              <ul>{d.parts.map((p, k) => <li key={k}>{p.when}: {p.text}</li>)}</ul></li>
          ))}
        </ol>
      </details>
      <div className="ai-trip-actions">
        <a className="btn btn-primary" href="#/trip/plan" id="ai-download"><Icon name="download" />Download this trip</a>
        <button type="button" className="btn" onClick={() => document.querySelector('.stop .stop-choices')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}>
          <Icon name="sparkle" />Change stays, places and food</button>
      </div>
    </div>
  );
}

export function PlanWithAi() {
  const { trip, updateTrip, prefs, setPrefs } = useStore();
  const auth = useAuth();
  const toast = useToast();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState('');
  const [result, setResult] = useState<{ req: PlanRequest; notes: string[]; why?: string; left?: number | null } | null>(null);
  const [error, setError] = useState('');
  const useAi = auth.available && !!auth.user;

  const apply = async (req: PlanRequest, why?: string, left?: number | null) => {
    setBusy('Building your trip…');
    const before = { trip, prefs };
    const next = tripFromRequest(req, prefs, destination);
    const full = await completeTrip(next.trip, next.prefs.budget, destination, todayIso(), req.month);
    updateTrip(() => full.trip);
    setPrefs(next.prefs);
    setResult({ req, notes: [...req.notes, ...next.notes, ...full.notes], why, left });
    toast('Your ' + full.trip.name.replace(/ trip$/, '') + ' trip is ready.',
      before.trip.stops.length ? { label: 'Undo', run: () => { updateTrip(() => before.trip); setPrefs(before.prefs); setResult(null); } } : undefined);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const t = text.trim();
    if (t.length < 5 || busy) return;
    setError('');
    setResult(null);
    const rules = () => parseRequest(t, destinations(), todayIso());
    try {
      if (!useAi) {
        const req = rules();
        if (req) await apply(req);
        else setError('Name a city or state Ghumo India covers, for example Goa, Jaipur or Kerala.');
        return;
      }
      setBusy('Reading your trip…');
      const a = await askPlanner(t, known);
      if (a.ok) await apply(a.req, undefined, a.left);
      else {
        const req = rules();
        if (req) await apply(req, a.error);
        else setError(a.error);
      }
    } finally {
      setBusy('');
    }
  };

  return (
    <section className="panel ai-plan" aria-labelledby="ai-plan-h">
      <h2 id="ai-plan-h"><Icon name="sparkle" />Plan it for me</h2>
      <p className="muted">Write your trip in a sentence: where, how long, your budget, who's going. You get the complete trip: dates, a stay in
        each city, places to see, places to eat, every day and the cost. Change anything after.</p>
      <form onSubmit={submit} className="ai-form">
        <label className="sr-only" htmlFor="ai-text">Your trip in a sentence</label>
        <textarea id="ai-text" rows={2} maxLength={600} value={text} placeholder={EXAMPLE} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }} />
        <button type="submit" className="btn btn-primary" id="ai-go" disabled={!!busy || text.trim().length < 5}>
          <Icon name="sparkle" />{busy || 'Plan my trip'}</button>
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
          <TripPreview />
        </div>
      )}
      <p className="fine">
        {useAi ? <>The AI planner sends your sentence to Google's Gemini. On its free plan, Google may use it to improve its products, so leave out
          names, phone numbers and other personal details. 5 AI plans a day. <a href="privacy.html">Privacy</a></>
          : auth.available ? <>Signed out, Ghumo India reads your sentence with its built-in rules, on this device.
            {' '}<button type="button" className="link-btn" onClick={() => auth.open('signin')}>Sign in</button> for the AI planner.</>
          : <>Ghumo India reads your sentence with its built-in rules, on this device.</>}
      </p>
    </section>
  );
}
