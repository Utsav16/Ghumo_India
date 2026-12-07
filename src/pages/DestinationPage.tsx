// One destination: about, traveller tips, and every place as a list or a map.
import { useEffect, useMemo, useState } from 'react';
import { CATS, cat as catMeta } from '../data/catalog';
import type { Destination, Highlight, Place, Tips } from '../data/types';
import { useDestination } from '../data/useDestination';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { takePendingFocus, useNav } from '../app/nav';
import { go } from '../app/router';
import { filterPlaces, isSee, type CatFilter } from '../lib/filter';
import { fmtKm, km, placeDetail } from '../lib/geo';
import { fmtDate } from '../lib/dates';
import { youtubeSearchUrl } from '../lib/links';
import { addStop } from '../lib/trip';
import { Icon, type IconName } from '../components/Icon';
import { MapView, MAX_POINTS, type MapPoint, type MapWalkStop } from '../components/MapView';
import { PlaceLabel, SaveButton, VegBadge } from '../components/PlaceBits';
import { WhenToGo } from '../components/WhenToGo';
import { ServicesPanel } from '../components/ServicesPanel';
import { CityGuide } from '../components/CityGuide';

const PAGE = 60;
const NONE: Place[] = [];

function TipsPanel({ tips }: { tips: Tips }) {
  return (
    <section className="tips" aria-labelledby="tips-h">
      <h2 id="tips-h"><Icon name="info" />Traveller tips</h2>
      {tips.sections.map((s) => (
        <details key={s.id} className="tip" data-tip={s.id}>
          <summary>{s.title}</summary>
          <div className="tip-body">
            {s.blocks.map((b, i) => (b.h ? <h3 key={i}>{b.h}</h3> : <p key={i}>{b.p}</p>))}
          </div>
        </details>
      ))}
      <p className="fine">
        Shortened from <a href={tips.url} target="_blank" rel="noopener noreferrer">Wikivoyage: {tips.title}</a> (CC BY-SA 4.0)
        {tips.revised ? ', last edited ' + fmtDate(tips.revised) : ''}.
      </p>
    </section>
  );
}

