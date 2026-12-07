// Customising the trip: for each stop, where to stay (a price level and a place), the places to see and the places to
// eat; for the whole trip, your budget, how many travel and the estimated cost. The day plan, the price estimate and
// the trip download all follow these choices.
import { useState } from 'react';
import { useStore } from '../app/store';
import { useNav } from '../app/nav';
import { destination } from '../data/catalog';
import type { Destination } from '../data/types';
import { useDestination } from '../data/useDestination';
import { staysUrl } from '../lib/checklist';
import { estimate, LEVEL_LABEL, range, STAY, travellersOf, type Level } from '../lib/costs';
import { LEVELS, MAX_EAT, MAX_SEE, MAX_TRAVELLERS, schedule, setBudget, setStop, type Choice, type ScheduledStop } from '../lib/trip';
import { Icon } from './Icon';

/** How many famous places the day plan fits in for a number of nights: 2 on the day you arrive, then 5 a day. */
export const seeCapacity = (nights: number) => (nights <= 0 ? 2 : 2 + (nights - 1) * 5);

/** The city's famous places in their suggested order, then the rest of its highlights. */
export function highlightsInOrder(d: Destination): Choice[] {
  const hs = d.highlights || [];
  const walk = (d.walk?.ids || []).map((id) => hs.find((h) => h.id === id)).filter((h): h is NonNullable<typeof h> => !!h);
  return [...walk, ...hs.filter((h) => !walk.includes(h))].map((h) => ({ id: h.id, name: h.name }));
}

/** The places to see at a stop: your own list, or the suggestion. */
export function seeAt(stop: { see?: Choice[]; nights: number }, d: Destination): Choice[] {
  return stop.see || highlightsInOrder(d).slice(0, seeCapacity(stop.nights));
}

export { travellersOf };

function ChoicesBody({ s, d, level }: { s: ScheduledStop; d: Destination; level: Level }) {
  const { updateTrip } = useStore();
  const { openPlace } = useNav();
  const ds = useDestination(d.id);
  const all = highlightsInOrder(d);
  const see = seeAt(s, d);
  const order = (list: Choice[]) => [...list].sort((a, b) => all.findIndex((x) => x.id === a.id) - all.findIndex((x) => x.id === b.id));
  const toggleSee = (c: Choice) => updateTrip((t) => setStop(t, s.id, {
    see: order(see.some((x) => x.id === c.id) ? see.filter((x) => x.id !== c.id) : [...see, c]).slice(0, MAX_SEE) }));
  const eat = s.eat || [];
  const toggleEat = (c: Choice) => updateTrip((t) => setStop(t, s.id, {
    eat: (eat.some((x) => x.id === c.id) ? eat.filter((x) => x.id !== c.id) : [...eat, c]).slice(0, MAX_EAT) }));
  const places = ds.data?.places || [];
  const stays = places.filter((p) => p.cat === 'stay').sort((a, b) => a.km - b.km).slice(0, 8);
  const wv = new Set(ds.data?.food?.wv || []);
  const eats = (ds.data?.food?.best || []).map((id) => places.find((p) => p.id === id)).filter((p): p is NonNullable<typeof p> => !!p).slice(0, 10);
  const setStay = (place?: Choice) => updateTrip((t) => setStop(t, s.id, { stay: { ...(s.stay?.level ? { level: s.stay.level } : {}), ...(place ? { place } : {}) } }));

  return (
    <div className="choices">
      <fieldset className="choice-group">
        <legend><Icon name="bed" />Where to stay</legend>
        <div className="choice-levels" role="radiogroup" aria-label={'Price level in ' + d.name}>
          {LEVELS.map((l) => (
            <label key={l} className={'level' + (level === l ? ' is-on' : '')}>
              <input type="radio" name={'level-' + s.id} value={l} checked={level === l}
                onChange={() => updateTrip((t) => setStop(t, s.id, { stay: { ...s.stay, level: l } }))} />
              <span>{LEVEL_LABEL[l]}</span><span className="fine">{range(STAY[l].low, STAY[l].high)} a night</span>
            </label>
          ))}
        </div>
        {ds.status === 'loading' && <p className="fine">Loading places to stay…</p>}
        {stays.length > 0 && (
          <ul className="choice-list" aria-label={'Places to stay in ' + d.name}>
            <li><label><input type="radio" name={'stay-' + s.id} checked={!s.stay?.place} onChange={() => setStay()} /><span>Decide later</span></label></li>
            {stays.map((p) => (
              <li key={p.id}><label><input type="radio" name={'stay-' + s.id} checked={s.stay?.place?.id === p.id} onChange={() => setStay({ id: p.id, name: p.name })} />
                <span>{p.name}</span><span className="fine">{p.sub}{p.km ? ' · ' + p.km.toFixed(1) + ' km from the centre' : ''}</span></label>
                <button type="button" className="link-btn" onClick={() => openPlace(d.id, p.id)}>Details</button></li>
            ))}
          </ul>
        )}
        <a className="fine" href={staysUrl(s.stay?.place?.name ? s.stay.place.name + ', ' + d.name : d.name, s.arrive, s.depart)} target="_blank" rel="noopener noreferrer">
          Today's prices{s.arrive ? ' for your dates' : ''} on Booking.com</a>
      </fieldset>

      <fieldset className="choice-group">
        <legend><Icon name="temple" />Places to see</legend>
        <ul className="choice-list">
          {all.map((h) => (
            <li key={h.id}><label><input type="checkbox" checked={see.some((x) => x.id === h.id)} onChange={() => toggleSee(h)}
              disabled={!see.some((x) => x.id === h.id) && see.length >= MAX_SEE} /><span>{h.name}</span></label></li>
          ))}
        </ul>
        <p className="fine">{s.see ? <>Your own list, in a sensible order. <button type="button" className="link-btn" onClick={() => updateTrip((t) => setStop(t, s.id, { see: undefined }))}>
          Back to the suggestion</button></> : 'Suggested: the famous places that fit your nights, in a good order. Tick or untick to choose your own.'}</p>
      </fieldset>

      <fieldset className="choice-group">
        <legend><Icon name="food" />Places to eat</legend>
        {ds.status === 'loading' && <p className="fine">Loading places to eat…</p>}
        {eats.length > 0 && (
          <ul className="choice-list">
            {eats.map((p) => (
              <li key={p.id}><label><input type="checkbox" checked={eat.some((x) => x.id === p.id)} onChange={() => toggleEat({ id: p.id, name: p.name })}
                disabled={!eat.some((x) => x.id === p.id) && eat.length >= MAX_EAT} />
                <span>{p.name}</span><span className="fine">{p.sub}{wv.has(p.id) ? ' · the travel guide recommends it' : ''}</span></label></li>
            ))}
          </ul>
        )}
        <p className="fine">Ticked places become your dinners in the day plan. <a href={'#/food/' + d.id}>All food in {d.name}</a></p>
      </fieldset>
    </div>
  );
}

