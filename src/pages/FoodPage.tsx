// Food: for one destination, a day of food (breakfast to dinner, near each other, with a map), what to eat and when
// (meal, season, festival), the best places to eat, and the food's history. Photos and text are credited.
import { useMemo } from 'react';
import { destination, destinations } from '../data/catalog';
import type { Destination, Dish, FoodSlot, Place } from '../data/types';
import { useDestination } from '../data/useDestination';
import { useStore } from '../app/store';
import { useNav } from '../app/nav';
import { go } from '../app/router';
import { MEAL_LABEL, SLOT, dishesFor, inSeason, monthsLabel, sortDishes } from '../lib/food';
import { fmtKm, km } from '../lib/geo';
import { directionsUrl, youtubeSearchUrl } from '../lib/links';
import { schedule } from '../lib/trip';
import { MONTHS } from '../lib/seasons';
import { useReveal } from '../lib/motion';
import { HEALTH, S } from '../data/advice';
import { Icon } from '../components/Icon';
import { MapView, type MapWalkStop } from '../components/MapView';
import { PlaceLabel, VegBadge } from '../components/PlaceBits';
import { SourceLinks, TipList } from '../components/Advice';
import { REGION_TITLES } from './HomePage';
import { PageHero } from '../components/PageHero';

function Credit({ photo }: { photo?: Dish['photo'] }) {
  if (!photo) return null;
  return <p className="credit">Photo: <a href={photo.page} target="_blank" rel="noopener noreferrer">{photo.author}</a>, {photo.license}</p>;
}

function DishCard({ dish, d, month }: { dish: Dish; d: Destination; month: number }) {
  const now = inSeason(dish, month);
  return (
    <article className={'dish' + (now ? ' is-season' : '')} data-dish={dish.name} data-reveal>
      <div className="dish-photo">
        {dish.photo ? <img src={dish.photo.src} alt={dish.name} loading="lazy" decoding="async" /> : <span className="dish-none"><Icon name="food" /></span>}
        <span className="dish-meal">{MEAL_LABEL[dish.meal]}</span>
      </div>
      <div className="dish-body">
        <h3>{dish.name}</h3>
        {dish.months && (
          <p className={'dish-season' + (now ? ' is-now' : '')}>
            <Icon name="calendar" />{now ? 'In season now' : 'In season'}: {dish.festival ? dish.festival + ', ' : ''}{monthsLabel(dish.months)}
          </p>
        )}
        <p className="dish-text">{dish.text}</p>
        {dish.season && <p className="dish-why">“{dish.season}”</p>}
        <div className="dish-links">
          <a className="btn btn-sm" href={youtubeSearchUrl(dish.name, d.name)} target="_blank" rel="noopener noreferrer"><Icon name="video" />Videos</a>
          {dish.url && <a className="btn btn-sm" href={dish.url} target="_blank" rel="noopener noreferrer"><Icon name="book" />Wikipedia</a>}
          {dish.wv && <a className="btn btn-sm" href={S[d.id as keyof typeof S]?.url || 'https://en.wikivoyage.org/'} target="_blank" rel="noopener noreferrer"><Icon name="book" />Wikivoyage</a>}
        </div>
        <Credit photo={dish.photo} />
      </div>
    </article>
  );
}