/** The famous places in a suggested order (nearest next, from the one closest to the centre), as on the map. */
function WalkPanel({ d, walk, onPick, onMap }: { d: Destination; walk: Highlight[]; onPick: (id: string) => void; onMap: () => void }) {
  return (
    <section className="walk" aria-labelledby="walk-h" id="walk">
      <h2 id="walk-h"><Icon name="route" />Famous places, in order</h2>
      <p className="muted">A suggested order for {d.name}'s best-known sights: {walk.length} stops, about {fmtKm(d.walk!.km)} in straight lines.
        Follow the arrows on the map.</p>
      <ol className="walk-list">
        {walk.map((h, i) => (
          <li key={h.id}>
            <button type="button" className="walk-stop" data-walk={i + 1} onClick={() => onPick(h.id)}>
              <span className="walk-n" aria-hidden="true">{i + 1}</span>
              <span className="card-text">
                <span className="card-name">{h.name}</span>
                <span className="card-sub">{i ? fmtKm(km(walk[i - 1].lat, walk[i - 1].lon, h.lat, h.lon)) + ' from ' + walk[i - 1].name : 'Start here'}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="btn btn-sm to-map" onClick={onMap}><Icon name="map" />See the route on the map</button>
    </section>
  );
}

function Chip({ on, icon, label, n, id, onPick }: { on: boolean; icon: IconName; label: string; n: number; id: CatFilter; onPick: (c: CatFilter) => void }) {
  return (
    <button type="button" className="chip" data-cat={id} aria-pressed={on} onClick={() => onPick(id)}>
      <Icon name={icon} />{label} <span className="n">{n}</span>
    </button>
  );
}

export function DestinationPage({ d, mode }: { d: Destination; mode: 'list' | 'map' }) {
  const st = useDestination(d.id);
  const { trip, updateTrip, setLastDest } = useStore();
  const toast = useToast();
  const { openPlace } = useNav();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<CatFilter>('see');
  const [limit, setLimit] = useState(PAGE);
  const [focusId] = useState(takePendingFocus);
  const [selected, setSelected] = useState<string | null>(focusId);
  const [showWalk, setShowWalk] = useState(true);
  // The map opens on the suggested route through the famous places (unless it was asked to show one place).
  const [view, setView] = useState<'route' | 'all'>(() => (!focusId && d.walk && d.walk.ids.length > 1 ? 'route' : 'all'));
  const [fitN, setFitN] = useState(0); // asking again re-fits the map
  const showRoute = () => { setShowWalk(true); setView('route'); setFitN((n) => n + 1); };

  useEffect(() => setLastDest(d.id), [d.id, setLastDest]);
  const places = st.data ? st.data.places : NONE;
  const focus = focusId ? places.find((p) => p.id === focusId) : undefined;
  useEffect(() => {
    if (focus) setCat(isSee(focus) ? 'see' : focus.cat);  // make sure the place is in the list being shown
  }, [focus]);
  const { list, counts } = useMemo(() => filterPlaces(places, q, cat), [places, q, cat]);
  const points = useMemo<MapPoint[]>(
    () => list.slice(0, MAX_POINTS).map((p) => ({ id: p.id, lat: p.lat, lon: p.lon, color: catMeta(p.cat).color, label: p.name })),
    [list],
  );
  const hub = useMemo(() => ({ lat: d.lat, lon: d.lon, label: d.hub }), [d]);
  const walk = useMemo(() => (d.walk?.ids || []).map((id) => (d.highlights || []).find((h) => h.id === id)).filter((h): h is Highlight => !!h), [d]);
  const walkStops = useMemo<MapWalkStop[]>(() => walk.map((h, i) => ({ id: h.id, lat: h.lat, lon: h.lon, label: i + 1 + '. ' + h.name })), [walk]);
  useEffect(() => {
    if (selected && !list.some((p) => p.id === selected)) setSelected(null);
  }, [list, selected]);

  const inTrip = trip.stops.some((s) => s.dest === d.id);
  const addToTrip = () => {
    if (inTrip) { go('#/trip'); return; }
    updateTrip((t) => addStop(t, d.id));
    toast(d.name + ' is in your trip now.', { label: 'View trip', run: () => go('#/trip') });
  };
  const pick = (c: CatFilter) => { setCat(c); setLimit(PAGE); };
  // A numbered route pin can be a place the current filter hides: then open its details instead of selecting it.
  const pickOnMap = (id: string | null) => { if (id && !list.some((p) => p.id === id)) openPlace(d.id, id); else setSelected(id); };
  const sel = selected ? places.find((p) => p.id === selected) : undefined;
  const noun = cat === 'see' ? { one: 'place to see', many: 'places to see' } : catMeta(cat);
  const shown = list.slice(0, limit);

  return (
    <div className="ex" data-mode={mode}>
      <div className="ex-side">
        <header className={'ex-hero' + (d.photo ? ' has-photo' : '')}>
          {d.photo && <img className="ex-hero-img" src={d.photo.src} alt="" decoding="async" />}
          <a className="back-link" href="#/"><Icon name="back" />All destinations</a>
          <h1>{d.name} {d.local && <span className="local" lang={d.lang}>{d.local}</span>}</h1>
          <p className="ex-state">{d.state}{d.aka ? ' · also called ' + d.aka : ''}</p>
          <p className="ex-blurb">{d.blurb}</p>
          <div className="ex-actions">
            <button type="button" className={'btn btn-sm add-trip' + (inTrip ? ' is-in' : ' btn-primary')} onClick={addToTrip}>
              <Icon name={inTrip ? 'check' : 'plus'} />{inTrip ? 'In your trip' : 'Add to trip'}
            </button>
            <a className="btn btn-sm" href={youtubeSearchUrl(d.name, d.name)} target="_blank" rel="noopener noreferrer"><Icon name="video" />Travel videos</a>
            <a className="btn btn-sm" href={'#/food/' + d.id} id="to-food"><Icon name="food" />Food</a>
          </div>
          {d.photo && <p className="ex-hero-credit">Photo: <a href={d.photo.page} target="_blank" rel="noopener noreferrer">{d.photo.author}</a>, {d.photo.license}</p>}
        </header>
        {walk.length > 1 && (
          <WalkPanel d={d} walk={walk} onPick={(id) => { setSelected(id); openPlace(d.id, id); }}
            onMap={() => { showRoute(); go('#/d/' + d.id + '/map'); }} />
        )}
        <CityGuide d={d} />
        <WhenToGo d={d} />
        {st.data && st.data.tips && <TipsPanel tips={st.data.tips} />}
        {st.data && <ServicesPanel d={d} services={st.data.services || []} />}
        <div className="ex-filters">
          <label className="search">
            <Icon name="search" /><span className="sr-only">Search places</span>
            <input id="ex-q" type="search" value={q} placeholder={'Search places in ' + d.name} autoComplete="off" enterKeyHint="search"
              onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} />
          </label>
          <div className="chips" role="group" aria-label="Filter by category">
            <Chip id="see" on={cat === 'see'} icon="compass" label="To see" n={counts.see} onPick={pick} />
            <button type="button" className="chip chip-soon"
              onClick={() => toast('Hidden-gem scores are the next build step: they will surface quiet, high-quality places.')}>
              <Icon name="sparkle" />Hidden gems <span className="soon">Soon</span>
            </button>
            {CATS.map((c) => <Chip key={c.id} id={c.id} on={cat === c.id} icon={c.icon} label={c.label} n={counts[c.id]} onPick={pick} />)}
          </div>
          <div className="ex-bar">
            <span className="ex-count" aria-live="polite">
              {st.status === 'ready' ? list.length + ' ' + (list.length === 1 ? noun.one : noun.many) + ' · nearest first' : st.status === 'error' ? '' : 'Loading places…'}
            </span>
            <div className="seg seg-mode" role="group" aria-label="Show as">
              <button type="button" data-mode="list" aria-pressed={mode === 'list'} onClick={() => go('#/d/' + d.id)}><Icon name="list" />List</button>
              <button type="button" data-mode="map" aria-pressed={mode === 'map'} onClick={() => go('#/d/' + d.id + '/map')}><Icon name="pin" />Map</button>
            </div>
          </div>
        </div>
        <div className="ex-list" id="ex-list">
          {st.status === 'error' && <div className="empty"><p>Could not load the places: {st.error}</p></div>}
          {st.status === 'ready' && !list.length && (
            <div className="empty"><Icon name="search" /><p>Nothing matches “{q}” here.</p>
              <button type="button" className="btn" onClick={() => setQ('')}>Clear search</button></div>
          )}
          {shown.map((p) => (
            <article key={p.id} className={'place-card' + (selected === p.id ? ' is-selected' : '')} data-id={p.id} data-cat={p.cat} data-dest={p.dest}>
              <button type="button" className="card-main" onClick={() => { setSelected(p.id); openPlace(d.id, p.id); }}>
                <PlaceLabel p={p} detail={placeDetail(p, d.hub)} />
                <VegBadge veg={p.info.veg} />
              </button>
              <SaveButton place={p} variant="icon" />
            </article>
          ))}
          {list.length > shown.length && (
            <button type="button" className="btn more" onClick={() => setLimit(limit + PAGE)}>Show {Math.min(PAGE, list.length - shown.length)} more</button>
          )}
        </div>
      </div>
      <div className="ex-map">
        <MapView id="map" label={'Map of places in ' + d.name} points={points} hub={hub} fitKey={[d.id, st.status, view, fitN].join(':')}
          walk={showWalk && walk.length > 1 ? walkStops : undefined} zoomTo={view === 'route' && showWalk ? 'walk' : undefined}
          focus={view === 'route' ? undefined : focus} selected={selected} onSelect={pickOnMap} />
        {walk.length > 1 && (
          <div className="walk-legend" id="walk-legend">
            <span className={'walk-swatch' + (showWalk ? '' : ' is-off')} aria-hidden="true" />
            <span className="walk-legend-text"><strong>Suggested order</strong><span className="hide-sm"> · {walk.length} famous places</span> · {fmtKm(d.walk!.km)}</span>
            {view === 'route' && showWalk
              ? <button type="button" className="btn btn-sm" id="walk-zoom" onClick={() => { setView('all'); setFitN((n) => n + 1); }}><Icon name="map" />All places</button>
              : <button type="button" className="btn btn-sm" id="walk-zoom" onClick={showRoute}><Icon name="locate" />Zoom</button>}
            <button type="button" className="btn btn-sm" aria-pressed={showWalk} onClick={() => setShowWalk(!showWalk)}>{showWalk ? 'Hide' : 'Show'}</button>
          </div>
        )}
        {sel && (
          <div className="map-card" id="map-card">
            <button type="button" className="card-main" onClick={() => openPlace(d.id, sel.id)}>
              <PlaceLabel p={sel} detail={placeDetail(sel, d.hub)} />
              <span className="go">Details<Icon name="chevronRight" /></span>
            </button>
            <SaveButton place={sel} variant="icon" />
            <button type="button" className="icon-btn" aria-label="Close" onClick={() => setSelected(null)}><Icon name="x" /></button>
          </div>
        )}
      </div>
    </div>
  );
}
