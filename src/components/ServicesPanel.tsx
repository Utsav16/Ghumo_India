// Guides, cars and local help for one destination: nearby offices and agencies from OpenStreetMap, plus how to
// book through well-known services. Ghumo is not paid by any of them.
import type { Destination, ServicePoint } from '../data/types';
import { fmtKm, nearest } from '../lib/geo';
import { directionsUrl, hostOf, httpUrl, telHref } from '../lib/links';
import { PLATFORMS, SERVICE_GROUPS } from '../lib/services';
import { Icon } from './Icon';

function ServiceRow({ s, dist }: { s: ServicePoint; dist: number }) {
  const web = httpUrl(s.info.web);
  return (
    <li className="row help-row">
      <span className="card-text">
        <span className="card-name">{s.name}</span>
        <span className="card-sub">{s.sub} · {fmtKm(dist)}{web ? ' · ' + hostOf(web) : ''}</span>
      </span>
      <span className="actions">
        {s.info.phone && <a className="btn btn-sm" href={telHref(s.info.phone)} aria-label={'Call ' + s.name}><Icon name="phone" />Call</a>}
        {web && <a className="btn btn-sm" href={web} target="_blank" rel="noopener noreferrer" aria-label={'Website of ' + s.name}><Icon name="globe" /></a>}
        <a className="btn btn-sm" href={directionsUrl(s.lat, s.lon)} target="_blank" rel="noopener noreferrer" aria-label={'Directions to ' + s.name}><Icon name="nav" /></a>
      </span>
    </li>
  );
}

export function ServicesPanel({ d, services }: { d: Destination; services: ServicePoint[] }) {
  const hub = { lat: d.lat, lon: d.lon };
  return (
    <section className="services" aria-labelledby="services-h">
      <h2 id="services-h"><Icon name="car" />Guides and cars</h2>
      {SERVICE_GROUPS.map((g) => {
        const near = nearest(services, hub, { limit: 3, maxKm: 25, skip: (s) => !g.kinds.includes(s.kind) });
        const online = PLATFORMS.filter((p) => p.group === g.id);
        if (!near.length && !online.length) return null;
        return (
          <div className="service-group" key={g.id} data-group={g.id}>
            <h3>{g.title}</h3>
            {g.note && <p className="muted service-note">{g.note}</p>}
            {online.length > 0 && (
              <ul className="platforms">
                {online.map((p) => (
                  <li key={p.name}>
                    <a className="link" href={p.url} target="_blank" rel="noopener noreferrer"><Icon name="globe" /><span>{p.name}</span></a>
                    <span className="muted"> {p.what}</span>
                  </li>
                ))}
              </ul>
            )}
            {near.length > 0 && <ul className="rows compact">{near.map(({ item, dist }) => <ServiceRow key={item.id} s={item} dist={dist} />)}</ul>}
          </div>
        );
      })}
      <p className="fine">Offices and agencies from OpenStreetMap, nearest to {d.hub}. Ghumo India is not paid by any service listed here; check reviews and agree the price before you travel.</p>
    </section>
  );
}
