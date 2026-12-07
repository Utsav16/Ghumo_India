// Safety: call 112, national helplines, getting home safely, what to do when something goes wrong, scams to know,
// and the nearest hospitals and police stations.
import { useMemo, useState } from 'react';
import { destination, destinations } from '../data/catalog';
import { useDestination } from '../data/useDestination';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { fmtKm, nearest, type LatLon } from '../lib/geo';
import { directionsUrl, mapsSearchUrl, telHref } from '../lib/links';
import { EMERGENCY, HELPLINES } from '../lib/helplines';
import { Icon } from '../components/Icon';
import { ScamCards, TipTopic } from '../components/Advice';
import { CLAIMS, HEALTH, LGBTQ, LOST_PASSPORT, OVERNIGHT, ROADS, SCAMMED, SCAMS, WATER, WOMEN } from '../data/advice';
import { load, save } from '../lib/storage';
import { REGION_TITLES } from './HomePage';

interface Ride { at: number; plate: string; note: string }
const cleanRides = (raw: unknown): Ride[] => (Array.isArray(raw) ? raw.filter((r): r is Ride => !!r && typeof r === 'object'
  && typeof (r as Ride).at === 'number' && typeof (r as Ride).plate === 'string' && typeof (r as Ride).note === 'string').slice(0, 20) : []);
const timeOf = (t: number) => new Date(t).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Share a short text with the phone's share sheet, or copy it when there is none. */
async function shareText(text: string, toast: (t: string) => void) {
  try {
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text);
    toast('Copied. Paste it into a message to someone you trust.');
  } catch (e) {
    if ((e as Error).name !== 'AbortError') toast('Could not share. Here it is: ' + text);
  }
}

