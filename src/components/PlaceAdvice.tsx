// On a place's details: notices in force (like Delhi's monument pass), opening hours and closed days, tickets for
// foreign and Indian visitors, visiting rules for places of worship, and a card to show a driver.
import { useState } from 'react';
import type { Destination, Place } from '../data/types';
import { etiquette, isReligious, noticesFor, placeRule } from '../lib/advice';
import { todayIso } from '../lib/dates';
import { directionsUrl } from '../lib/links';
import { Icon } from './Icon';
import { SourceLinks } from './Advice';

const WEEKDAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function PlaceAdvice({ p, d }: { p: Place; d: Destination }) {
  const [driver, setDriver] = useState(false);
  const rule = placeRule(p);
  const notices = noticesFor(d.id, todayIso(), p.name);
  const worship = p.cat !== 'eat' && p.cat !== 'stay' && isReligious(p);
  return (
    <>
      {notices.map((n) => (
        <div className="notice" key={n.id} data-notice={n.id}>
          <strong>{n.title}</strong>
          <p>{n.text} <a href={n.link.url} target="_blank" rel="noopener noreferrer">{n.link.label}</a><SourceLinks src={n.src} /></p>
        </div>
      ))}
      {rule && (
        <section className="visit" aria-labelledby="visit-h">
          <h3 id="visit-h"><Icon name="ticket" />Visiting</h3>
          {rule.closedOn !== undefined && <p className="closed-day"><Icon name="calendar" />Closed every {WEEKDAY[rule.closedOn]}</p>}
          {rule.hours && <p className="muted">{rule.hours}</p>}
          {rule.tickets && (
            <table className="tickets">
              <tbody>{rule.tickets.map(([who, price]) => <tr key={who}><th scope="row">{who}</th><td>{price}</td></tr>)}</tbody>
            </table>
          )}
          {rule.rules && <ul className="tip-list">{rule.rules.map((r) => <li key={r}>{r}</li>)}</ul>}
          <p className="fine">Source<SourceLinks src={rule.src} />. Buy tickets only at the counter or on the official site.</p>
        </section>
      )}
      {worship && (
        <section className="visit" aria-labelledby="etiquette-h">
          <h3 id="etiquette-h"><Icon name="temple" />Visiting rules</h3>
          <ul className="tip-list">{etiquette(p).map((r) => <li key={r}>{r}</li>)}</ul>
        </section>
      )}
      <button type="button" className="btn btn-block driver-btn" aria-expanded={driver} onClick={() => setDriver(!driver)}>
        <Icon name="car" />{driver ? 'Hide the driver card' : 'Show the driver'}
      </button>
      {driver && (
        <div className="driver-card" id="driver-card">
          <p className="driver-ask">Please take me to</p>
          {p.local && <p className="driver-local" lang={d.lang}>{p.local}</p>}
          <p className="driver-name">{p.name}</p>
          <p className="driver-city">{d.name}{d.local ? ' · ' : ''}{d.local && <span lang={d.lang}>{d.local}</span>}</p>
          <a className="btn btn-sm" href={directionsUrl(p.lat, p.lon)} target="_blank" rel="noopener noreferrer"><Icon name="nav" />Open in maps</a>
          <p className="fine">Agree the full price before you set off, or use the meter or an app.</p>
        </div>
      )}
    </>
  );
}
