// Complete India tours: a list of ready-made trips across India, and for each one a map of the whole route, the best
// months (from 10 years of weather), a day-by-day plan, and one button to make it your trip.
import { useMemo } from 'react';
import { destination } from '../data/catalog';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { go } from '../app/router';
import { applyTemplate } from '../lib/trip';
import { MON, MONTHS, rating, RATING_LABEL, routeScore } from '../lib/seasons';
import { dayPlans, TOURS, tourById, tourNights, type TourPackage } from '../lib/tours';
import { fmtDay } from '../lib/dates';
import { legNotes } from '../lib/advice';
import { useReveal } from '../lib/motion';
import { Icon } from '../components/Icon';
import { MapView, type MapStop } from '../components/MapView';
import { MiniRoute } from '../components/MiniRoute';
import { NoteList } from '../components/Advice';
import { PageHero } from '../components/PageHero';

const known = (id: string) => !!destination(id);

function bestMonths(t: TourPackage): Array<{ m: number; score: number }> {
  return Array.from({ length: 12 }, (_, i) => ({ m: i + 1, score: routeScore(t, i + 1, destination) }));
}

export function TourCards() {
  return (
    <div className="tour-grid">
      {TOURS.map((t) => {
        const months = bestMonths(t).sort((a, b) => b.score - a.score).slice(0, 3).sort((a, b) => a.m - b.m);
        return (
          <a key={t.id} className="tour-pack" href={'#/tours/' + t.id} data-tour={t.id} data-reveal>
            <MiniRoute stops={t.stops.map(([d]) => d)} />
            <span className="tour-pack-body">
              <strong>{t.name}</strong>
              <span className="muted">{t.weeks} · {tourNights(t)} nights · {t.stops.length} places</span>
              <span className="tour-pack-best"><Icon name="calendar" />Best in {months.map((x) => MON[x.m - 1]).join(', ')}</span>
            </span>
            <Icon name="chevronRight" className="tour-pack-go" />
          </a>
        );
      })}
    </div>
  );
}

export function ToursPage() {
  const root = useReveal<HTMLDivElement>();
  return (
    <div className="page tours" ref={root}>
      <PageHero dest="hampi" kicker="Complete India tours" icon="globe" title="See all of India, or the best of it">
        <p>Ready-made journeys across the country, in an order that makes sense on the map, with a day-by-day plan.
          Make one your trip, change anything you like, then book it step by step.</p>
      </PageHero>
      <TourCards />
      <p className="fine" data-reveal>Ghumo India does not sell tours. Each plan uses Ghumo India's own data: famous places in their suggested order, each city's day of food,
        and the journeys between cities. Book it yourself from the checklist, or show it to a local agent.</p>
    </div>
  );
}

