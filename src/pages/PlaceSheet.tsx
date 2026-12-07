// Everything about one place: facts, directions, places to eat and stay nearby, videos, links.
import { useMemo, type ReactNode } from 'react';
import { cat as catMeta, destination } from '../data/catalog';
import type { Destination, DestinationData, Place } from '../data/types';
import { useDestination } from '../data/useDestination';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { showOnMap, useNav } from '../app/nav';
import { isSee } from '../lib/filter';
import { atHub, fmtKm, fromHub, nearest } from '../lib/geo';
import { directionsUrl, hostOf, httpUrl, osmEditUrl, osmUrl, telHref, wikidataUrl, wikipediaUrl, youtubeSearchUrl } from '../lib/links';
import { addStop } from '../lib/trip';
import { Icon, type IconName } from '../components/Icon';
import { PlaceLabel, SaveButton, VegBadge } from '../components/PlaceBits';
import { Sheet } from '../components/Sheet';
import { PlaceAdvice } from '../components/PlaceAdvice';

function Fact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return <li><Icon name={icon} /><span>{children}</span></li>;
}

function Nearby({ title, icon, items, empty, d }: {
  title: string; icon: IconName; items: Array<{ item: Place; dist: number }>; empty: string; d: Destination;
}) {
  const { openPlace } = useNav();
  return (
    <section className="nearby">
      <h3><Icon name={icon} />{title}</h3>
      {items.length ? (
        <ul className="rows compact">
          {items.map(({ item, dist }) => (
            <li key={item.id} className="row">
              <button type="button" className="row-main" onClick={() => openPlace(d.id, item.id, { replace: true })}>
                <PlaceLabel p={item} detail={item.sub + ' · ' + fmtKm(dist)} />
              </button>
              <VegBadge veg={item.info.veg} />
            </li>
          ))}
        </ul>
      ) : <p className="muted">{empty}</p>}
    </section>
  );
}

