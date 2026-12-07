// The whole trip on one page, to keep: the route, every day, the bookings in order, what to know in each city, saved
// places and emergency numbers. "Download PDF" prints it (the browser offers "Save as PDF"), and the calendar button
// downloads an .ics file. It needs a start date and at least one stop, because everything else hangs off the dates.
import { useEffect } from 'react';
import { destination } from '../data/catalog';
import { useStore } from '../app/store';
import { Icon } from '../components/Icon';
import { buildChecklist, GROUP_TITLES, type CheckItem } from '../lib/checklist';
import { legHours, legNotes, paceCheck, stopNotes, type Note } from '../lib/advice';
import { fmtDate, fmtDay, todayIso } from '../lib/dates';
import { fileName, tripIcs } from '../lib/ics';
import { dayPlans } from '../lib/tours';
import { fmtHours, legBetween, schedule, type Trip } from '../lib/trip';
import { estimate, LEVEL_LABEL, range } from '../lib/costs';
import { seeAt, travellersOf } from '../components/TripChoices';

const MODE = { flight: 'Flight', train: 'Train', road: 'Car with driver' } as const;
const PACE = { relaxed: 'relaxed', balanced: 'balanced', packed: 'packed' } as const;

/** A trip can be downloaded once it has a start date and at least one stop. */
export const tripReady = (t: Trip) => !!t.start && t.stops.length > 0;

function Notes({ notes }: { notes: Note[] }) {
  if (!notes.length) return null;
  return <ul className="doc-notes">{notes.map((n) => <li key={n.id} className={'tone-' + n.tone}>{n.text}</li>)}</ul>;
}

function due(i: CheckItem) {
  if (i.opens && i.due) return 'Opens ' + fmtDay(i.opens) + ' · by ' + fmtDay(i.due);
  if (i.opens) return 'Opens ' + fmtDay(i.opens);
  if (i.due) return 'By ' + fmtDay(i.due);
  return '';
}

