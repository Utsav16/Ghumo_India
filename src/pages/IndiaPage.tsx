// India at a glance: the country in numbers, a satellite fly-over of every destination with its history and
// highlights, and the seasons of the whole country in one picture.
import { useEffect, useMemo, useRef, useState } from 'react';
import { destinations } from '../data/catalog';
import type { Destination, RegionId } from '../data/types';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { useNav } from '../app/nav';
import { addStop } from '../lib/trip';
import { bestMonths } from '../lib/seasons';
import { Icon } from '../components/Icon';
import { FlyoverMap, type FlyoverHandle } from '../components/FlyoverMap';
import { SeasonHeatmap } from '../components/SeasonHeatmap';
import { currentMonth, REGION_TITLES } from './HomePage';
import { picked, type FlyPick } from '../lib/flyover';

const STAY_MS = 9000; // time at each destination while the fly-over plays (after the flight)
const FLIGHT_MS = 3400;

/** "Classic 15", then each region: one row of buttons above a map or chart. */
export function PickBar({ pick, onPick, regions, label, id }: { pick: FlyPick; onPick: (p: FlyPick) => void; regions: RegionId[]; label: string; id: string }) {
  return (
    <div className="seg pick-bar" role="group" aria-label={label} id={id}>
      <button type="button" aria-pressed={pick === 'classic'} data-pick="classic" onClick={() => onPick('classic')}>Classic 15</button>
      {regions.map((r) => (
        <button key={r} type="button" aria-pressed={pick === r} data-pick={r} onClick={() => onPick(r)}>{r}</button>
      ))}
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return <div className="stat"><span className="stat-n">{n.toLocaleString('en-IN')}</span><span className="stat-label">{label}</span></div>;
}

function TourCard({ d, step, total, onSpot }: { d: Destination; step: number; total: number; onSpot: (lat: number, lon: number) => void }) {
  const { trip, updateTrip } = useStore();
  const toast = useToast();
  const { openPlace } = useNav();
  const [more, setMore] = useState(false);
  const inTrip = trip.stops.some((s) => s.dest === d.id);
  const paras = d.history ? d.history.text.split('\n\n') : [];
  useEffect(() => setMore(false), [d.id]);
  return (
    <article className="tour-card" aria-live="polite" data-dest={d.id}>
      <span className="tour-step">{step} of {total}</span>
      <h2 className="tour-name">{d.name} {d.local && <span className="local" lang={d.lang}>{d.local}</span>}</h2>
      <p className="tour-meta">{d.state}{bestMonths(d.months) ? ' · best ' + bestMonths(d.months) : ''}</p>
      {paras.length > 0 && (
        <div className="tour-history">
          <h3>{d.history!.kind === 'history' ? 'History' : 'About'}</h3>
          <p>{paras[0]}</p>
          {more && paras.slice(1).map((p, i) => <p key={i}>{p}</p>)}
          {paras.length > 1 && !more && <button type="button" className="link-btn" onClick={() => setMore(true)}>Read more</button>}
          <p className="fine">From <a href={d.history!.url} target="_blank" rel="noopener noreferrer">Wikipedia: {d.history!.title}</a> (CC BY-SA 4.0), shortened.</p>
        </div>
      )}
      {d.highlights && d.highlights.length > 0 && (
        <div className="tour-spots">
          <h3>Highlights</h3>
          <ul>
            {d.highlights.slice(0, 6).map((h) => (
              <li key={h.id}>
                <button type="button" className="chip" onClick={() => onSpot(h.lat, h.lon)}>{h.name}</button>
                <button type="button" className="icon-btn" aria-label={'Details of ' + h.name} onClick={() => openPlace(d.id, h.id)}><Icon name="chevronRight" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="tour-actions">
        <a className="btn btn-sm btn-primary" href={'#/d/' + d.id}><Icon name="compass" />Explore {d.name}</a>
        <button type="button" className="btn btn-sm" disabled={inTrip}
          onClick={() => { updateTrip((t) => addStop(t, d.id)); toast(d.name + ' is in your trip now.'); }}>
          <Icon name={inTrip ? 'check' : 'plus'} />{inTrip ? 'In your trip' : 'Add to trip'}</button>
      </div>
    </article>
  );
}

export function IndiaPage() {
  const all = destinations();
  const regions = window.GHUMO_INDEX ? window.GHUMO_INDEX.regions : [];
  const [pick, setPick] = useState<FlyPick>('classic');
  const [heatPick, setHeatPick] = useState<FlyPick>('classic');
  const order = useMemo(() => picked(pick, all), [pick, all]);
  const heatRows = useMemo(() => picked(heatPick, all), [heatPick, all]);
  const map = useRef<FlyoverHandle>(null);
  const [step, setStep] = useState<number | null>(null); // index in the tour, or null for all of India
  const [playing, setPlaying] = useState(false);
  const [satellite, setSatellite] = useState(true);
  const now = currentMonth();
  const sum = (f: (d: Destination) => number) => all.reduce((n, d) => n + f(d), 0);

  // Fly to the current stop; while playing, move on after a while, and come back to all of India at the end.
  useEffect(() => {
    if (step === null) map.current?.overview();
    else map.current?.flyTo(order[step]);
  }, [step]);
  useEffect(() => {
    if (!playing) return;
    const t = window.setTimeout(() => {
      if (step === null) setStep(0);
      else if (step < order.length - 1) setStep(step + 1);
      else { setPlaying(false); setStep(null); }
    }, step === null ? 600 : FLIGHT_MS + STAY_MS);
    return () => clearTimeout(t);
  }, [playing, step, order.length]);

  const go = (i: number | null) => { setPlaying(false); setStep(i); };
  // Another region: stop, and show all of it.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    map.current?.overview();
  }, [pick]);
  const choose = (p: FlyPick) => { if (p !== pick) { setPlaying(false); setStep(null); setPick(p); } };
  const current = step === null ? null : order[step];

  return (
    <div className="page india">
      <section className="india-head">
        <h1 className="page-title"><Icon name="india" />India at a glance</h1>
        <p>Fly over the country, from the Himalayan foothills to the Kerala backwaters. Every stop has its history, its highlights and its best time to visit.</p>
      </section>

      <section className="panel fly" aria-labelledby="fly-h">
        <div className="fly-bar">
          <h2 id="fly-h"><Icon name="plane" />Fly over India</h2>
          <div className="fly-controls">
            <button type="button" className="btn btn-sm btn-primary" id="fly-play" onClick={() => setPlaying(!playing)}>
              <Icon name={playing ? 'pause' : 'play'} />{playing ? 'Pause' : step === null ? 'Start the fly-over' : 'Continue'}</button>
            <button type="button" className="icon-btn" aria-label="Previous destination" disabled={step === null || step === 0} onClick={() => go(step === null ? 0 : step - 1)}><Icon name="back" /></button>
            <button type="button" className="icon-btn" aria-label="Next destination" disabled={step === order.length - 1} onClick={() => go(step === null ? 0 : step + 1)}><Icon name="chevronRight" /></button>
            <button type="button" className="btn btn-sm" onClick={() => go(null)} disabled={step === null}>{pick === 'classic' ? 'All of India' : 'All of ' + REGION_TITLES[pick]}</button>
            <div className="seg" role="group" aria-label="Map style">
              <button type="button" aria-pressed={satellite} onClick={() => setSatellite(true)}>Satellite</button>
              <button type="button" aria-pressed={!satellite} onClick={() => setSatellite(false)}>Map</button>
            </div>
          </div>
        </div>
        <PickBar pick={pick} onPick={choose} regions={regions} label="Fly over" id="fly-pick" />
        <div className="fly-body">
          <div className="fly-map-box">
            <FlyoverMap ref={map} dests={order} active={current ? current.id : null} satellite={satellite}
              onPick={(id) => go(order.findIndex((d) => d.id === id))} />
          </div>
          {current ? (
            <TourCard d={current} step={step! + 1} total={order.length} onSpot={(lat, lon) => { setPlaying(false); map.current?.flyToPoint(lat, lon, 15); }} />
          ) : (
            <div className="tour-card tour-intro">
              <h2 className="tour-name">{pick === 'classic' ? '15 classic destinations' : REGION_TITLES[pick] + ': ' + order.length + ' destinations'}</h2>
              <p className="muted">Press <strong>Start the fly-over</strong> to glide from place to place, or tap a destination on the map.</p>
              <ul className="tour-list">
                {order.map((d, i) => <li key={d.id}><button type="button" className="link-btn" onClick={() => go(i)}>{d.name}</button><span className="muted"> {d.state}</span></li>)}
              </ul>
            </div>
          )}
        </div>
      </section>

      <section className="stats" aria-label="Ghumo India in numbers">
        <Stat n={all.length} label="destinations" />
        <Stat n={sum((d) => d.counts.nature + d.counts.heritage + d.counts.sight)} label="places to see" />
        <Stat n={sum((d) => d.counts.eat)} label="places to eat" />
        <Stat n={sum((d) => d.counts.stay)} label="places to stay" />
        <Stat n={sum((d) => d.help.medical + d.help.police)} label="hospitals and police" />
      </section>

      <section className="panel" aria-labelledby="heat-h">
        <h2 id="heat-h"><Icon name="calendar" />When is India at its best?</h2>
        <p className="muted">The share of pleasant days in each month: dry, with a high of 35°C or less that feels like 18 to 37°C (2015–2024). The outlined column is this month.</p>
        <PickBar pick={heatPick} onPick={setHeatPick} regions={regions} label="Destinations in the chart" id="heat-pick" />
        <SeasonHeatmap dests={heatRows} regions={regions} now={now} />
      </section>

      <p className="fine">
        Satellite images: EOxCloudless by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2020), CC BY-NC-SA 4.0, for non-commercial use.
        History from Wikipedia (CC BY-SA 4.0). Weather by Open-Meteo.com. Places © OpenStreetMap contributors.
      </p>
    </div>
  );
}
