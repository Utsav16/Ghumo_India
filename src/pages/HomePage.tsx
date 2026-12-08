// The landing page: what Ghumo is, the six steps of a trip, where to go this month, routes and every destination.
import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { destinations } from '../data/catalog';
import type { Destination, RegionId } from '../data/types';
import { useStore } from '../app/store';
import { go } from '../app/router';
import { searchIndia } from '../lib/search';
import { schedule } from '../lib/trip';
import { fmtDate } from '../lib/dates';
import { MON, MONTHS, monthOf, rankForMonth, rating, RATING_LABEL, SEASONS, seasonOf } from '../lib/seasons';
import { useCountUp, useReveal } from '../lib/motion';
import { Icon } from '../components/Icon';
import { RouteCards } from '../components/RouteCards';
import { HeroMap } from '../components/HeroMap';
import { JourneySteps } from '../components/JourneySteps';
import { TourCards } from './ToursPage';

export const REGION_TITLES: Record<RegionId, string> = {
  North: 'North India', West: 'West India', Central: 'Central India', East: 'East India', 'North-East': 'North-East India', South: 'South India',
};

/** How many of a region's destinations the home page shows before "Show all". */
export const REGION_FIRST = 8;

/** A region's destinations: the best-known first, the rest behind "Show all". */
function RegionSection({ r, dests, month }: { r: RegionId; dests: Destination[]; month: number }) {
  const [all, setAll] = useState(false);
  const shown = all ? dests : dests.slice(0, REGION_FIRST);
  const id = 'region-' + r;
  return (
    <section aria-labelledby={id} className="home-section region-section">
      <div className="section-head" data-reveal>
        <h2 id={id}>{REGION_TITLES[r]}</h2>
        <p className="muted">{dests.length} destinations</p>
      </div>
      <div className="photo-grid" id={id + '-grid'}>
        {shown.map((d) => <DestPhotoCard key={d.id} d={d} month={month} />)}
      </div>
      {dests.length > REGION_FIRST && (
        <button type="button" className="btn region-more" aria-expanded={all} aria-controls={id + '-grid'} onClick={() => setAll(!all)}>
          <Icon name="chevron" className={all ? 'flip' : undefined} />{all ? 'Show fewer' : 'Show all ' + dests.length + ' in ' + REGION_TITLES[r]}
        </button>
      )}
    </section>
  );
}

export function currentMonth(): number {
  return new Date().getMonth() + 1;
}

export function MonthBadge({ d, month }: { d: Destination; month: number }) {
  const m = monthOf(d, month);
  if (!m) return null;
  const r = rating(m.score);
  return <span className={'rate rate-' + r}>{RATING_LABEL[r]} · {m.score}% pleasant days</span>;
}

/** A destination with its photo. The photo credit sits outside the link, so it can link to the photo's page. */
export function DestPhotoCard({ d, month }: { d: Destination; month: number }) {
  return (
    <article className="photo-card" data-reveal>
      <a className="dest-card" href={'#/d/' + d.id} data-dest={d.id}>
        <span className="photo-wrap">
          {d.photo ? <img src={d.photo.src} alt={'View of ' + d.name} loading="lazy" decoding="async" /> : <span className="photo-none" />}
          <span className="photo-shade" />
          <span className="photo-title">
            <span className="dest-name">{d.name}</span>
            {d.local && <span className="local" lang={d.lang}>{d.local}</span>}
          </span>
        </span>
        <span className="photo-body">
          <span className="dest-state">{d.state}</span>
          <span className="dest-blurb">{d.blurb}</span>
          <MonthBadge d={d} month={month} />
          <span className="dest-counts">{d.counts.nature + d.counts.heritage + d.counts.sight} to see · {d.counts.eat} to eat · {d.counts.stay} stays</span>
        </span>
      </a>
      {d.photo && (
        <p className="credit">Photo: <a href={d.photo.page} target="_blank" rel="noopener noreferrer">{d.photo.author}</a>, {d.photo.license}</p>
      )}
    </article>
  );
}