export function TripDocPage() {
  const { trip, prefs, checks, saved } = useStore();
  const ready = tripReady(trip);

  // The browser names the PDF after the page title, so it becomes the trip's name while printing.
  useEffect(() => {
    let before = '';
    const on = () => { before = document.title; document.title = trip.name + ' · Ghumo India'; };
    const off = () => { if (before) document.title = before; };
    window.addEventListener('beforeprint', on);
    window.addEventListener('afterprint', off);
    return () => { window.removeEventListener('beforeprint', on); window.removeEventListener('afterprint', off); };
  }, [trip.name]);

  if (!ready) {
    return (
      <div className="page trip-doc">
        <section className="panel doc-empty">
          <h1 className="page-title"><Icon name="download" />Your trip plan</h1>
          <p className="muted">Add a start date and at least one stop. Your complete plan then appears here, ready to download as a PDF
            or add to your calendar.</p>
          <a className="btn btn-primary" href="#/trip"><Icon name="route" />Build my trip</a>
        </section>
      </div>
    );
  }

  const sched = schedule(trip);
  const stops = sched.stops.map((s) => ({ s, d: destination(s.dest)! })).filter((x) => x.d);
  const picks = trip.stops.map((s) => { const d = destination(s.dest); return { see: d ? seeAt(s, d) : s.see, eat: s.eat }; });
  const days = dayPlans({ id: 'trip', name: trip.name, blurb: '', stops: trip.stops.map((s) => [s.dest, s.nights]) }, destination, trip.start, picks);
  const people = travellersOf(trip, prefs.group);
  const cost = estimate(trip, destination, { level: prefs.budget, travellers: people, budget: trip.budget,
    sights: Object.fromEntries(trip.stops.map((s, i) => [s.id, (picks[i].see || []).map((x) => x.name)])) });
  const items = buildChecklist(trip, destination);
  const byStop = stopNotes(trip, destination);
  const pace = paceCheck(trip, destination, prefs.pace);
  const cities = new Set(trip.stops.map((s) => s.dest));
  const keep = saved.filter((p) => cities.has(p.dest));
  const groups = [...new Set(items.map((i) => i.group))];
  const name = (id: string) => destination(id)?.name || id;

  const downloadIcs = () => {
    const url = URL.createObjectURL(new Blob([tripIcs(trip, destination, items)], { type: 'text/calendar;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName(trip.name) + '.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  };

  return (
    <div className="page trip-doc">
      <div className="doc-actions no-print">
        <a className="back-link" href="#/trip"><Icon name="back" />My trip</a>
        <div className="doc-buttons">
          <button type="button" className="btn btn-primary" id="doc-pdf" onClick={() => window.print()}><Icon name="download" />Download PDF</button>
          <button type="button" className="btn" id="doc-ics" onClick={downloadIcs}><Icon name="calendar" />Add to calendar (.ics)</button>
        </div>
        <p className="fine">"Download PDF" opens the print window: choose <strong>Save as PDF</strong> as the printer.</p>
      </div>

      <article className="doc" id="trip-doc" aria-labelledby="doc-title">
        <header className="doc-head">
          <p className="kicker">Ghumo India · trip plan</p>
          <h1 id="doc-title">{trip.name}</h1>
          <p className="doc-sum">{fmtDate(trip.start)} – {fmtDate(sched.end!)} · {sched.nights} {sched.nights === 1 ? 'night' : 'nights'} ·
            {' '}{stops.length} {stops.length === 1 ? 'city' : 'cities'}</p>
          <p className="muted">Travel style: {prefs.group}, {people} {people === 1 ? 'traveller' : 'travellers'}, {LEVEL_LABEL[prefs.budget].toLowerCase()},
            {' '}{PACE[prefs.pace]} pace.{trip.budget ? ' Budget: ' + range(trip.budget, trip.budget) + '.' : ''}</p>
        </header>

        <section aria-labelledby="doc-route-h">
          <h2 id="doc-route-h">The route</h2>
          <table className="doc-route">
            <thead><tr><th scope="col">#</th><th scope="col">City</th><th scope="col">Arrive</th><th scope="col">Leave</th><th scope="col">Nights</th></tr></thead>
            <tbody>
              {stops.map(({ s, d }, i) => {
                const next = stops[i + 1];
                return [
                  <tr key={s.id}><td>{i + 1}</td><td><strong>{d.name}</strong> <span className="muted">{d.state}</span>
                    <br /><span className="doc-stay">Stay: {LEVEL_LABEL[s.stay?.level || prefs.budget].toLowerCase()}{s.stay?.place ? ', ' + s.stay.place.name : ''}</span></td>
                    <td>{fmtDay(s.arrive!)}</td><td>{fmtDay(s.depart!)}</td><td>{s.nights}</td></tr>,
                  next && (
                    <tr key={s.id + '-leg'} className="doc-leg"><td /><td colSpan={4}>
                      → {next.d.name}: {MODE[legBetween(d, next.d).mode].toLowerCase()}, about {fmtHours(Math.round(legHours(d, next.d)))} door to door
                      <Notes notes={legNotes(d, next.d, s.depart)} />
                    </td></tr>
                  ),
                ];
              })}
            </tbody>
          </table>
          <Notes notes={pace} />
        </section>

        <section aria-labelledby="doc-days-h">
          <h2 id="doc-days-h">Day by day</h2>
          <ol className="doc-days">
            {days.map((d) => (
              <li key={d.day}>
                <h3>Day {d.day}{d.date ? ' · ' + fmtDay(d.date) : ''} · {name(d.dest)}</h3>
                <ul>{d.parts.map((p, k) => <li key={k}><strong>{p.when}.</strong> {p.text}</li>)}</ul>
              </li>
            ))}
          </ol>
          <p className="fine">A suggestion, built from each city's famous places in a sensible order. Move things around to suit you.</p>
        </section>

        <section aria-labelledby="doc-cost-h">
          <h2 id="doc-cost-h">Estimated cost</h2>
          <p className="doc-sum">{range(cost.low, cost.high)}{cost.status === 'fits' ? ': within your budget' : cost.status === 'tight' ? ': may go over your budget' : cost.status === 'over' ? ': over your budget' : ''}</p>
          <table className="doc-table doc-cost">
            <tbody>{cost.lines.map((l) => <tr key={l.id}><td>{l.label}</td><td className="cost-amount">{range(l.low, l.high)}</td><td className="muted">{l.basis}{l.src ? ' (' + l.src.label + ')' : ''}</td></tr>)}</tbody>
          </table>
          <p className="fine">Estimates from public sources, not live prices. Not included: {cost.unknown.join('; ')}.</p>
        </section>

        <section aria-labelledby="doc-book-h">
          <h2 id="doc-book-h">Bookings, in order</h2>
          {groups.map((g) => (
            <div key={g} className="doc-group">
              <h3>{GROUP_TITLES[g]}</h3>
              <ul className="doc-checks">
                {items.filter((i) => i.group === g).map((i) => (
                  <li key={i.id} className={checks[i.id] ? 'is-done' : ''}>
                    <span className="doc-box" aria-label={checks[i.id] ? 'Done' : 'To do'}>{checks[i.id] ? '✓' : ''}</span>
                    <span><strong>{i.title}</strong>{due(i) && <span className="doc-due"> · {due(i)}</span>}<br />{i.detail}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="doc-know-h">
          <h2 id="doc-know-h">Know before you go</h2>
          {stops.map(({ s, d }) => (byStop[s.id] || []).length > 0 && (
            <div key={s.id} className="doc-group"><h3>{d.name}</h3><Notes notes={byStop[s.id]} /></div>
          ))}
          <p className="fine">Rules, closures and events were checked against official sources; the Get ready and Safety pages list them.</p>
        </section>

        {keep.length > 0 && (
          <section aria-labelledby="doc-saved-h">
            <h2 id="doc-saved-h">Places you saved</h2>
            {stops.filter(({ d }) => keep.some((p) => p.dest === d.id)).map(({ s, d }) => (
              <div key={s.id} className="doc-group"><h3>{d.name}</h3>
                <ul className="doc-saved">{keep.filter((p) => p.dest === d.id).map((p) => <li key={p.id}>{p.name}{p.sub ? ' · ' + p.sub : ''}</li>)}</ul></div>
            ))}
          </section>
        )}

        <section aria-labelledby="doc-sos-h" className="doc-sos">
          <h2 id="doc-sos-h">In an emergency</h2>
          <ul>
            <li><strong>112</strong>: police, ambulance and fire, anywhere in India.</li>
            <li><strong>1363</strong> (or 1800-11-1363): the tourist helpline, 24 hours, in English, Hindi and 10 other languages.</li>
          </ul>
        </section>

        <footer className="doc-foot">
          Planned with Ghumo India on {fmtDate(todayIso())}. Travel times are estimates: check timetables and official sites before you book.
          Places © OpenStreetMap contributors; tips from Wikivoyage (CC BY-SA).
        </footer>
      </article>
    </div>
  );
}
