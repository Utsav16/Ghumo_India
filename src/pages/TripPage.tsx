// The trip builder: destinations in order, nights at each, dates, travel between them, and saved places.
import { useMemo, useState, type FormEvent } from 'react';
import { destination, destinations } from '../data/catalog';
import type { Destination } from '../data/types';
import { useStore, type Prefs, type SavedPlace } from '../app/store';
import { useToast } from '../app/toasts';
import { useNav } from '../app/nav';
import { fmtDate, fmtDay } from '../lib/dates';
import { BUSES_URL, drivingUrl, flightsUrl, TRAINS_URL } from '../lib/links';
import { addStop, fmtHours, legBetween, MAX_NIGHTS, MAX_STOPS, moveStop, removeStop, rename, schedule, setNights, setStart,
  type Leg, type ScheduledStop } from '../lib/trip';
import { Icon, type IconName } from '../components/Icon';
import { MapView, type MapStop } from '../components/MapView';
import { CatDot } from '../components/PlaceBits';
import { RouteCards } from '../components/RouteCards';
import { TourCards } from './ToursPage';
import { buildChecklist } from '../lib/checklist';
import { legNotes, paceCheck, stopNotes, type Note } from '../lib/advice';
import { NoteList } from '../components/Advice';
import { REGION_TITLES } from './HomePage';
import { bestMonths, concerns, MON, monthOf, rating, RATING_LABEL } from '../lib/seasons';
import { AccountCard } from '../components/AccountCard';
import { tripReady } from './TripDocPage';
import { BudgetPanel, StopChoices } from '../components/TripChoices';
import { PlanWithAi } from '../components/PlanWithAi';

/** Is this a good time to be here? Shown once the trip has dates. */
function StopSeason({ d, arrive }: { d: Destination; arrive?: string }) {
  if (!arrive) return null;
  const month = Number(arrive.slice(5, 7));
  const m = monthOf(d, month);
  if (!m) return null;
  const r = rating(m.score);
  const worries = concerns(m);
  return (
    <span className="stop-season">
      <span className={'rate rate-' + r}>{RATING_LABEL[r]} in {MON[month - 1]}</span>
      {worries.length > 0 && <span className="muted"> · {worries[0]}</span>}
      {(r === 'fair' || r === 'poor') && bestMonths(d.months) && <span className="muted"> · best {bestMonths(d.months)}</span>}
    </span>
  );
}

const MODE_ICON: Record<Leg['mode'], IconName> = { road: 'car', train: 'train', flight: 'plane' };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const OPTS = {
  budget: [['budget', 'Budget'], ['mid', 'Mid-range'], ['comfort', 'Comfort']],
  group: [['solo', 'Solo'], ['couple', 'Couple'], ['friends', 'Friends'], ['family', 'Family']],
  pace: [['relaxed', 'Relaxed'], ['balanced', 'Balanced'], ['packed', 'Packed']],
  interests: [['heritage', 'History & temples'], ['nature', 'Nature & views'], ['food', 'Food'], ['adventure', 'Treks & adventure'],
    ['spiritual', 'Yoga & spiritual'], ['shopping', 'Markets & shopping'], ['photo', 'Photography'], ['quiet', 'Quiet & offbeat']],
} as const;

function nightsText(n: number): string {
  return n === 0 ? 'Day visit' : n === 1 ? '1 night' : n + ' nights';
}

function legText(leg: Leg): string {
  if (leg.mode === 'flight') return leg.km + ' km · about ' + fmtHours(leg.hours.flight!) + ' flying, plus airport time · or ' + fmtHours(leg.hours.train) + ' by train';
  if (leg.mode === 'train') return leg.roadKm + ' km · about ' + fmtHours(leg.hours.train) + ' by train';
  return leg.roadKm + ' km by road · about ' + fmtHours(leg.hours.road) + ' by car or bus';
}