function FoodDay({ d, places, day, dishes, month }: {
  d: Destination; places: Map<string, Place>; day: { stops: Array<{ id: string; slot: FoodSlot }>; km: number }; dishes: Dish[]; month: number;
}) {
  const { openPlace } = useNav();
  const stops = day.stops.map((s) => ({ ...s, p: places.get(s.id) })).filter((s): s is typeof s & { p: Place } => !!s.p);
  const walk = useMemo<MapWalkStop[]>(() => stops.map((s, i) => ({ id: s.p.id, lat: s.p.lat, lon: s.p.lon, label: i + 1 + '. ' + SLOT[s.slot].label + ': ' + s.p.name })), [day]);
  return (
    <section className="panel food-day" aria-labelledby="food-day-h" id="food-day" data-reveal>
      <h2 id="food-day-h"><Icon name="route" />A day of food in {d.name}</h2>
      <p className="muted">From breakfast to dinner, each place near the one before: about {fmtKm(day.km)} in straight lines. Follow the arrows.</p>
      <div className="food-day-grid">
        <ol className="food-stops">
          {stops.map((s, i) => {
            const prev = stops[i - 1];
            const try_ = dishesFor(s.slot, dishes, month);
            return (
              <li key={s.id} className="food-stop" data-slot={s.slot}>
                <span className="food-n" aria-hidden="true">{i + 1}</span>
                <div className="food-stop-body">
                  <p className="food-when"><strong>{SLOT[s.slot].label}</strong> · {SLOT[s.slot].time}</p>
                  <button type="button" className="food-place" onClick={() => openPlace(d.id, s.p.id)}>
                    <PlaceLabel p={s.p} detail={(prev ? fmtKm(km(prev.p.lat, prev.p.lon, s.p.lat, s.p.lon)) + ' from stop ' + i : 'Start here')
                      + (s.p.info.hours ? ' · ' + s.p.info.hours : '')} />
                  </button>
                  <div className="food-stop-foot">
                    <VegBadge veg={s.p.info.veg} />
                    {try_.length > 0 && <span className="food-try">Try: {try_.map((x) => x.name).join(', ')}</span>}
                    <a className="link" href={directionsUrl(s.p.lat, s.p.lon)} target="_blank" rel="noopener noreferrer"><Icon name="nav" /><span>Directions</span></a>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
        <div className="food-map">
          <MapView id="food-map" label={'Map of a day of food in ' + d.name} walk={walk} walkKind="food" zoomTo="walk" fitKey={d.id + ':' + day.stops.length}
            onSelect={(id) => id && openPlace(d.id, id)} />
        </div>
      </div>
      <p className="fine">Picked from OpenStreetMap places near {d.hub}, favouring those the Wikivoyage guide recommends and leaving out chains.
        Hours change: check before you go.</p>
    </section>
  );
}

export function FoodPage({ dest }: { dest?: string }) {
  const { trip, lastDest } = useStore();
  const { openPlace } = useNav();
  const all = destinations();
  const regions = window.GHUMO_INDEX ? window.GHUMO_INDEX.regions : [];
  const id = dest && destination(dest) ? dest : (trip.stops[0]?.dest || lastDest || all[0]?.id);
  const d = destination(id)!;
  const st = useDestination(d.id);
  const root = useReveal<HTMLDivElement>();
  // The month that matters: when the trip is there, or else now.
  const stop = schedule(trip).stops.find((s) => s.dest === d.id && s.arrive);
  const month = stop?.arrive ? Number(stop.arrive.slice(5, 7)) : new Date().getMonth() + 1;
  const dishes = useMemo(() => sortDishes(d.food?.dishes || [], month), [d, month]);
  const places = useMemo(() => new Map((st.data?.places || []).map((p) => [p.id, p])), [st.data]);
  const food = st.data?.food;
  const best = (food?.best || []).map((x) => places.get(x)).filter((p): p is Place => !!p);
  const wv = new Set(food?.wv || []);
  const seasonNow = dishes.filter((x) => inSeason(x, month));

  return (
    <div className="page food-page" ref={root}>
      <PageHero className="food-head" photo={(d.food?.dishes || []).find((x) => x.photo)?.photo || d.photo} kicker="Food" icon="food" title={'Eat like a local in ' + d.name}>
        <p>What to eat and when, a day of food from breakfast to dinner, the best places, and where the food comes from.</p>
        <label className="food-pick">
          <span className="legend">Destination</span>
          <select id="food-dest" value={d.id} onChange={(e) => go('#/food/' + e.target.value)}>
            {regions.map((r) => (
              <optgroup key={r} label={REGION_TITLES[r]}>
                {all.filter((x) => x.region === r).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <p className="food-month muted" id="food-month">
          <Icon name="calendar" />{stop ? 'You are here in ' + MONTHS[month - 1] : MONTHS[month - 1] + ' (now)'}
          {seasonNow.length ? ': in season, ' + seasonNow.map((x) => x.name).join(', ') + '.' : '.'}
        </p>
      </PageHero>

      {st.status === 'loading' && <p className="muted">Loading places…</p>}
      {food?.day && <FoodDay d={d} places={places} day={food.day} dishes={d.food?.dishes || []} month={month} />}

      {dishes.length > 0 && (
        <section aria-labelledby="dishes-h" className="home-section">
          <div className="section-head" data-reveal>
            <p className="kicker">What to eat, and when</p>
            <h2 id="dishes-h">Dishes of {d.name}</h2>
            <p className="muted">Meal times are suggestions; seasons and festivals are only shown where the source says so.</p>
          </div>
          <div className="dishes" id="dishes">{dishes.map((x) => <DishCard key={x.name} dish={x} d={d} month={month} />)}</div>
        </section>
      )}

      {best.length > 0 && (
        <section className="panel food-best" aria-labelledby="best-eats-h" data-reveal>
          <h2 id="best-eats-h"><Icon name="star" />Best places to eat</h2>
          <ul className="rows" id="best-eats">
            {best.map((p) => (
              <li className="row" key={p.id}>
                <button type="button" className="row-main" onClick={() => openPlace(d.id, p.id)}><PlaceLabel p={p} detail={p.sub + ' · ' + fmtKm(p.km) + ' from ' + d.hub} /></button>
                {wv.has(p.id) && <span className="badge badge-id" title="Recommended in the Wikivoyage guide">Wikivoyage pick</span>}
                <VegBadge veg={p.info.veg} />
              </li>
            ))}
          </ul>
          <a className="btn btn-sm" href={'#/d/' + d.id}><Icon name="food" />All places to eat in {d.name}</a>
        </section>
      )}

      {d.food?.cuisine && (
        <section className="panel food-history" aria-labelledby="history-h" data-reveal>
          <h2 id="history-h"><Icon name="book" />Where the food comes from</h2>
          <div className="food-history-grid">
            {d.food.cuisine.photo && <img src={d.food.cuisine.photo.src} alt={d.food.cuisine.title} loading="lazy" />}
            <div>
              <h3>{d.food.cuisine.title}</h3>
              <p>{d.food.cuisine.text}</p>
              <p className="fine">From <a href={d.food.cuisine.url} target="_blank" rel="noopener noreferrer">Wikipedia: {d.food.cuisine.title}</a> (CC BY-SA 4.0), shortened.</p>
              <Credit photo={d.food.cuisine.photo} />
            </div>
          </div>
        </section>
      )}

      <section className="panel food-safe" aria-labelledby="safe-h" data-reveal>
        <h2 id="safe-h"><Icon name="shield" />Eat safely</h2>
        <TipList tips={[...HEALTH.filter((t) => /Tap water|stomach/.test(t.text)),
          { text: 'Busy places that cook to order are the safest bet; veg dishes are easiest on the stomach in your first days.' },
          ...(d.id === 'rishikesh' ? [{ text: 'Rishikesh is vegetarian: meat, fish, eggs and alcohol are not sold.', src: [S.rishikesh] }] : [])]} />
        <p className="fine">Dish summaries from Wikipedia (CC BY-SA 4.0); photos from Wikimedia Commons, credited on each.<SourceLinks src={[S.india]} /></p>
      </section>
    </div>
  );
}