export function TourPage({ id }: { id: string }) {
  const t = tourById(id);
  const { trip, updateTrip } = useStore();
  const toast = useToast();
  const root = useReveal<HTMLDivElement>();
  const plans = useMemo(() => (t ? dayPlans(t, destination, trip.start || undefined) : []), [t, trip.start]);
  if (!t) return <div className="page"><div className="panel"><h2>Tour not found</h2><a className="btn" href="#/tours"><Icon name="back" />All tours</a></div></div>;
  const stops = t.stops.map(([d]) => destination(d)!).filter(Boolean);
  const route: MapStop[] = stops.map((d, i) => ({ lat: d.lat, lon: d.lon, label: i + 1 + '. ' + d.name, n: i + 1 }));
  const months = bestMonths(t);
  const top = [...months].sort((a, b) => b.score - a.score).slice(0, 3).map((x) => x.m);
  const use = () => {
    const before = trip;
    updateTrip((x) => applyTemplate(x, t, known));
    go('#/trip');
    toast('Your trip now follows ' + t.name + '.', before.stops.length ? { label: 'Undo', run: () => updateTrip(() => before) } : undefined);
  };
  let lastDest = '';
  return (
    <div className="page tour-page" ref={root}>
      <PageHero dest={t.stops[0][0]} kicker={<><a className="back-link" href="#/tours"><Icon name="back" />All tours</a> · {t.regions} · {t.weeks}</>}
        icon="globe" title={t.name}>
        <p>{t.blurb}</p>
        <p className="tour-facts"><strong>{tourNights(t)} nights</strong> · {stops.length} places · best in {top.sort((a, b) => a - b).map((m) => MONTHS[m - 1]).join(', ')}</p>
        <div className="hero-actions">
          <button type="button" className="btn btn-primary" id="use-tour" onClick={use}><Icon name="route" />Make this my trip</button>
          <a className="btn" href="#/book"><Icon name="ticket" />How to book it</a>
        </div>
      </PageHero>

      <section className="panel tour-map-panel" aria-label="Route map" data-reveal>
        <div className="tour-map"><MapView id="tour-map" label={'Map of ' + t.name} route={route} fitKey={t.id} /></div>
        <p className="tour-stops-line">{stops.map((d) => d.name).join(' → ')}</p>
      </section>

      <section className="panel" aria-labelledby="tour-when-h" data-reveal>
        <h2 id="tour-when-h"><Icon name="calendar" />When to go</h2>
        <p className="muted">The share of pleasant days along the whole route, month by month (10 years of weather).</p>
        <ol className="tour-months">
          {months.map(({ m, score }) => (
            <li key={m} className={'tm tm-' + rating(score) + (top.includes(m) ? ' is-top' : '')} title={MONTHS[m - 1] + ': ' + score + '% pleasant days, ' + RATING_LABEL[rating(score)].toLowerCase()}>
              <span className="tm-bar"><span className={'tm-fill h' + Math.round(score / 10) * 10} /></span>
              <span className="tm-m">{MON[m - 1]}</span>
              <span className="tm-v">{score}%</span>
            </li>
          ))}
        </ol>
        <p className="fine">Highlights: {t.highlights.join(' · ')}.</p>
      </section>

      <section className="panel" aria-labelledby="tour-days-h" data-reveal>
        <h2 id="tour-days-h"><Icon name="list" />Day by day</h2>
        <p className="muted">{trip.start ? 'With your start date, ' + fmtDay(trip.start) + '.' : 'Add a start date to your trip to see the dates.'} Places follow each city's suggested order.</p>
        <ol className="tour-days" id="tour-days">
          {plans.map((p) => {
            const d = destination(p.dest)!;
            const head = p.dest !== lastDest;
            lastDest = p.dest;
            return (
              <li key={p.day} className={'tour-day' + (head ? ' is-new-city' : '')} data-day={p.day}>
                <p className="tour-day-n"><strong>Day {p.day}</strong>{p.date ? ' · ' + fmtDay(p.date) : ''} · <a href={'#/d/' + d.id}>{d.name}</a></p>
                <ul>
                  {p.parts.map((x, i) => (
                    <li key={i} className={'tp tp-' + x.when.toLowerCase()}>
                      <span className="tp-when">{x.when}</span>
                      <span>{x.text}{x.when === 'Afternoon' && x.text.startsWith('A day of food') && <> · <a href={'#/food/' + d.id}>open it</a></>}</span>
                    </li>
                  ))}
                </ul>
                {head && p.day > 1 && (() => {
                  const i = stops.findIndex((s) => s.id === p.dest);
                  return i > 0 ? <NoteList notes={legNotes(stops[i - 1], stops[i], p.date).filter((n) => n.tone !== 'info')} className="leg-notes" /> : null;
                })()}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="panel next-step" data-reveal>
        <h2><Icon name="ticket" />Like it? Make it yours</h2>
        <p className="muted">Ghumo India copies the route into your trip. Change cities and nights there, then follow the booking checklist: flights, e-Visa, {stops.length} stays and {stops.length - 1} journeys between cities.</p>
        <button type="button" className="btn btn-primary" onClick={use}><Icon name="route" />Make this my trip</button>
      </section>
    </div>
  );
}