function Details({ p, d, data }: { p: Place; d: Destination; data: DestinationData }) {
  const { trip, updateTrip } = useStore();
  const toast = useToast();
  const i = p.info;
  const eats = useMemo(() => nearest(data.places, p, { maxKm: 2, limit: 5, skip: (x) => x.cat !== 'eat' || x.id === p.id }), [data, p]);
  const stays = useMemo(() => (p.cat === 'stay' ? [] : nearest(data.places, p, { maxKm: 3, limit: 3, skip: (x) => x.cat !== 'stay' })), [data, p]);
  const sights = useMemo(() => (isSee(p) ? [] : nearest(data.places, p, { maxKm: 3, limit: 4, skip: (x) => !isSee(x) })), [data, p]);
  const inTrip = trip.stops.some((s) => s.dest === d.id);
  const web = httpUrl(i.web);
  const wiki = wikipediaUrl(i.wikipedia) || wikidataUrl(i.wikidata);
  const c = catMeta(p.cat);

  return (
    <>
      <div className="sheet-head">
        <span className={'pill cat-' + p.cat}><Icon name={c.icon} />{p.sub}</span>
        <h2 id="sheet-title" className="sheet-title">{p.name}</h2>
        {p.local && <p className="local" lang={d.lang}>{p.local}</p>}
        <p className="muted">{atHub(p, d.hub) ? d.name + ', ' + d.state : fromHub(p.km, d.hub) + ', ' + d.name}</p>
      </div>
      <div className="sheet-actions">
        <a className="btn btn-primary" href={directionsUrl(p.lat, p.lon)} target="_blank" rel="noopener noreferrer"><Icon name="nav" />Directions</a>
        <SaveButton place={p} variant="text" />
        <button type="button" className="btn" onClick={() => showOnMap(d.id, p.id)}><Icon name="pin" />On map</button>
      </div>
      {i.desc && <p className="desc">{i.desc}</p>}
      <ul className="facts">
        {i.unesco && <Fact icon="star">Part of a UNESCO World Heritage Site</Fact>}
        {i.asi && <Fact icon="temple">Protected monument (Archaeological Survey of India)</Fact>}
        {i.cuisine && <Fact icon="food">{i.cuisine}</Fact>}
        {i.veg && <Fact icon="leaf">{i.veg === 'only' ? 'Pure vegetarian' : 'Vegetarian options'}</Fact>}
        {i.hours && <Fact icon="clock">Hours: {i.hours}</Fact>}
        {i.fee && <Fact icon="ticket">{i.fee}</Fact>}
        {i.ele && <Fact icon="mountain">Elevation {Number(i.ele).toLocaleString('en-IN')} m</Fact>}
        {i.stars && <Fact icon="star">{i.stars}-star hotel</Fact>}
        {i.wifi && <Fact icon="wifi">Wi-Fi available</Fact>}
        {i.phone && <Fact icon="phone"><a href={telHref(i.phone)}>{i.phone}</a></Fact>}
        {web && <Fact icon="globe"><a href={web} target="_blank" rel="noopener noreferrer">{hostOf(web)}</a></Fact>}
      </ul>
      <PlaceAdvice p={p} d={d} />

      {p.cat !== 'stay' && (
        <section className="nearby videos">
          <h3><Icon name="video" />Travel videos</h3>
          <a className="btn video-btn" href={youtubeSearchUrl(p.name, d.name)} target="_blank" rel="noopener noreferrer">
            <Icon name="video" />Watch {p.name} on YouTube
          </a>
        </section>
      )}
      {sights.length > 0 && <Nearby d={d} title="Things to see nearby" icon="compass" items={sights} empty="" />}
      <Nearby d={d} title={p.cat === 'eat' ? 'More places to eat nearby' : 'Places to eat nearby'} icon="food" items={eats}
        empty="No restaurants or cafés are mapped within 2 km yet." />
      {p.cat !== 'stay' && <Nearby d={d} title="Stays nearby" icon="bed" items={stays} empty="No stays are mapped within 3 km." />}

      {!inTrip && (
        <button type="button" className="btn btn-block add-dest" onClick={() => { updateTrip((t) => addStop(t, d.id)); toast(d.name + ' is in your trip now.'); }}>
          <Icon name="plus" />Add {d.name} to my trip
        </button>
      )}
      <div className="links">
        {wiki && <a className="link" href={wiki} target="_blank" rel="noopener noreferrer"><Icon name="book" /><span>{i.wikipedia ? 'Wikipedia' : 'Wikidata'}</span></a>}
        <a className="link" href={osmUrl(p.id)} target="_blank" rel="noopener noreferrer"><Icon name="map" /><span>OpenStreetMap</span></a>
      </div>
      <p className="fine">
        Map data © OpenStreetMap contributors. Something missing or wrong?{' '}
        <a href={osmEditUrl(p.id)} target="_blank" rel="noopener noreferrer">Fix it on OpenStreetMap</a>.
      </p>
    </>
  );
}

export function PlaceSheet({ dest, id }: { dest: string; id: string }) {
  const d = destination(dest);
  const st = useDestination(d ? dest : undefined);
  const { closePlace } = useNav();
  let body: ReactNode;
  if (!d) body = <h2 id="sheet-title" className="sheet-title">Place not found</h2>;
  else if (st.status === 'loading') body = <><h2 id="sheet-title" className="sheet-title">Loading…</h2></>;
  else if (st.status === 'error') body = <><h2 id="sheet-title" className="sheet-title">Could not load this place</h2><p className="muted">{st.error}</p></>;
  else {
    const p = st.data.places.find((x) => x.id === id);
    body = p ? <Details p={p} d={d} data={st.data} /> : (
      <><h2 id="sheet-title" className="sheet-title">Place not found</h2><p className="muted">It may have been removed from the data for {d.name}.</p></>
    );
  }
  return <Sheet onClose={closePlace} kind="place">{body}</Sheet>;
}