function LegRow({ a, b, date }: { a: Destination; b: Destination; date?: string }) {
  const leg = legBetween(a, b);
  const notes = legNotes(a, b, date);
  return (
    <li className="leg" data-mode={leg.mode}>
      <span className="leg-icon"><Icon name={MODE_ICON[leg.mode]} /></span>
      <div className="leg-text">
        <strong>{a.name} → {b.name}</strong>
        <span className="leg-sum">{legText(leg)}</span>
        <span className="leg-links">
          <a href={TRAINS_URL} target="_blank" rel="noopener noreferrer"><Icon name="train" />Trains</a>
          {leg.km > 300 && <a href={flightsUrl(a.name, b.name, date && fmtDate(date))} target="_blank" rel="noopener noreferrer"><Icon name="plane" />Flights</a>}
          {leg.km < 700 && <a href={BUSES_URL} target="_blank" rel="noopener noreferrer"><Icon name="car" />Buses</a>}
          {leg.km < 700 && <a href={drivingUrl(a, b)} target="_blank" rel="noopener noreferrer"><Icon name="nav" />Road route</a>}
        </span>
        <NoteList notes={notes} className="leg-notes" />
      </div>
    </li>
  );
}

function StopCard({ s, d, last, saved, notes }: { s: ScheduledStop; d: Destination; last: boolean; saved: SavedPlace[]; notes: Note[] }) {
  const { trip, updateTrip } = useStore();
  const { openPlace } = useNav();
  const toast = useToast();
  const when = s.arrive && s.depart
    ? (s.nights === 0 ? fmtDay(s.arrive) : fmtDay(s.arrive) + ' → ' + fmtDay(s.depart))
    : s.nights === 0 ? 'Day ' + s.dayStart : 'Day ' + s.dayStart + ' → Day ' + s.dayEnd;
  return (
    <li className="stop panel" data-dest={d.id} data-stop={s.id}>
      <div className="stop-head">
        <span className="stop-n" aria-hidden="true">{s.index + 1}</span>
        <div className="stop-title">
          <a className="stop-name" href={'#/d/' + d.id}>{d.name}</a>
          <span className="stop-dates">{when}</span>
          <StopSeason d={d} arrive={s.arrive} />
        </div>
        <div className="stop-tools">
          <button type="button" className="icon-btn" aria-label={'Move ' + d.name + ' earlier'} disabled={s.index === 0}
            onClick={() => updateTrip((t) => moveStop(t, s.id, -1))}><Icon name="up" /></button>
          <button type="button" className="icon-btn" aria-label={'Move ' + d.name + ' later'} disabled={last}
            onClick={() => updateTrip((t) => moveStop(t, s.id, 1))}><Icon name="down" /></button>
          <button type="button" className="icon-btn" aria-label={'Remove ' + d.name}
            onClick={() => {
              const before = trip;
              updateTrip((t) => removeStop(t, s.id));
              toast(d.name + ' removed from your trip.', { label: 'Undo', run: () => updateTrip(() => before) });
            }}><Icon name="trash" /></button>
        </div>
      </div>
      <div className="stop-body">
        <div className="stepper" role="group" aria-label={'Nights in ' + d.name}>
          <button type="button" aria-label={'One night fewer in ' + d.name} disabled={s.nights === 0}
            onClick={() => updateTrip((t) => setNights(t, s.id, s.nights - 1))}><Icon name="minus" /></button>
          <output className="nights" aria-live="polite">{nightsText(s.nights)}</output>
          <button type="button" aria-label={'One night more in ' + d.name} disabled={s.nights >= MAX_NIGHTS}
            onClick={() => updateTrip((t) => setNights(t, s.id, s.nights + 1))}><Icon name="plus" /></button>
        </div>
        {saved.length ? (
          <ul className="stop-places" aria-label={'Saved places in ' + d.name}>
            {saved.map((p) => (
              <li key={p.id}>
                <button type="button" className="mini-place" onClick={() => openPlace(p.dest, p.id)}>
                  <CatDot id={p.cat} /><span>{p.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted stop-empty">No saved places yet. <a href={'#/d/' + d.id}>Explore {d.name}</a> and tap the heart on places you like.</p>
        )}
      </div>
      <StopChoices s={s} d={d} />
      <NoteList notes={notes} className="stop-notes" />
    </li>
  );
}

function TravelStyle({ prefs, setPrefs }: { prefs: Prefs; setPrefs: (p: Prefs) => void }) {
  const radio = (name: 'budget' | 'group' | 'pace') => (
    <div className="opts" role="radiogroup">
      {OPTS[name].map(([v, l]) => (
        <label className="opt" key={v}>
          <input type="radio" name={name} value={v} checked={prefs[name] === v} onChange={() => setPrefs({ ...prefs, [name]: v })} />
          <span>{l}</span>
        </label>
      ))}
    </div>
  );
  return (
    <details className="panel style-panel">
      <summary><Icon name="sparkle" />Your travel style <span className="muted">· the AI planner will use this</span></summary>
      <div className="field">
        <label className="legend" htmlFor="month">When are you going?</label>
        <select id="month" value={prefs.month} onChange={(e) => setPrefs({ ...prefs, month: e.target.value })}>
          <option value="">Not sure yet</option>
          {MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
        </select>
      </div>
      <fieldset><legend>Budget</legend>{radio('budget')}</fieldset>
      <fieldset><legend>Travelling as</legend>{radio('group')}</fieldset>
      <fieldset>
        <legend>You enjoy</legend>
        <div className="opts">
          {OPTS.interests.map(([v, l]) => (
            <label className="opt" key={v}>
              <input type="checkbox" name="interests" value={v} checked={prefs.interests.includes(v)}
                onChange={(e) => setPrefs({ ...prefs, interests: e.target.checked ? [...prefs.interests, v] : prefs.interests.filter((x) => x !== v) })} />
              <span>{l}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset><legend>Pace</legend>{radio('pace')}</fieldset>
    </details>
  );
}

export function TripPage() {
  const { trip, updateTrip, saved, prefs, setPrefs, checks } = useStore();
  const toast = useToast();
  const [pick, setPick] = useState('');
  const sched = useMemo(() => schedule(trip), [trip]);
  const notesByStop = useMemo(() => stopNotes(trip, destination), [trip]);
  const pace = useMemo(() => paceCheck(trip, destination, prefs.pace), [trip, prefs.pace]);
  const dests = destinations();
  const regions = window.GHUMO_INDEX ? window.GHUMO_INDEX.regions : [];
  const route = useMemo<MapStop[]>(() => sched.stops.map((s) => {
    const d = destination(s.dest)!;
    return { lat: d.lat, lon: d.lon, label: s.index + 1 + '. ' + d.name, n: s.index + 1 };
  }), [sched]);
  const routeKey = trip.stops.map((s) => s.dest).join('>');
  const inTrip = new Set(trip.stops.map((s) => s.dest));
  const savedElsewhere = saved.filter((p) => !inTrip.has(p.dest));

  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!pick) return;
    if (trip.stops.length >= MAX_STOPS) { toast('A trip can have up to ' + MAX_STOPS + ' stops.'); return; }
    updateTrip((t) => addStop(t, pick));
    toast(destination(pick)!.name + ' added to your trip.');
    setPick('');
  };

  const summary = !trip.stops.length ? 'Add your first destination, or start from a popular route.'
    : sched.nights + (sched.nights === 1 ? ' night' : ' nights') + ' · ' + trip.stops.length + (trip.stops.length === 1 ? ' destination' : ' destinations')
      + (trip.start && sched.end ? ' · ' + fmtDate(trip.start) + ' – ' + fmtDate(sched.end) : ' · pick a start date to see your dates');

  return (
    <div className="page trip-page">
      <PlanWithAi />
      <section className="panel trip-head" aria-label="Trip">
        <label className="trip-name">
          <span className="sr-only">Trip name</span>
          <input id="trip-name" value={trip.name} maxLength={80} onChange={(e) => updateTrip((t) => rename(t, e.target.value))}
            onBlur={(e) => { if (!e.target.value.trim()) updateTrip((t) => rename(t, 'My India trip')); }} />
        </label>
        <div className="trip-meta">
          <label className="date-field">
            <Icon name="calendar" /><span>Start date</span>
            <input id="trip-start" type="date" value={trip.start} onChange={(e) => updateTrip((t) => setStart(t, e.target.value))} />
          </label>
          <p className="trip-total" id="trip-total" aria-live="polite">{summary}</p>
        </div>
        {trip.stops.length > 0 && (() => {
          const list = buildChecklist(trip, destination);
          const left = list.filter((i) => !checks[i.id]).length;
          return (
            <div className="trip-next">
              <a className="btn btn-primary" href="#/book" id="to-book"><Icon name="ticket" />Book everything</a>
              {tripReady(trip)
                ? <a className="btn" href="#/trip/plan" id="to-doc"><Icon name="download" />Download my trip</a>
                : <span className="btn is-disabled" id="to-doc" aria-disabled="true"><Icon name="download" />Download my trip
                  <span className="sr-only"> (add a start date first)</span></span>}
              <span className="muted">{!trip.start && 'Add a start date to download your complete plan. '}{left ? left + ' of ' + list.length + ' things left to book or sort out, in order, with due dates.' : 'Everything is booked. Have a great trip!'}</span>
            </div>
          );
        })()}
      </section>

      {trip.stops.length > 0 && <BudgetPanel />}

      <AccountCard />

      {trip.stops.length > 1 && (
        <section className="panel pace-panel" aria-labelledby="pace-h" id="pace">
          <h2 id="pace-h"><Icon name="clock" />Pace check</h2>
          {pace.length ? <NoteList notes={pace} /> : (
            <p className="muted pace-ok"><Icon name="check" />A comfortable pace: about {(sched.nights / trip.stops.length).toFixed(1).replace('.0', '')} nights per city.
              Change "Pace" in your travel style if you like it faster or slower.</p>
          )}
        </section>
      )}

      {trip.stops.length > 0 && (
        <div className="trip-grid">
          <ol className="trip-stops" aria-label="Your route">
            {sched.stops.map((s, i) => {
              const d = destination(s.dest)!;
              const next = sched.stops[i + 1];
              return [
                <StopCard key={s.id} s={s} d={d} last={i === sched.stops.length - 1} saved={saved.filter((p) => p.dest === s.dest)} notes={notesByStop[s.id] || []} />,
                next ? <LegRow key={s.id + '-leg'} a={d} b={destination(next.dest)!} date={s.depart} /> : null,
              ];
            })}
          </ol>
          <div className="trip-side">
            <div className="panel trip-map-panel">
              <MapView id="trip-map" label="Map of your route" route={route} fitKey={routeKey} />
            </div>
            <p className="fine">Travel times are rough estimates from distance. Check timetables before you book.</p>
          </div>
        </div>
      )}

      <form className="panel add-stop" onSubmit={add}>
        <label className="legend" htmlFor="add-dest">{trip.stops.length ? 'Add another destination' : 'Add a destination'}</label>
        <div className="add-row">
          <select id="add-dest" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">Choose a destination…</option>
            {regions.map((r) => (
              <optgroup key={r} label={REGION_TITLES[r]}>
                {dests.filter((d) => d.region === r).map((d) => <option key={d.id} value={d.id}>{d.name}{inTrip.has(d.id) ? ' (in your trip)' : ''}</option>)}
              </optgroup>
            ))}
          </select>
          <button type="submit" className="btn btn-primary" disabled={!pick}><Icon name="plus" />Add</button>
        </div>
      </form>

      {savedElsewhere.length > 0 && (
        <section className="panel" aria-labelledby="elsewhere-h">
          <h2 id="elsewhere-h"><Icon name="heart" />Saved in other destinations</h2>
          <ul className="rows">
            {[...new Set(savedElsewhere.map((p) => p.dest))].map((did) => {
              const d = destination(did)!;
              const n = savedElsewhere.filter((p) => p.dest === did).length;
              return (
                <li className="row" key={did}>
                  <span className="card-text"><span className="card-name">{d.name}</span><span className="card-sub">{n} saved {n === 1 ? 'place' : 'places'}</span></span>
                  <button type="button" className="btn btn-sm" onClick={() => updateTrip((t) => addStop(t, did))}><Icon name="plus" />Add to trip</button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section aria-labelledby="tours-h">
        <h2 id="tours-h" className="section-title">Complete India tours</h2>
        <TourCards />
      </section>

      <section aria-labelledby="tpl-h">
        <h2 id="tpl-h" className="section-title">{trip.stops.length ? 'Or start again from a popular route' : 'Start from a popular route'}</h2>
        <RouteCards />
      </section>

      <TravelStyle prefs={prefs} setPrefs={setPrefs} />

      <section className="panel soon-panel" aria-labelledby="ai-h">
        <h2 id="ai-h"><Icon name="sparkle" />Plan each day with AI <span className="tag">Next</span></h2>
        <p className="muted">The AI planner will turn your route, saved places and travel style into a day-by-day plan, using only real places from Ghumo India's data, and explain each choice.</p>
      </section>
    </div>
  );
}