export function MonthPicker({ month, onPick, label = 'When are you going?' }: { month: number; onPick: (m: number) => void; label?: string }) {
  const now = currentMonth();
  const row = useRef<HTMLDivElement>(null);
  // On a narrow screen the row scrolls sideways: keep the chosen month in view.
  useLayoutEffect(() => {
    const el = row.current, chip = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && chip && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, chip.offsetLeft - el.offsetLeft - (el.clientWidth - chip.offsetWidth) / 2);
  }, [month]);
  return (
    <div className="month-pick">
      <span className="legend" id="month-pick-label">{label}</span>
      <div className="month-chips" role="group" aria-labelledby="month-pick-label" ref={row}>
        {MON.map((name, i) => (
          <button key={name} type="button" className={'chip month-chip' + (i + 1 === now ? ' is-now' : '')} aria-pressed={month === i + 1}
            data-month={i + 1} onClick={() => onPick(i + 1)} aria-label={MONTHS[i] + (i + 1 === now ? ' (this month)' : '')}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Proof({ n, label }: { n: number; label: string }) {
  const v = useCountUp(n);
  return <li><strong>{v.toLocaleString('en-IN')}</strong> {label}</li>;
}

// The home page's moving hero: real landscapes, slowly zooming and crossfading (credited below the slides).
const HERO_SLIDES = ['agra', 'udaipur', 'varanasi', 'alleppey', 'goa', 'coorg', 'jodhpur'];

/** "Where in India?": a destination by name or state, else the India overview. */
const KIND_ICON = { city: 'pin', state: 'map', place: 'temple', dish: 'food' } as const;
const KIND_LABEL = { city: 'City', state: 'State', place: 'Place', dish: 'Dish' } as const;

/** "Where in India?": results as you type (cities, states, famous places, dishes); Enter or a click opens one. */
function HeroSearch({ dests }: { dests: Destination[] }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const results = searchIndia(q, dests);
  const showList = open && q.trim().length >= 2;
  const pick = (href: string) => { setOpen(false); go(href); };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (results.length) pick(results[Math.min(active, results.length - 1)].href);
    else setOpen(true);
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Escape') setOpen(false);
  };
  return (
    <form className="hero-search" role="search" onSubmit={submit}>
      <Icon name="search" />
      <label className="sr-only" htmlFor="hero-q">Where in India do you want to go?</label>
      <input id="hero-q" value={q} placeholder="Where in India? Try Jaipur, Kerala or Taj Mahal" autoComplete="off" role="combobox"
        aria-expanded={showList} aria-controls="hero-results" aria-autocomplete="list"
        aria-activedescendant={showList && results.length ? 'hero-r' + Math.min(active, results.length - 1) : undefined}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }} onKeyDown={onKey} onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)} />
      <button type="submit" className="btn btn-primary">Explore</button>
      {showList && (
        <ul className="hero-results" id="hero-results" role="listbox" aria-label="Search results">
          {results.length ? results.map((r, i) => (
            <li key={r.kind + r.href + r.label} id={'hero-r' + i} role="option" aria-selected={i === Math.min(active, results.length - 1)}
              className={'hero-result' + (i === Math.min(active, results.length - 1) ? ' is-active' : '')}
              onMouseDown={(e) => { e.preventDefault(); pick(r.href); }} onMouseEnter={() => setActive(i)}>
              <Icon name={KIND_ICON[r.kind]} />
              <span className="hr-text"><strong>{r.label}</strong><span className="hr-sub">{r.sub}</span></span>
              <span className="hr-kind">{KIND_LABEL[r.kind]}</span>
            </li>
          )) : (
            <li className="hero-none" role="option" aria-selected="false">
              No match for "{q.trim()}". Ghumo India covers {dests.length} destinations so far: try {dests.slice(0, 3).map((d) => d.name).join(', ')}.
            </li>
          )}
        </ul>
      )}
    </form>
  );
}