/** Getting home safely: share where you are, and keep a note of the car you got into. Stays on this phone only. */
function GetHome() {
  const toast = useToast();
  const [rides, setRides] = useState(() => load('rides', [] as Ride[], cleanRides));
  const [plate, setPlate] = useState('');
  const [note, setNote] = useState('');
  const keep = (next: Ride[]) => { setRides(next); save('rides', next); };
  const shareWhere = () => {
    if (!navigator.geolocation) { toast('This browser cannot share your location.'); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => shareText('I am here: https://www.google.com/maps?q=' + pos.coords.latitude.toFixed(5) + ',' + pos.coords.longitude.toFixed(5)
        + ' (' + timeOf(Date.now()) + ')', toast),
      () => toast('Could not find your location. Check that location is allowed for this site.'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  };
  const addRide = () => {
    if (!plate.trim()) return;
    const r = { at: Date.now(), plate: plate.trim().toUpperCase().slice(0, 20), note: note.trim().slice(0, 80) };
    keep([r, ...rides].slice(0, 20));
    setPlate(''); setNote('');
    shareText('I am in a car: ' + r.plate + (r.note ? ' (' + r.note + ')' : '') + ', since ' + timeOf(r.at) + '.', toast);
  };
  return (
    <section className="panel get-home" aria-labelledby="home-h" id="get-home">
      <h2 id="home-h"><Icon name="nav" />Get home safely</h2>
      <p className="muted">Send someone you trust where you are, or the car you are in. Nothing leaves your phone unless you send it.</p>
      <div className="hero-actions">
        <a className="btn btn-primary" href={telHref(EMERGENCY)}><Icon name="phone" />Call 112</a>
        <button type="button" className="btn" id="share-where" onClick={shareWhere}><Icon name="locate" />Share where I am</button>
      </div>
      <form className="ride-form" onSubmit={(e) => { e.preventDefault(); addRide(); }}>
        <label className="field"><span className="legend">Number plate of the car or auto you got into</span>
          <input id="ride-plate" value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="e.g. DL 1C AB 1234" autoComplete="off" /></label>
        <label className="field"><span className="legend">Driver's name or app (optional)</span>
          <input id="ride-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Uber, Ramesh" autoComplete="off" /></label>
        <button type="submit" className="btn btn-sm" disabled={!plate.trim()}><Icon name="car" />Save and share this ride</button>
      </form>
      {rides.length > 0 && (
        <ul className="rides" aria-label="Your recent rides">
          {rides.slice(0, 5).map((r) => <li key={r.at}><strong>{r.plate}</strong>{r.note ? ' · ' + r.note : ''} <span className="muted">· {timeOf(r.at)}</span></li>)}
        </ul>
      )}
    </section>
  );
}

const FAR_KM = 30;

export function SafetyPage() {
  const { lastDest, trip } = useStore();
  const toast = useToast();
  const all = destinations();
  const [destId, setDestId] = useState(() => lastDest || (trip.stops[0] && trip.stops[0].dest) || all[0].id);
  const [kind, setKind] = useState<'medical' | 'police'>('medical');
  const [origin, setOrigin] = useState<LatLon | null>(null);
  const [locating, setLocating] = useState(false);
  const regions = window.GHUMO_INDEX ? window.GHUMO_INDEX.regions : [];

  // With "my location", use the help points of the destination nearest to the traveller.
  const nearDest = origin ? nearest(all, origin, { limit: 1 })[0] : undefined;
  const useId = nearDest ? nearDest.item.id : destId;
  const d = destination(useId)!;
  const st = useDestination(useId);
  const from = origin || { lat: d.lat, lon: d.lon };
  const list = useMemo(() => (st.data ? nearest(st.data.help, from, { limit: 8, skip: (h) => h.kind !== kind }) : []), [st.data, from.lat, from.lon, kind]);
  const far = origin !== null && (!list.length || list[0].dist > FAR_KM);
  const medical = kind === 'medical';

  const locate = () => {
    if (!navigator.geolocation) { toast('This browser cannot share your location.'); return; }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => { setLocating(false); setOrigin({ lat: pos.coords.latitude, lon: pos.coords.longitude }); },
      (err) => {
        setLocating(false);
        toast((err.code === 1 ? 'Location permission was denied.' : 'Could not find your location.') + ' Showing distances from ' + d.hub + '.');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    );
  };

  return (
    <div className="page safety">
      <section className="sos" aria-labelledby="sos-h">
        <div><h2 id="sos-h">Emergency?</h2><p>Call 112 for police, fire or an ambulance, anywhere in India.</p></div>
        <a className="sos-btn" href={telHref(EMERGENCY)}><Icon name="phone" />Call 112</a>
      </section>

      <section className="panel" aria-labelledby="lines-h">
        <h2 id="lines-h"><Icon name="phone" />Helplines</h2>
        <div className="lines">
          {HELPLINES.map((l) => (
            <a className="line" key={l.number} href={telHref(l.number)}><strong>{l.number}</strong><span>{l.label}</span></a>
          ))}
        </div>
      </section>

      <GetHome />

      <section className="panel help-now" aria-labelledby="what-h" id="what-if">
        <h2 id="what-h"><Icon name="shield" />If something goes wrong</h2>
        <TipTopic id="if-scammed" icon="shield" title="Scammed or robbed" tips={SCAMMED} />
        <TipTopic id="if-bitten" icon="hospital" title="Bitten or scratched by an animal" tips={HEALTH.filter((t) => /rabies/.test(t.text))} />
        <TipTopic id="if-stomach" icon="food" title="Upset stomach" tips={HEALTH.filter((t) => /stomach|Tap water/.test(t.text))} />
        <TipTopic id="if-passport" icon="book" title="Lost passport" tips={LOST_PASSPORT} />
        <TipTopic id="if-hospital" icon="hospital" title="Hospital bills and insurance claims" tips={CLAIMS} />
        <TipTopic id="if-overnight" icon="train" title="Overnight trains and buses" tips={OVERNIGHT} />
        <TipTopic id="if-roads" icon="car" title="On the roads" tips={ROADS} />
        <TipTopic id="if-water" icon="leaf" title="Swimming and boats" tips={WATER} />
        <TipTopic id="if-women" icon="users" title="Women travellers" tips={WOMEN} />
        <TipTopic id="if-lgbtq" icon="heart" title="LGBTQ+ travellers" tips={LGBTQ} />
      </section>

      <section className="panel" aria-labelledby="scams-h" id="scams">
        <h2 id="scams-h"><Icon name="info" />Scams to know</h2>
        <p className="muted">What touts and scammers say, and what to do. City pages show the ones to watch for there.</p>
        <ScamCards scams={SCAMS} />
      </section>

      <section className="panel" id="near" aria-labelledby="near-h">
        <div className="panel-head">
          <h2 id="near-h"><Icon name={medical ? 'hospital' : 'badge'} />Nearest help</h2>
          <div className="seg" role="group" aria-label="Type of help">
            <button type="button" data-kind="medical" aria-pressed={medical} onClick={() => setKind('medical')}>Hospitals</button>
            <button type="button" data-kind="police" aria-pressed={!medical} onClick={() => setKind('police')}>Police</button>
          </div>
        </div>
        {origin ? (
          <p className="near-from"><Icon name="locate" /><span>Distances from your location</span>
            <button type="button" className="link-btn" onClick={() => setOrigin(null)}>Choose a destination instead</button></p>
        ) : (
          <div className="near-from">
            <label className="near-dest"><Icon name="pin" /><span>Near</span>
              <select id="safety-dest" value={destId} onChange={(e) => setDestId(e.target.value)}>
                {regions.map((r) => (
                  <optgroup key={r} label={REGION_TITLES[r]}>
                    {all.filter((x) => x.region === r).map((x) => <option key={x.id} value={x.id}>{x.name} ({x.hub})</option>)}
                  </optgroup>
                ))}
              </select>
            </label>
            <button type="button" className="btn btn-sm" onClick={locate} disabled={locating}>
              <Icon name="locate" />{locating ? 'Locating…' : 'Use my location'}
            </button>
          </div>
        )}
        {far && <p className="warn">Ghumo India only knows places near its destinations so far. Search your maps app for the nearest one.</p>}
        {st.status === 'loading' && <p className="muted">Loading…</p>}
        <ul className="rows">
          {list.map(({ item: h, dist }) => (
            <li className="row help-row" key={h.id}>
              <span className="cat-dot cat-help"><Icon name={h.kind === 'police' ? 'badge' : 'hospital'} /></span>
              <span className="card-text">
                <span className="card-name">{h.name}</span>
                <span className="card-sub">{h.sub}{h.info.emergency ? ' · Emergency' : ''} · {fmtKm(dist)}</span>
              </span>
              <span className="actions">
                {h.info.phone && <a className="btn btn-sm" href={telHref(h.info.phone)} aria-label={'Call ' + h.name}><Icon name="phone" />Call</a>}
                <a className="btn btn-sm" href={directionsUrl(h.lat, h.lon)} target="_blank" rel="noopener noreferrer" aria-label={'Directions to ' + h.name}>
                  <Icon name="nav" /><span className="hide-sm">Directions</span>
                </a>
              </span>
            </li>
          ))}
        </ul>
        <a className="link" href={mapsSearchUrl(medical ? 'hospital' : 'police station')} target="_blank" rel="noopener noreferrer">
          <Icon name="search" /><span>Search all {medical ? 'hospitals' : 'police stations'} near you in Google Maps</span>
        </a>
      </section>

      <section className="panel soon-panel" aria-labelledby="live-h">
        <h2 id="live-h"><Icon name="broadcast" />Live location and SOS alerts <span className="tag">Coming</span></h2>
        <p className="muted">Today you can send where you are once (above). Next: share your live location with people you trust for a set time, and alert all of them with one tap.</p>
      </section>
      <p className="fine">
        Ghumo India does not replace emergency services: in an emergency, always call 112. Hospital and police locations come from
        OpenStreetMap and can be incomplete or out of date, so call ahead when you can. Your location is only used on this screen and is never saved.
      </p>
    </div>
  );
}