/** One stop's choices, folded away until you open them (the city's data loads then). */
export function StopChoices({ s, d }: { s: ScheduledStop; d: Destination }) {
  const { prefs } = useStore();
  const [open, setOpen] = useState(false);
  const level = s.stay?.level || prefs.budget;
  const see = seeAt(s, d).length;
  const summary = LEVEL_LABEL[level] + ' stay' + (s.stay?.place ? ' at ' + s.stay.place.name : '') + ' · ' + see + (see === 1 ? ' place' : ' places') + ' to see'
    + (s.eat?.length ? ' · ' + s.eat.length + ' to eat' : '');
  return (
    <details className="stop-choices" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary><span className="choices-title"><Icon name="sparkle" />Stay, places and food</span><span className="muted choices-sum">{summary}</span></summary>
      {open && <ChoicesBody s={s} d={d} level={level} />}
    </details>
  );
}

const STATUS_TEXT = {
  fits: 'fits your budget',
  tight: 'may go over your budget at the top end',
  over: 'is over your budget: choose a cheaper stay, fewer nights, or buses instead of taxis',
} as const;

/** The trip's budget, its travellers and the estimated cost, line by line, each with its source. */
export function BudgetPanel() {
  const { trip, updateTrip, prefs, setPrefs } = useStore();
  const people = travellersOf(trip, prefs.group);
  const sights = Object.fromEntries(schedule(trip).stops.map((s) => {
    const d = destination(s.dest);
    return [s.id, d ? seeAt(s, d).map((x) => x.name) : []];
  }));
  const e = estimate(trip, destination, { level: prefs.budget, travellers: people, budget: trip.budget, sights });
  return (
    <section className="panel budget-panel" id="budget" aria-labelledby="budget-h">
      <h2 id="budget-h"><Icon name="ticket" />Budget and prices</h2>
      <div className="budget-inputs">
        <label className="field"><span className="legend">Your budget for the trip (₹)</span>
          <input id="trip-budget" type="number" inputMode="numeric" min={0} step={1000} placeholder="For example 30000" value={trip.budget || ''}
            onChange={(ev) => updateTrip((t) => setBudget(t, Number(ev.target.value) || undefined, t.travellers))} /></label>
        <label className="field"><span className="legend">Travellers</span>
          <input id="trip-people" type="number" inputMode="numeric" min={1} max={MAX_TRAVELLERS} value={people}
            onChange={(ev) => updateTrip((t) => setBudget(t, t.budget, Number(ev.target.value) || undefined))} /></label>
        <label className="field"><span className="legend">Travel style</span>
          <select id="trip-level" value={prefs.budget} onChange={(ev) => setPrefs({ ...prefs, budget: ev.target.value as Level })}>
            {LEVELS.map((l) => <option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}
          </select></label>
      </div>
      {e.lines.length > 0 && (
        <>
          <p className={'budget-total' + (e.status ? ' is-' + e.status : '')} id="budget-total" aria-live="polite">
            Estimate: <strong>{range(e.low, e.high)}</strong>
            {e.status && <> · {STATUS_TEXT[e.status]} of {range(e.budget!, e.budget!)}</>}
          </p>
          <table className="cost-table">
            <tbody>
              {e.lines.map((l) => (
                <tr key={l.id}><th scope="row">{l.label}</th><td className="cost-amount">{range(l.low, l.high)}</td>
                  <td className="fine">{l.basis}{l.src && <> · <a href={l.src.url} target="_blank" rel="noopener noreferrer">{l.src.label}</a></>}</td></tr>
              ))}
            </tbody>
          </table>
          <p className="fine">Estimates from the public sources linked, not live prices: check before you book. Not included: {e.unknown.join('; ')}.</p>
        </>
      )}
    </section>
  );
}
