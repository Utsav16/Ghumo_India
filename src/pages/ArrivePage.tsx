// "Arrive safely": the last 72 hours before landing, then from the plane to the hotel, step by step, with what touts
// say at airports and stations and what to do. Tailored to the first city of the trip.
import { destination } from '../data/catalog';
import { useStore } from '../app/store';
import { ARRIVAL_STEPS, CITY, CHECKED, SCAMS } from '../data/advice';
import { addDays, fmtDay } from '../lib/dates';
import { useReveal } from '../lib/motion';
import { Icon } from '../components/Icon';
import { ScamCards, TipList } from '../components/Advice';
import { PageHero } from '../components/PageHero';

const TICK: Record<string, { id: string; label: string }> = {
  'Fill in the e-Arrival card': { id: 'arrival-card', label: 'Done' },
  'Fill in the Air Suvidha health declaration': { id: 'air-suvidha', label: 'Done' },
  'Get to your hotel safely': { id: 'arrival-plan', label: 'My airport-to-hotel plan is ready' },
};

export function ArrivePage() {
  const { trip, checks, setCheck } = useStore();
  const root = useReveal<HTMLDivElement>();
  const first = trip.stops[0] ? destination(trip.stops[0].dest) : undefined;
  const when = (label: string) => {
    if (!trip.start) return label;
    if (label.startsWith('72')) return label + ' · from ' + fmtDay(addDays(trip.start, -3));
    if (label.startsWith('24')) return label + ' · on ' + fmtDay(addDays(trip.start, -1));
    return label + ' · ' + fmtDay(trip.start);
  };
  const city = first ? CITY[first.id] : undefined;
  const touts = SCAMS.filter((s) => ['hotel', 'office', 'meter', 'train'].includes(s.id));

  return (
    <div className="page arrive" ref={root}>
      <PageHero dest="mumbai" kicker="Arrive safely" icon="plane" title="From the plane to your hotel">
        <p>Two online forms before you fly, then each step after landing, in order. Most problems for new arrivals come from touts and taxis:
          decide how you will get to your hotel before you land.</p>
      </PageHero>

      <ol className="arrive-steps">
        {ARRIVAL_STEPS.map((st, i) => {
          const tick = TICK[st.title];
          return (
            <li key={st.title} className={'arrive-step' + (tick && checks[tick.id] ? ' is-done' : '')} data-reveal data-arrive={tick ? tick.id : 'step-' + i}>
              <span className="arrive-n" aria-hidden="true">{tick && checks[tick.id] ? <Icon name="check" /> : i + 1}</span>
              <div className="arrive-body">
                <p className="arrive-when">{when(st.when)}</p>
                <h2>{st.title}</h2>
                <TipList tips={st.tips} />
                {tick && (
                  <label className="switch tick"><input type="checkbox" checked={!!checks[tick.id]} onChange={(e) => setCheck(tick.id, e.target.checked)} />
                    <span>{tick.label}</span></label>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {first && (
        <section className="panel" aria-labelledby="first-h" data-reveal id="first-city">
          <h2 id="first-h"><Icon name="pin" />Arriving in {first.name}</h2>
          {city?.arrive?.length ? <TipList tips={city.arrive} /> : (
            <p className="muted">Ghumo India has no airport notes for {first.name} yet. See “Getting in” in the traveller tips on the <a href={'#/d/' + first.id}>{first.name} page</a>.</p>
          )}
          {city?.around?.length ? <TipList tips={city.around} /> : null}
        </section>
      )}

      <section className="panel" aria-labelledby="touts-h" data-reveal>
        <h2 id="touts-h"><Icon name="shield" />What touts say at airports and stations</h2>
        <ScamCards scams={touts} />
      </section>

      <section className="panel" aria-labelledby="night-h" data-reveal>
        <h2 id="night-h"><Icon name="clock" />Landing late at night</h2>
        <ul className="tip-list">
          <li>Book your first night before you fly, and ask the hotel for a pickup or the exact address in the local script.</li>
          <li>Use the prepaid taxi counter or an app cab; never a driver who approaches you. Share the trip with someone at home.</li>
          <li>Keep your first day light: rest, eat somewhere simple, and get used to the noise and heat.</li>
        </ul>
        <p className="fine">Checked {CHECKED}. Rules change: check the official sites linked above before you travel.</p>
      </section>

      <section className="panel next-step" data-reveal>
        <h2><Icon name="shield" />Next: travel safely</h2>
        <p className="muted">Scams to know, emergency numbers, the nearest hospitals and police, and what to do if something goes wrong.</p>
        <a className="btn btn-primary" href="#/safety"><Icon name="shield" />Safety and help</a>
      </section>
    </div>
  );
}