export function HomePage() {
  const { trip, saved } = useStore();
  const dests = destinations();
  const regions = window.GHUMO_INDEX ? window.GHUMO_INDEX.regions : [];
  const now = currentMonth();
  const startMonth = trip.start ? Number(trip.start.slice(5, 7)) : 0;
  const [month, setMonth] = useState(startMonth || now);
  const season = SEASONS[seasonOf(now)];
  const top = rankForMonth(dests, month).slice(0, 6);
  const s = schedule(trip);
  const places = dests.reduce((n, d) => n + d.counts.nature + d.counts.heritage + d.counts.sight + d.counts.eat + d.counts.stay, 0);
  const root = useReveal<HTMLDivElement>();
  const slides = HERO_SLIDES.map((id) => dests.find((d) => d.id === id)).filter((d): d is Destination => !!d && !!d.photo);

  return (
    <div className="home" ref={root}>
      <section className="hero landing-hero">
        <div className="hero-slides" aria-hidden="true">
          {slides.map((d, i) => (
            <img key={d.id} src={'photos/hero/' + d.id + '.jpg'} srcSet={'photos/' + d.id + '.jpg 1000w, photos/hero/' + d.id + '.jpg 1600w'} sizes="100vw"
              alt="" decoding="async" fetchPriority={i ? 'low' : 'high'} />
          ))}
        </div>
        <div className="hero-copy">
          <p className="hero-season"><Icon name="calendar" />{season.name} in India · {MONTHS[now - 1]}</p>
          <h1>India, planned from the first idea to the last day</h1>
          <p className="hero-lead">Where to go and when, a route that works out your dates, every booking in order, companions on the same dates,
            and help nearby. All in one place.</p>
          <HeroSearch dests={dests} />
          <div className="hero-actions">
            <a className="btn btn-primary btn-lg" href="#/start"><Icon name="route" />Start planning</a>
            <a className="btn btn-lg" href="#/india"><Icon name="plane" />Fly over India</a>
          </div>
          <a className="hero-video" href="promo.html" id="hero-video"><Icon name="play" />Watch the 40-second video</a>
          <ul className="hero-proof">
            <Proof n={dests.length} label="destinations" />
            <Proof n={places} label="places" />
            <Proof n={10} label="years of weather" />
          </ul>
          <p className="hero-season-note">{season.blurb}</p>
        </div>
        <div className="hero-visual"><HeroMap dests={dests} /></div>
        <ul className="hero-caps" aria-label="Photos in the slideshow">
          {slides.map((d) => (
            <li key={d.id}><strong>{d.name}</strong> · Photo: <a href={d.photo!.page} target="_blank" rel="noopener noreferrer">{d.photo!.author}</a>, {d.photo!.license}</li>
          ))}
        </ul>
      </section>

      <div className="page home-body">
        {trip.stops.length > 0 && (
          <a className="panel trip-summary" href="#/trip" data-reveal>
            <span className="trip-summary-label">Your trip</span>
            <strong>{trip.stops.map((x) => dests.find((d) => d.id === x.dest)?.name).join(' → ')}</strong>
            <span className="muted">
              {s.nights} nights{trip.start && s.end ? ' · ' + fmtDate(trip.start) + ' – ' + fmtDate(s.end) : ''}{saved.length ? ' · ' + saved.length + ' saved places' : ''}
            </span>
            <Icon name="chevronRight" className="trip-summary-go" />
          </a>
        )}

        <section aria-labelledby="steps-h" className="home-section">
          <div className="section-head" data-reveal>
            <p className="kicker">How it works</p>
            <h2 id="steps-h">Your trip, step by step</h2>
            <p className="muted">Eight steps in the order they have to happen, so nothing gets missed. Ghumo India remembers where you are.</p>
          </div>
          <JourneySteps compact />
        </section>

        <section className="panel home-section where" aria-labelledby="best-h" data-reveal>
          <MonthPicker month={month} onPick={setMonth} />
          <h2 id="best-h" className="best-title">Best places in {MONTHS[month - 1]}</h2>
          <p className="muted best-note">Ranked by the share of pleasant days, from 10 years of weather.</p>
          <div className="photo-grid" id="best-now">
            {top.map(({ d }) => <DestPhotoCard key={d.id} d={d} month={month} />)}
          </div>
        </section>

        <section aria-labelledby="tours-h" className="home-section home-tours">
          <div className="section-head" data-reveal>
            <p className="kicker">Complete India tours</p>
            <h2 id="tours-h">All of India, or the best of it</h2>
            <p className="muted">From two weeks to five, with a day-by-day plan. <a href="#/tours">See all tours</a></p>
          </div>
          <TourCards />
        </section>

        <section aria-labelledby="routes-h" className="home-section">
          <div className="section-head" data-reveal>
            <p className="kicker">Ready-made routes</p>
            <h2 id="routes-h">Routes for {MONTHS[month - 1]}</h2>
          </div>
          <RouteCards month={month} />
        </section>

        <section className="teasers home-section" aria-label="More in Ghumo India">
          <a className="teaser teaser-fly" href="#/india" data-reveal>
            {dests.find((d) => d.id === 'agra')?.photo && <img src={dests.find((d) => d.id === 'agra')!.photo!.src} alt="" loading="lazy" />}
            <span className="teaser-body"><Icon name="plane" /><strong>Fly over India</strong><span>A satellite fly-over of every destination, with its history and best sights.</span></span>
          </a>
          <a className="teaser teaser-people" href="#/people" data-reveal>
            <span className="teaser-faces" aria-hidden="true"><span className="avatar t1">A</span><span className="avatar t2">L</span><span className="avatar t3">S</span><span className="avatar t4">M</span></span>
            <span className="teaser-body"><Icon name="users" /><strong>Travel together</strong><span>Meet people in the same places on the same dates. Chat by request, meet in public.</span></span>
          </a>
          <a className="teaser teaser-food" href="#/food" data-reveal>
            {dests.find((d) => d.id === 'jaipur')?.food?.dishes.find((x) => x.photo)?.photo && (
              <img src={dests.find((d) => d.id === 'jaipur')!.food!.dishes.find((x) => x.photo)!.photo!.src} alt="" loading="lazy" />
            )}
            <span className="teaser-body"><Icon name="food" /><strong>Eat like a local</strong><span>What to eat and when in every city, and a day of food from breakfast to dinner.</span></span>
          </a>
          <a className="teaser teaser-safe" href="#/safety" data-reveal>
            <span className="teaser-112" aria-hidden="true">112</span>
            <span className="teaser-body"><Icon name="shield" /><strong>Help when you need it</strong><span>Emergency numbers, nearest hospitals and police, wherever you are.</span></span>
          </a>
        </section>

        {regions.map((r) => <RegionSection key={r} r={r} dests={dests.filter((d) => d.region === r)} month={month} />)}

        <footer className="site-foot">
          <div className="foot-cols">
            <div className="foot-brand"><p className="foot-logo">Ghumo India</p><p>India, planned from the first idea to the last day. A non-commercial travel prototype.</p></div>
            <nav aria-label="Explore"><p className="foot-h">Explore</p><a href="#/india">India at a glance</a><a href="#/food">Food</a><a href="#/tours">Complete tours</a></nav>
            <nav aria-label="Plan"><p className="foot-h">Plan</p><a href="#/start">Start here</a><a href="#/trip">Build a route</a><a href="#/book">Book in order</a><a href="#/ready">Get ready</a></nav>
            <nav aria-label="Travel well"><p className="foot-h">Travel well</p><a href="#/arrive">Arrive safely</a><a href="#/people">Travel together</a><a href="#/safety">Safety and help</a><a href="privacy.html">Privacy</a></nav>
          </div>
          <p className="fine">
            Places © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap contributors</a> (ODbL).
            Tips from <a href="https://en.wikivoyage.org/" target="_blank" rel="noopener noreferrer">Wikivoyage</a> and history from Wikipedia (CC BY-SA 4.0).
            Photos from Wikimedia Commons, credited on each photo. Weather by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo.com</a> (CC BY 4.0).
            India outline from Natural Earth (public domain).
          </p>
        </footer>
      </div>
    </div>
  );
}
