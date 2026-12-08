// What the browser tests do. Each step's `run` function is sent to the page and runs there, with `t` = the helpers below.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Pick real places from the generated data, so the tests follow the data when it is rebuilt.
const here = path.dirname(fileURLToPath(import.meta.url));
function readDest(id) {
  const js = fs.readFileSync(path.join(here, '..', '..', 'public', 'data', 'dest-' + id + '.js'), 'utf8');
  return JSON.parse(js.slice(js.indexOf('] = ') + 4, js.lastIndexOf(';')));
}
const JAIPUR = readDest('jaipur');
const seeable = JAIPUR.places.filter((p) => p.cat !== 'eat' && p.cat !== 'stay');
export const SAMPLE = seeable.find((p) => p.info.wikipedia) || seeable[0];
const INDEX = (() => {
  const js = fs.readFileSync(path.join(here, '..', '..', 'public', 'data', 'index.js'), 'utf8');
  return JSON.parse(js.slice(js.indexOf('window.GHUMO_INDEX = ') + 21, js.lastIndexOf(';')));
})();
const highlight = (dest, name) => INDEX.destinations.find((d) => d.id === dest).highlights.find((h) => h.name === name);
export const TAJ = highlight('agra', 'Taj Mahal');
export const HUMAYUN = highlight('delhi', "Humayun's Tomb");

// Runs in the page before the app's own scripts (injected over DevTools, so the app's CSP does not apply to it).
export const HELPERS = `
document.addEventListener('securitypolicyviolation', function (e) {
  console.error('CSP blocked ' + e.violatedDirective + ' ' + e.blockedURI);
});
window.__T = (function () {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  async function waitFor(fn, what, timeout) {
    const t0 = Date.now();
    let last;
    while (Date.now() - t0 < (timeout || 8000)) {
      try { last = await fn(); if (last) return last; } catch (e) { last = e; }
      await sleep(40);
    }
    const err = document.getElementById('err');
    throw new Error('Timed out waiting for ' + what + (err && !err.hidden ? ' (app error: ' + err.textContent + ')' : '') + (last instanceof Error ? ' (' + last.message + ')' : ''));
  }
  const find = (sel, text) => $$(sel).find((el) => visible(el) && (text == null || el.textContent.includes(text)));
  const setValue = (el, value) => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);  // so React sees the change
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const t = {
    sleep, $, $$, visible, waitFor, setValue,
    el: (sel, text, timeout) => waitFor(() => find(sel, text), sel + (text ? ' "' + text + '"' : ''), timeout),
    async click(sel, text) { const el = await t.el(sel, text); el.click(); await sleep(80); return el; },
    async fill(sel, value) { const el = await t.el(sel); el.focus(); setValue(el, value); await sleep(120); return el; },
    cards: () => $$('.place-card').filter(visible),
    sheetOpen: () => !!$('#sheet-root .sheet'),
    // Wait for animations that end (looping ones, like the flowing route lines, never do).
    settle: () => Promise.all(document.getAnimations().filter((a) => !a.effect || a.effect.getTiming().iterations !== Infinity)
      .map((a) => a.finished.catch(() => null))),
    localDay: () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); },
    text: (sel) => { const el = $(sel); return el ? el.textContent.trim() : ''; },
    stops: () => $$('.trip-stops .stop').map((s) => s.dataset.dest),
    // The home page shows up to 8 destinations of each region before "Show all".
    homeFirst: () => { const x = window.GHUMO_INDEX; return x.regions.reduce((n, r) => n + Math.min(8, x.destinations.filter((d) => d.region === r).length), 0); },
    homeCards: () => $$('section[aria-labelledby^="region-"] .dest-card').length,
    homeReady: () => t.homeCards() > 0 && t.homeCards() === t.homeFirst(),
    expect(cond, msg) { if (!cond) throw new Error('Expected: ' + msg); },
  };
  return t;
})();
`;

const phone = { width: 412, height: 900, mobile: true, scale: 2 };
const desktop = { width: 1440, height: 900, mobile: false, scale: 1 };

export const SCENARIOS = [
  {
    name: 'phone',
    viewport: phone,
    start: '#/',
    steps: [
      { title: 'Home lists every destination by region (8 each, then Show all), and popular routes', shot: 'home', run: async (t) => {
        await t.waitFor(() => t.homeReady(), 'the first destination cards of each region');
        const idx = window.GHUMO_INDEX, total = idx.destinations.length;
        t.expect(total >= 100, 'over a hundred destinations (' + total + ')');
        for (const r of ['North India', 'West India', 'Central India', 'East India', 'North-East India', 'South India']) {
          t.expect(t.$$('.region-section h2').some((h) => h.textContent === r), r + ' section');
        }
        const south = idx.destinations.filter((d) => d.region === 'South').length;
        await t.click('section[aria-labelledby="region-South"] .region-more', 'Show all ' + south);
        await t.waitFor(() => t.$$('#region-South-grid .dest-card').length === south, 'all ' + south + ' South India destinations');
        t.expect(t.$('section[aria-labelledby="region-South"] .region-more').getAttribute('aria-expanded') === 'true', 'the button says the list is open');
        await t.click('section[aria-labelledby="region-South"] .region-more', 'Show fewer');
        await t.waitFor(() => t.$$('#region-South-grid .dest-card').length === 8, 'back to the first 8');
        t.expect(t.$$('.route-card').length >= 6, 'popular routes');
        t.expect(t.text('.trip-pill') === 'Plan a trip', 'empty trip in the top bar');
        t.expect(document.title.startsWith('Plan your India trip'), 'page title');
        t.expect(t.$$('.hero-map .hm-city').length === 15 && t.$$('.hero-map .hm-dot-sm').length === total - 15, 'the opening map shows every destination, the classic 15 larger');
        t.expect(!!t.$('.hm-plane animateMotion mpath') && !!t.$('#hero-route animate'), 'a plane flies the route and draws it as it goes');
        t.expect(t.$$('.journey .step').length === 8 && t.$('.step.is-next').dataset.step === 'entry', 'eight steps, starting with checking you can go');
        t.expect(t.$$('#best-now .photo-card img').length === 6 && t.$$('#best-now .credit a').length === 6, 'photos with credits');
        t.expect(t.$('.top-start').getAttribute('href') === '#/start', 'a Start here link in the top bar');
      } },
      { title: 'Sections rise into view as you scroll', reload: '#/', run: async (t) => {
        await t.waitFor(() => t.homeReady(), 'the home page');
        t.expect(t.$('.home').classList.contains('reveal-on'), 'reveal is on (motion allowed)');
        const cards = t.$$('section[aria-labelledby="region-South"] .photo-card');
        t.expect(cards.every((c) => !c.classList.contains('is-in')), 'far sections wait below the fold');
        for (const c of [cards[0], cards[cards.length - 1]]) {
          c.scrollIntoView();
          await t.waitFor(() => c.classList.contains('is-in'), 'a South India card to rise in once scrolled to');
        }
        t.$('.view').scrollTo(0, 0);
      } },
      { title: 'Home follows the season and ranks places for any month', run: async (t) => {
        const season = { 12: 'Winter', 1: 'Winter', 2: 'Winter', 3: 'Summer', 4: 'Summer', 5: 'Summer', 10: 'After the monsoon', 11: 'After the monsoon' }[new Date().getMonth() + 1] || 'Monsoon';
        t.expect(t.text('.hero-season').startsWith(season + ' in India'), 'season named in the hero');
        t.expect(['winter', 'summer', 'monsoon', 'autumn'].includes(document.documentElement.dataset.season), 'season theme set');
        await t.click('.month-chip[data-month="7"]');
        await t.waitFor(() => t.text('#best-h') === 'Best places in July' && t.$$('#best-now .dest-card').length === 6, 'July ranking');
        const scores = t.$$('#best-now .dest-card .rate').map((r) => Number(/(\d+)% pleasant/.exec(r.textContent)[1]));
        t.expect(scores.every((v, i) => i === 0 || v <= scores[i - 1]), 'best first (' + scores.join(', ') + ')');
        t.expect(t.text('#routes-h') === 'Routes for July' && !!t.$('.route-card .rate'), 'routes rated for July');
        const plan = t.$('.hero .hero-actions .btn-primary'), cs = getComputedStyle(plan);
        t.expect(cs.backgroundColor === 'rgb(255, 255, 255)' && cs.color !== 'rgb(255, 255, 255)', 'the main hero button is readable (white with coloured text)');
        const search = getComputedStyle(t.$('.hero-search .btn-primary'));
        t.expect(search.backgroundColor !== search.color, 'the search button is readable');
        const dock = t.$('.tabs').getBoundingClientRect();
        t.expect(dock.bottom > innerHeight - 90 && dock.left > 0 && dock.right < innerWidth, 'on a phone the sections are a floating dock at the bottom');
        t.expect(t.$$('.scene .scene-band svg').length === 4 && !!t.$('.scene-train'), 'the moving Indian landscape is behind the page');
      } },
      { title: 'Jaipur shows places to see, nearest first', shot: 'dest', run: async (t) => {
        await t.click('.dest-card[data-dest="jaipur"]');
        await t.waitFor(() => location.hash === '#/d/jaipur' && t.cards().length >= 10, 'Jaipur places');
        t.expect(t.cards().every((c) => c.dataset.dest === 'jaipur'), 'every card is in Jaipur');
        t.expect(t.cards().every((c) => c.dataset.cat !== 'eat' && c.dataset.cat !== 'stay'), 'no food or stays in "To see"');
        const km = t.cards().map((c) => window.GHUMO_DEST.jaipur.places.find((p) => p.id === c.dataset.id).km);
        t.expect(km.every((v, i) => i === 0 || v >= km[i - 1]), 'sorted by distance from Hawa Mahal');
        t.expect(!t.visible(t.$('#map')), 'map hidden in list mode on a phone');
        t.expect(document.title.startsWith('Jaipur'), 'page title');
        const walk = window.GHUMO_INDEX.destinations.find((d) => d.id === 'jaipur').walk;
        t.expect(t.$$('#walk .walk-stop').length === walk.ids.length && t.text('#walk .walk-stop .card-sub') === 'Start here', 'famous places in a suggested order');
        t.expect(!!t.$('#guide [data-scam="gems"]') && /composite ticket/.test(t.text('#guide')), 'Jaipur\'s scams and tips, before you go');
        t.expect(t.$$('#guide .src a').length >= 3, 'every tip names its source');
        t.expect(t.$('#to-food').getAttribute('href') === '#/food/jaipur', 'a link to Jaipur\'s food');
      } },
      { title: 'When to go: a month-by-month chart with details and a table', run: async (t) => {
        await t.waitFor(() => t.$$('.when .mc-col').length === 12, '12 months');
        t.expect(/Best months: /.test(t.text('.when-sum')), 'best months summarised');
        const may = t.$$('.mc-col')[4];
        may.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await t.waitFor(() => t.text('.mc-readout').startsWith('May'), 'May details');
        t.expect(/very hot|hot and humid/.test(t.text('.mc-readout')), 'May in Jaipur is flagged as hot');
        t.expect(t.$$('.mc-table tbody tr').length === 12, 'table view with every month');
      } },
      { title: 'Guides and cars: nearby services', run: async (t) => {
        await t.el('.services h2', 'Guides and cars');
        t.expect(t.$$('.services .service-group').length >= 1, 'at least one group of services');
      } },
      { title: 'Traveller tips from Wikivoyage open and credit the source', run: async (t) => {
        const safe = await t.el('.tip[data-tip="safe"] summary', 'Stay safe');
        safe.click();
        await t.waitFor(() => t.$('.tip[data-tip="safe"]').open && t.text('.tip[data-tip="safe"] .tip-body').length > 200, 'Stay safe text');
        t.expect(!!t.$('.tips a[href^="https://en.wikivoyage.org/wiki/"]'), 'link to the Wikivoyage article');
        safe.click();
      } },
      { title: 'Category chips filter to food and to stays', run: async (t) => {
        await t.click('.chip[data-cat="eat"]');
        await t.waitFor(() => t.cards().length > 5 && t.cards().every((c) => c.dataset.cat === 'eat'), 'only places to eat');
        t.expect(/places to eat/.test(t.text('.ex-count')), 'count line says places to eat');
        await t.click('.chip[data-cat="stay"]');
        await t.waitFor(() => t.cards().length > 5 && t.cards().every((c) => c.dataset.cat === 'stay'), 'only stays');
        await t.click('.chip[data-cat="see"]');
        await t.waitFor(() => t.cards().every((c) => c.dataset.cat !== 'stay' && c.dataset.cat !== 'eat'), 'places to see again');
      } },
      { title: 'Search narrows the list, and can be cleared', run: async (t) => {
        await t.fill('#ex-q', 'fort');
        await t.waitFor(() => t.cards().length > 0 && t.cards().every((c) => /fort/i.test(c.textContent)), 'only forts');
        await t.fill('#ex-q', 'zzqxv');
        await t.el('.empty', 'Nothing matches');
        await t.click('.empty .btn', 'Clear search');
        await t.waitFor(() => t.cards().length >= 10 && t.$('#ex-q').value === '', 'the full list again');
      } },
      { title: 'Map mode shows the places on a map', shot: 'map', run: async (t) => {
        await t.click('.seg-mode button[data-mode="map"]');
        await t.waitFor(() => location.hash === '#/d/jaipur/map' && t.visible(t.$('#map .leaflet-pane')), 'the map');
        await t.waitFor(() => Number(t.$('#map').dataset.markers) >= 10, 'markers on the map');
        t.expect(t.text('.leaflet-control-attribution').includes('OpenStreetMap'), 'OpenStreetMap credit');
        const n = window.GHUMO_INDEX.destinations.find((d) => d.id === 'jaipur').walk.ids.length;
        await t.waitFor(() => Number(t.$('#map').dataset.walk) === n && t.$$('#map .walk-pin').length === n, 'numbered pins for the suggested order');
        const line = t.$('#map path.route-flow.route-walk');
        t.expect(line && line.getAttribute('marker-mid') === 'url(#arrow-walk)' && line.getAttribute('marker-end') === 'url(#arrow-walk)', 'arrowheads along the route');
        t.expect(!!t.$('#ghumo-arrows marker#arrow-walk'), 'the arrowhead is defined');
        t.expect(getComputedStyle(line).animationName === 'route-flow', 'the route line flows');
        t.expect(t.visible(t.$('#walk-legend')) && /Suggested order/.test(t.text('#walk-legend')), 'a legend explains the line');
        // The map was hidden (list mode) when the places loaded: it must still open on them, not on an empty corner.
        const box = t.$('#map').getBoundingClientRect();
        const pins = () => t.$$('#map .walk-pin').map((p) => p.getBoundingClientRect());
        const shown = pins().filter((b) => b.left >= box.left && b.right <= box.right && b.top >= box.top && b.bottom <= box.bottom);
        t.expect(shown.length === n, 'the route is in view after switching from the list (' + shown.length + ' of ' + n + ')');
        const spread = () => { const b = pins(); return Math.max(...b.map((x) => x.left)) - Math.min(...b.map((x) => x.left)) + Math.max(...b.map((x) => x.top)) - Math.min(...b.map((x) => x.top)); };
        const close = spread();
        await t.click('#walk-zoom', 'All places');
        await t.waitFor(() => spread() < close / 1.5, 'All places zooms out to every place');
        await t.click('#walk-zoom', 'Zoom');
        await t.waitFor(() => Math.abs(spread() - close) < 3, 'Zoom brings the route back');
        await t.click('#walk-legend button', 'Hide');
        await t.waitFor(() => t.$('#map').dataset.walk === '0' && !t.$('#map .walk-pin'), 'the route hidden');
        await t.click('#walk-legend button', 'Show');
        await t.waitFor(() => Number(t.$('#map').dataset.walk) === n, 'the route back');
        let note = 'map tiles loaded';
        try { await t.waitFor(() => t.$$('.leaflet-tile-loaded').length >= 4, 'map tiles', 10000); } catch (e) { note = 'map tiles did NOT load (offline or blocked)'; }
        return { note };
      } },
      { title: 'Filters stay the same when switching between map and list', run: async (t) => {
        await t.click('.chip[data-cat="eat"]');
        const eat = Number(t.text('.chip[data-cat="eat"] .n'));
        await t.waitFor(() => Number(t.$('#map').dataset.markers) === Math.min(eat, 1500), 'only food on the map');
        await t.click('.seg-mode button[data-mode="list"]');
        await t.waitFor(() => location.hash === '#/d/jaipur' && t.cards().length > 0 && t.cards().every((c) => c.dataset.cat === 'eat'), 'still only food in the list');
        t.expect(t.$('.chip[data-cat="eat"]').getAttribute('aria-pressed') === 'true', 'Eat still chosen');
        await t.click('.chip[data-cat="see"]');
      } },
      { title: 'Place details: directions, food nearby, videos', shot: 'place', arg: SAMPLE.id, run: async (t, id) => {
        await t.click('.seg-mode button[data-mode="list"]');
        await t.fill('#ex-q', window.GHUMO_DEST.jaipur.places.find((p) => p.id === id).name);
        await t.click('.place-card[data-id="' + id + '"] .card-main');
        await t.waitFor(() => t.sheetOpen() && location.hash === '#/d/jaipur?place=jaipur.' + id, 'the details sheet');
        const p = window.GHUMO_DEST.jaipur.places.find((x) => x.id === id);
        t.expect(t.text('#sheet-title') === p.name, 'title is the place name');
        const dir = await t.el('.sheet a.btn-primary', 'Directions');
        t.expect(dir.href === 'https://www.google.com/maps/dir/?api=1&destination=' + p.lat + ',' + p.lon, 'directions go to the place');
        t.expect(t.text('.sheet').includes('Places to eat nearby'), 'a places-to-eat section');
        t.expect(!!t.$('.sheet a.video-btn[href^="https://www.youtube.com/results?search_query="]'), 'a YouTube link');
        t.expect(document.activeElement === t.$('.sheet'), 'focus moved into the sheet');
      } },
      { title: 'Saving a place, then closing the sheet', arg: SAMPLE.id, run: async (t) => {
        await t.click('.sheet .save-text');
        await t.waitFor(() => t.$('.sheet .save-text').getAttribute('aria-pressed') === 'true', 'the Saved button');
        await t.click('.sheet-close');
        await t.waitFor(() => !t.sheetOpen() && location.hash === '#/d/jaipur', 'the sheet to close');
      } },
      { title: 'Adding Jaipur to the trip from its page', run: async (t) => {
        await t.click('.ex-hero .add-trip', 'Add to trip');
        await t.waitFor(() => t.text('.trip-pill') === 'My trip · 1 stop' && t.text('.ex-hero .add-trip').includes('In your trip'), 'Jaipur in the trip');
      } },
      { title: 'The trip shows Jaipur with the saved place', arg: SAMPLE.id, run: async (t, id) => {
        await t.click('.tab[data-tab="trip"]');
        await t.waitFor(() => t.stops().join() === 'jaipur', 'one stop: Jaipur');
        const name = window.GHUMO_DEST.jaipur.places.find((p) => p.id === id).name;
        t.expect(t.text('.stop[data-dest="jaipur"] .stop-places').includes(name), 'saved place listed under Jaipur');
      } },
      { title: 'A popular route replaces the trip, with undo', run: async (t) => {
        await t.click('.route-card[data-route="golden-triangle"] .btn', 'Use this route');
        await t.waitFor(() => t.stops().join() === 'delhi,agra,jaipur', 'Delhi, Agra, Jaipur');
        await t.el('.toast', 'Golden Triangle');
        t.expect(!!t.$('.toast .toast-action'), 'an Undo button');
      } },
      { title: 'The trip plan can be downloaded only once the trip has a start date', run: async (t) => {
        t.expect(t.$('#to-doc').classList.contains('is-disabled') && t.$('#to-doc').tagName === 'SPAN', 'download is switched off without a start date');
        t.expect(/Add a start date to download your complete plan/.test(t.text('.trip-next')), 'and says why');
      } },
      { title: 'A start date gives every stop its dates', shot: 'trip', run: async (t) => {
        await t.fill('#trip-start', '2027-03-12');
        await t.waitFor(() => t.text('#trip-total').includes('12 Mar 2027 – 18 Mar 2027'), 'trip dates');
        t.expect(t.text('.stop[data-dest="delhi"] .stop-dates') === 'Fri 12 Mar → Mon 15 Mar', 'Delhi dates');
        t.expect(t.text('.stop[data-dest="agra"] .stop-dates') === 'Mon 15 Mar → Tue 16 Mar', 'Agra dates');
        t.expect(t.$$('.leg').length === 2, 'two travel legs');
        t.expect(t.text('.leg').includes('Delhi → Agra') && /km/.test(t.text('.leg .leg-sum')), 'leg distance');
        t.expect(!!t.$('.leg a[href="https://www.irctc.co.in/nget/train-search"]'), 'train booking link');
        await t.waitFor(() => t.$$('#trip-map .stop-pin').length === 3, 'three numbered pins on the route map');
        t.expect(t.$('#trip-map path.route-flow.route-trip').getAttribute('marker-mid') === 'url(#arrow-trip)', 'arrows between the cities');
        t.expect(!!t.$('#pace [data-note="pace"]') && /Agra/.test(t.text('#pace [data-note="short"]')), 'the pace check flags a fast trip and the one-night stop');
        if (t.localDay() <= '2027-03-15') t.expect(!!t.$('.stop[data-dest="delhi"] [data-note="biennale"]'), 'Delhi\'s monument pass is flagged for these dates');
        t.expect(!!t.$('.leg [data-note="day"]') && !!t.$('.leg [data-note="opens"]'), 'long drives by day, and when train bookings open');
        t.expect(/in Mar/.test(t.text('.stop[data-dest="delhi"] .stop-season')), 'each stop says how good March is there');
      } },
      { title: 'Nights, order and remove (with undo) update the dates', run: async (t) => {
        await t.click('.stop[data-dest="delhi"] button[aria-label="One night more in Delhi"]');
        await t.waitFor(() => t.text('#trip-total').includes('7 nights') && t.text('#trip-total').includes('19 Mar 2027'), '7 nights');
        await t.click('.stop[data-dest="agra"] button[aria-label="Move Agra earlier"]');
        await t.waitFor(() => t.stops().join() === 'agra,delhi,jaipur', 'Agra first');
        await t.click('.stop[data-dest="delhi"] button[aria-label="Remove Delhi"]');
        await t.waitFor(() => t.stops().join() === 'agra,jaipur', 'Delhi removed');
        await t.el('.toast', 'Delhi removed');
        t.expect(t.$$('.toast').length === 1, 'only the latest toast is shown');
        await t.click('.toast .toast-action', 'Undo');
        await t.waitFor(() => t.stops().join() === 'agra,delhi,jaipur', 'Delhi back after undo');
      } },
      { title: 'The trip survives a reload', reload: '#/trip', run: async (t) => {
        await t.waitFor(() => t.stops().join() === 'agra,delhi,jaipur' && t.$('#trip-start').value === '2027-03-12', 'same trip after reload');
        t.expect(t.text('.trip-pill') === 'My trip · 3 stops', 'top bar shows 3 stops');
      } },
      { title: 'The whole trip on one page: PDF and calendar downloads', shot: 'plan', pdf: 'plan', run: async (t) => {
        await t.click('#to-doc', 'Download my trip');
        await t.waitFor(() => location.hash === '#/trip/plan' && !!t.$('#trip-doc'), 'the trip plan');
        t.expect(t.$$('.doc-route tbody tr:not(.doc-leg)').length === 3 && t.$$('.doc-leg').length === 2, 'three cities and the two journeys between them');
        t.expect(t.$$('.doc-days > li').length >= 7 && /Day 1 · Fri 12 Mar/.test(t.text('.doc-days')), 'every day, with its date');
        t.expect(!/Taj Mahal/.test(t.text('.doc-days > li:first-child')) && /Before you leave Agra: Taj Mahal at sunrise \(closed on Fridays\)/.test(t.text('.doc-days')),
          'one night in Agra on a Friday: the Taj Mahal moves to sunrise on the way out');
        t.expect(t.$$('.doc-checks li').length >= 10 && /e-Visa/.test(t.text('#trip-doc')), 'the bookings, in order');
        t.expect(/112/.test(t.text('.doc-sos')) && /1363/.test(t.text('.doc-sos')), 'emergency numbers');
        t.expect(!!t.$('#doc-pdf') && !!t.$('#doc-ics'), 'a PDF and a calendar button');
        // Catch the calendar file, and stop the download itself (no file lands in the Downloads folder).
        const make = URL.createObjectURL, click = HTMLAnchorElement.prototype.click;
        let file = null, saveAs = '';
        URL.createObjectURL = (b) => { file = b; return make.call(URL, b); };
        HTMLAnchorElement.prototype.click = function () { if (this.download) { saveAs = this.download; return; } return click.call(this); };
        try { await t.click('#doc-ics'); } finally { URL.createObjectURL = make; HTMLAnchorElement.prototype.click = click; }
        const ics = file ? await file.text() : '';
        t.expect(/\.ics$/.test(saveAs), 'saved as an .ics file');
        t.expect(ics.startsWith('BEGIN:VCALENDAR') && /SUMMARY:Delhi · \d nights/.test(ics) && /SUMMARY:Travel: /.test(ics), 'the calendar file holds the stays and travel days');
      } },
      { title: 'Sign in opens a window over the page: Google, or email and password', shot: 'signin', run: async (t) => {
        const backend = /supabase\.co/.test(document.querySelector('meta[http-equiv="Content-Security-Policy"]').content);
        if (!backend) { t.expect(!t.$('#top-account'), 'no sign-in without a backend'); return; }
        t.expect(/Sign in/.test(t.text('#top-account')), 'a Sign in button in the top bar');
        await t.click('#top-account');
        await t.waitFor(() => t.$('dialog.auth-dialog').open && t.text('#auth-title') === 'Sign in', 'the sign-in window opens, the page stays');
        t.expect(location.hash === '#/trip/plan', 'on the same page');
        t.expect(/Sign in with Google/.test(t.text('#auth-google')) && !!t.$('#auth-email') && !!t.$('#auth-password') && !!t.$('#auth-forgot'),
          'Google, email and password, and a forgotten-password link');
        t.expect(/Signing in works on the website/.test(t.text('.auth-box')) && t.$('#auth-submit').disabled, 'from a file, it says sign-in works on the website');
      } },
      { title: 'New users switch to sign up: name, email and password, or Google', run: async (t) => {
        if (!t.$('dialog.auth-dialog')) return;
        await t.click('#auth-to-signup');
        await t.waitFor(() => t.text('#auth-title') === 'Create your account' && !!t.$('#auth-name') && !!t.$('#auth-email') && !!t.$('#auth-password'), 'the sign-up window');
        t.expect(/Sign up with Google/.test(t.text('#auth-google')) && /At least 8 characters/.test(t.text('.auth-form')), 'Google too, and the password rule');
        await t.click('#auth-to-signin');
        await t.waitFor(() => t.text('#auth-title') === 'Sign in', 'and back to sign in');
        await t.click('.auth-x');
        await t.waitFor(() => !t.$('dialog.auth-dialog').open, 'the window closes');
        await t.click('.doc-actions .back-link', 'My trip');
        await t.waitFor(() => location.hash === '#/trip', 'back to the trip');
      } },
      { title: 'Travel style is remembered', run: async (t) => {
        await t.click('.style-panel summary');
        await t.click('.style-panel .opt span', 'Solo');
        await t.click('.style-panel .opt span', 'Yoga & spiritual');
      } },
      { title: 'Travel style after a reload', reload: '#/trip', run: async (t) => {
        await t.click('.style-panel summary');
        await t.waitFor(() => t.$('input[name="group"][value="solo"]').checked && t.$('input[name="interests"][value="spiritual"]').checked, 'Solo and Yoga still ticked');
      } },
      { title: 'Start here: eight steps in order, done ones ticked, with dates', run: async (t) => {
        await t.click('.top-start');
        await t.waitFor(() => location.hash === '#/start' && t.$$('.journey .step').length === 8, 'the eight steps');
        t.expect(document.title.startsWith('Start here'), 'page title');
        t.expect(t.$('.step[data-step="where"]').classList.contains('step-done') && t.$('.step[data-step="route"]').classList.contains('step-done'), 'where and route done (the trip has stops and dates)');
        t.expect(t.$('.step.is-next').dataset.step === 'entry', 'next: check you can go');
        t.expect(t.text('.step[data-step="book"] .step-note') === '0 of 22 done', 'the checklist has 22 things for this trip');
        t.expect(t.text('.step[data-step="book"] .step-when').includes('e-Visa between 12 Nov 2026 and 8 Mar 2027'), 'each step says when to do it');
        t.expect(t.text('.step[data-step="arrive"] .step-when').includes('health form on Thu 11 Mar'), 'the arrival forms have their days');
      } },
      { title: 'Get ready: entry rules with official sources, and ticks', shot: 'ready', run: async (t) => {
        await t.click('.step.is-next .btn', 'Check my entry');
        await t.waitFor(() => location.hash === '#/ready', 'Get ready');
        t.setValue(t.$('#passport-kind'), 'other');
        await t.waitFor(() => t.text('#entry-result').startsWith('Apply for an e-Visa'), 'the entry check answers for this passport');
        t.setValue(t.$('#passport-kind'), 'pakistan');
        await t.waitFor(() => /regular visa at an Indian mission/.test(t.text('#entry-result')), 'and warns when the e-Visa is not possible');
        t.setValue(t.$('#passport-kind'), 'other');
        t.expect(/at least 4 days before you arrive/.test(t.text('#ready-visa')), 'when to apply for the e-Visa');
        t.expect(!!t.$('#ready-visa a[href="https://indianvisaonline.gov.in/evisa/tvoa.html"]'), 'link to the official e-Visa site');
        t.expect(/72 hours before you land/.test(t.text('#ready-land')) && /up to 24 hours before arrival/.test(t.text('#ready-land')), 'the arrival card and the health declaration');
        t.expect(/Aadhaar/.test(t.text('#ready-trains')) && /₹10,000/.test(t.text('#ready-money')), 'trains for foreigners, and cash machines');
        t.expect(t.$$('.topic').every((x) => /Checked 5 Dec 2026/.test(x.textContent)), 'every topic says when it was checked');
        await t.click('[data-tick="visa"] input');
        await t.click('[data-tick="passport"] input');
        await t.waitFor(() => t.$('[data-tick="visa"] input').checked && t.$('[data-tick="passport"] input').checked, 'both ticked');
      } },
      { title: 'Book: every booking from the route, in order, with due dates', shot: 'book', run: async (t) => {
        await t.click('.tab[data-tab="trip"]');
        await t.waitFor(() => /19 of 22 things left/.test(t.text('.trip-next')), 'the trip says what is left to book');
        await t.click('#to-book', 'Book everything');
        await t.waitFor(() => location.hash === '#/book' && t.text('#book-progress') === '3 of 22 done', 'the checklist, with the Get ready ticks');
        t.expect(t.text('#do-next li button') === 'Book your flight to Agra', 'what to do next: flights first');
        t.expect(t.$$('.check-group').length === 4, 'four groups, in order');
        t.expect(t.$('[data-check="visa"]').classList.contains('is-done'), 'the e-Visa ticked on Get ready is ticked here');
        t.expect(t.$$('[data-check^="stay-"]').length === 3 && t.$$('[data-check^="leg-"]').length === 2, 'a stay per city and a ride between each');
        t.expect(t.text('[data-check^="stay-"] strong') === 'Book 1 night in Agra', 'first stay: Agra');
        t.expect(!!t.$('[data-check^="stay-"] a[href*="checkin=2027-03-12&checkout=2027-03-13"]'), 'Booking.com search with the right dates');
        t.expect(t.$$('[data-check^="leg-"] strong').map((x) => x.textContent).join(' | ') === 'Agra → Delhi on Sat 13 Mar | Delhi → Jaipur on Wed 17 Mar', 'legs with their days');
        if (t.localDay() <= '2027-02-21') t.expect(t.text('[data-check="flight-in"] .due') === 'By Fri 12 Mar', 'the flight in is due by the start date');
        t.expect(/Travel by day/.test(t.text('[data-check^="leg-"]')), 'road legs say to travel by day');
        t.expect(!!t.$('[data-check="air-suvidha"] a[href="https://airsuvidha.civilaviation.gov.in/"]'), 'the health declaration, with its official site only');
        await t.click('[data-check="flight-in"] input');
        await t.waitFor(() => t.text('#book-progress') === '4 of 22 done' && t.$('.progress-fill').classList.contains('p20'), 'progress moves');
      } },
      { title: 'Ticks are remembered, and Start here shows the progress', reload: '#/book', shot: 'start', run: async (t) => {
        await t.waitFor(() => t.text('#book-progress') === '4 of 22 done' && t.$('[data-check="flight-in"] input').checked, 'same ticks after a reload');
        location.hash = '#/start';
        await t.waitFor(() => t.$('.step.is-next') && t.$('.step.is-next').dataset.step === 'book', 'next: book everything');
        t.expect(t.$('.step[data-step="entry"]').classList.contains('step-done'), 'entry checked');
        t.expect(t.text('.step[data-step="book"] .step-note') === '4 of 22 done', 'book progress');
      } },
      { title: 'Arrive: the last 3 days and the airport, in order', shot: 'arrive', run: async (t) => {
        location.hash = '#/arrive';
        await t.waitFor(() => t.$$('.arrive-step').length === 6, 'six arrival steps');
        t.expect(/on Thu 11 Mar/.test(t.text('[data-arrive="air-suvidha"] .arrive-when')), 'the health form on the day before landing');
        t.expect(t.$$('#touts-h ~ .scams .scam').length === 4, 'what touts say at airports, and what to do');
        await t.click('[data-arrive="arrival-plan"] input');
        await t.waitFor(() => t.$('[data-arrive="arrival-plan"]').classList.contains('is-done'), 'the airport plan ticked');
      } },
      { title: 'People asks for a traveller profile first', run: async (t) => {
        await t.click('.tab[data-tab="people"]');
        await t.el('.cta-panel h2', 'Create your traveller profile');
        t.expect(t.text('.demo-note').startsWith('Demo mode'), 'demo mode is clearly labelled');
        t.expect(!t.$('.match'), 'no matches before a profile exists');
      } },
      { title: 'Creating a profile', run: async (t) => {
        await t.click('.cta-panel a', 'Create profile');
        await t.waitFor(() => location.hash === '#/profile', 'the profile form');
        t.expect(t.$('button[type="submit"]').disabled, 'cannot save an empty profile');
        await t.fill('#pf-name', 'Asha');
        await t.fill('#pf-country', 'Canada');
        t.setValue(t.$('#pf-gender'), 'woman');
        await t.waitFor(() => !t.$('button[type="submit"]').disabled && t.text('.profile-page').includes('Only women can send me requests'), 'women-only option for women');
        await t.click('button[type="submit"]', 'Save profile');
        await t.waitFor(() => location.hash === '#/people' && t.text('.me-card').includes('Asha'), 'back on People with the profile');
      } },
      { title: 'Matches share dates with you, best first, and say why', shot: 'people', run: async (t) => {
        await t.waitFor(() => t.$$('.match').length >= 3, 'at least 3 matches');
        const scores = t.$$('.match .score').map((s) => Number(s.textContent));
        t.expect(scores.every((v, i) => i === 0 || v <= scores[i - 1]), 'sorted by score (' + scores.join(', ') + ')');
        t.expect(t.$$('.match').every((m) => /^In .+ with you /.test(m.querySelector('.reasons li').textContent)), 'every match starts with when and where you overlap');
        t.expect(t.$$('.match').every((m) => m.querySelector('.badge-demo')), 'demo travellers are marked');
        t.expect(t.$$('.group-card').length >= 2, 'group chats for the stops of the trip');
      } },
      { title: 'Date flexibility changes who matches', run: async (t) => {
        const before = t.$$('.match').length;
        t.setValue(t.$('#flt-flex'), '0');
        await t.sleep(150);
        const exact = t.$$('.match').length;
        t.setValue(t.$('#flt-flex'), '7');
        await t.sleep(150);
        const week = t.$$('.match').length;
        t.expect(exact <= before && before <= week, 'exact ' + exact + ' ≤ ±1 day ' + before + ' ≤ ±1 week ' + week);
        t.setValue(t.$('#flt-flex'), '1');
        await t.waitFor(() => t.$$('.match').length === before, 'back to ±1 day');
      } },
      { title: 'Saying hello sends a request, then the demo traveller accepts and replies', shot: 'chat', run: async (t) => {
        const card = t.$$('.match').find((m) => m.querySelector('.btn-primary'));
        const name = card.querySelector('.match-who strong').textContent;
        card.querySelector('.btn-primary').click();
        const box = await t.el('#hello-text');
        t.expect(box.value.startsWith('Hi ' + name), 'a friendly first message is ready');
        await t.click('.sheet .btn-primary', 'Send request');
        await t.waitFor(() => location.hash.startsWith('#/chats/') && t.text('.request-bar').includes('Waiting for ' + name), 'request sent');
        t.expect(t.$('#composer-text').disabled, 'no more messages until they accept');
        await t.waitFor(() => t.text('.messages').includes(name + ' accepted') && t.$$('.msg:not(.mine) .bubble').length >= 1, 'accepted and replied', 9000);
        t.expect(t.text('.msg:not(.mine) .msg-meta').includes('demo reply'), 'demo replies are labelled');
        t.expect(!t.$('#composer-text').disabled, 'can chat now');
        await t.fill('#composer-text', 'Great! Shall we see Amber Fort early?');
        await t.click('.composer button[type="submit"]');
        await t.waitFor(() => t.$$('.msg.mine .bubble').some((b) => b.textContent.includes('Amber Fort early')), 'my message');
      } },
      { title: 'Sharing my route and proposing a meetup', run: async (t) => {
        await t.click('.composer-tools .btn', 'Share my route');
        await t.waitFor(() => t.$('.msg.mine .route-msg') && t.text('.msg.mine .route-msg').includes('Your route'), 'my route card');
        await t.click('.composer-tools .btn', 'Propose a meetup');
        await t.el('#sheet-title', 'Propose a meetup');
        await t.waitFor(() => t.$$('.place-pick .row-main').length > 0, 'places to choose from');
        const place = t.$('.place-pick .card-name').textContent;
        t.$('.place-pick .row-main').click();
        await t.sleep(80);
        await t.click('.sheet .btn-primary', 'Send proposal');
        await t.waitFor(() => t.$('.msg.mine .meetup-msg') && t.text('.msg.mine .meetup-msg').includes('Meet at ' + place), 'meetup card');
        await t.waitFor(() => t.text('.msg.mine .meetup-msg .rsvp-count').startsWith('2 going'), 'the other traveller is going too', 9000);
      } },
      { title: 'An incoming request can be accepted', run: async (t) => {
        await t.click('.tab[data-tab="chats"]');
        await t.el('#req-h', 'Requests');
        await t.click('section[aria-labelledby="req-h"] .chat-row');
        await t.el('.request-bar .btn-primary', 'Accept');
        await t.click('.request-bar .btn-primary', 'Accept');
        await t.waitFor(() => t.text('.messages').includes('You accepted') && !t.$('#composer-text').disabled, 'accepted');
      } },
      { title: 'Joining a group chat, with an unread badge for new messages', run: async (t) => {
        location.hash = '#/people';
        const btn = await t.el('.group-card .btn', 'Join group');
        btn.click();
        await t.waitFor(() => location.hash.startsWith('#/chats/group-') && t.text('.messages').includes('You joined'), 'group joined');
        location.hash = '#/people';
        await t.waitFor(() => t.$('.tab-badge') && Number(t.text('.tab-badge')) >= 1, 'unread badge', 9000);
        t.expect(document.title.startsWith('('), 'unread count in the page title');
      } },
      { title: 'Reporting and blocking a traveller', run: async (t) => {
        await t.click('.tab[data-tab="chats"]');
        const rows = () => t.$$('.chat-row').filter((r) => !r.dataset.conv.startsWith('group-'));
        await t.waitFor(() => rows().length >= 1, 'direct chats');
        const before = rows().length;
        rows()[0].click();
        await t.el('.chat-head .menu summary');
        t.$('.chat-head .menu summary').click();
        await t.click('.menu-pop button', 'Report');
        await t.el('#sheet-title', 'Report');
        await t.click('.sheet .btn-primary', 'Send report');
        await t.waitFor(() => location.hash === '#/chats' && t.$('.toast') && t.text('.toast').includes('blocked'), 'reported and blocked');
        await t.waitFor(() => rows().length === before - 1, 'the chat is gone');
      } },
      { title: 'Safety: call 112, helplines and the nearest help', shot: 'safety', run: async (t) => {
        await t.click('.tab[data-tab="safety"]');
        await t.el('a.sos-btn[href="tel:112"]', 'Call 112');
        t.expect(t.$$('.line').length >= 5, 'helpline numbers');
        t.expect(t.$$('#scams .scam').length >= 12 && t.$$('#what-if .tip-topic').length >= 9, 'scams to know, and what to do if something goes wrong');
        t.$('#if-bitten summary').click();
        await t.waitFor(() => /15 minutes/.test(t.text('#if-bitten')), 'what to do after an animal bite');
        await t.fill('#ride-plate', 'DL 1C AB 1234');
        await t.click('.ride-form button[type="submit"]');
        await t.waitFor(() => t.text('.rides li').startsWith('DL 1C AB 1234'), 'the ride is noted on this phone');
        await t.waitFor(() => t.$('#safety-dest').value === 'jaipur' && t.$$('#near .help-row').length >= 3, 'hospitals near Jaipur');
        await t.click('#near .seg button[data-kind="police"]');
        await t.waitFor(() => t.$$('#near .help-row').length >= 1 && t.$$('#near .help-row').every((r) => /Police/.test(r.textContent)), 'police stations');
        t.setValue(t.$('#safety-dest'), 'hampi');
        await t.waitFor(() => t.$$('#near .help-row').length >= 1 && t.text('#near').includes('Hampi'), 'police near Hampi');
        t.expect(document.querySelectorAll('[id]').length === new Set(t.$$('[id]').map((e) => e.id)).size, 'no two elements share an id');
      } },
      { title: 'India at a glance: numbers and the seasons heatmap', run: async (t) => {
        await t.click('.tab[data-tab="india"]');
        await t.waitFor(() => t.$$('.stat').length === 5, 'five stat tiles');
        t.expect(t.$$('.stat-n').every((s) => Number(s.textContent.replace(/,/g, '')) > 0), 'every number is filled in');
        t.expect(t.$$('.hm-row').length === 15 && t.$$('.hm-cell').length === 180, '15 destinations × 12 months');
        t.$$('.hm-row')[0].querySelectorAll('.hm-cell')[0].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await t.waitFor(() => /January: \d+% pleasant days/.test(t.text('.hm-readout')), 'cell details');
        t.expect(t.$$('.heatmap tbody tr').length === 15, 'table view');
        const southRows = window.GHUMO_INDEX.destinations.filter((d) => d.region === 'South' && d.months.length === 12).length;
        await t.click('#heat-pick button[data-pick="South"]');
        await t.waitFor(() => t.$$('.hm-row').length === southRows && t.$$('.heatmap tbody tr').length === southRows, 'South India in the chart (' + southRows + ')');
        const cut = t.$$('.hm-name').filter((n) => n.getBBox().x < 0).map((n) => n.textContent + ' (' + n.getBBox().x.toFixed(1) + ')');
        t.expect(!cut.length, 'every name fits beside its row; cut off: ' + cut.join(', '));
        await t.click('#heat-pick button[data-pick="classic"]');
        await t.waitFor(() => t.$$('.hm-row').length === 15, 'back to the classic 15');
        t.expect(t.$('#fly-map').dataset.base === 'satellite', 'satellite view by default');
      } },
      { title: 'The fly-over goes from place to place, with history and highlights', shot: 'india', run: async (t) => {
        await t.click('#fly-play', 'Start the fly-over');
        await t.waitFor(() => t.$('.tour-card[data-dest="rishikesh"]') && t.text('.tour-card').includes('History'), 'first stop: Rishikesh, with its history', 5000);
        t.expect(t.text('.tour-step') === '1 of 15', 'step counter');
        t.expect(t.text('.tour-card').includes('Wikipedia'), 'history is credited');
        await t.waitFor(() => Number(t.$('#fly-map').dataset.spots) >= 1, 'highlights on the map');
        await t.waitFor(() => t.$('.tour-card[data-dest="delhi"]'), 'moves on to Delhi by itself', 16000);
        await t.click('#fly-play', 'Pause');
        await t.click('.fly-controls button[aria-label="Next destination"]');
        await t.waitFor(() => t.$('.tour-card[data-dest="agra"]') && t.text('.tour-spots').includes('Taj Mahal'), 'Agra with the Taj Mahal');
        await t.waitFor(() => Number(t.$('#fly-map').dataset.walk) >= 2 && t.$('#fly-map path.route-walk') && t.$$('#fly-map .walk-pin').length >= 2, 'the famous places of Agra joined in order, with arrows');
        t.expect(t.$('.tour-actions a').getAttribute('href') === '#/d/agra', 'explore link');
        await t.click('.tour-spots .chip', 'Taj Mahal');
        await t.click('.fly-controls .seg button', 'Map');
        await t.waitFor(() => t.$('#fly-map').dataset.base === 'streets', 'street map');
        await t.click('.fly-controls .btn', 'All of India');
        await t.waitFor(() => t.$('.tour-intro'), 'back to all of India');
        await t.click('.fly-controls .seg button', 'Satellite');
      } },
      { title: 'The fly-over shows one region at a time', run: async (t) => {
        const count = (r) => window.GHUMO_INDEX.destinations.filter((d) => d.region === r).length;
        await t.click('#fly-pick button[data-pick="North-East"]');
        await t.waitFor(() => t.$$('.tour-list li').length === count('North-East') && /^North-East India: \d+ destinations$/.test(t.text('.tour-intro .tour-name')), 'the North-East listed');
        await t.waitFor(() => t.$$('#fly-map .fly-label').length === count('North-East'), 'a few destinations keep their names on the map');
        await t.click('#fly-pick button[data-pick="South"]');
        await t.waitFor(() => t.$$('.tour-list li').length === count('South') && t.$$('#fly-map .leaflet-interactive').length >= count('South'), 'every South India destination on the map');
        // Leaflet fades the last region's names out (200 ms) before removing them.
        await t.waitFor(() => t.$$('#fly-map .fly-label').length === 0, 'with a whole region, names to show on hover instead of covering each other');
        await t.click('.tour-list .link-btn');
        await t.waitFor(() => t.text('.tour-step') === '1 of ' + count('South'), 'the step counter counts the region');
        await t.click('#fly-pick button[data-pick="classic"]');
        await t.waitFor(() => t.text('.tour-intro .tour-name') === '15 classic destinations', 'back to the classic 15');
      } },
      { title: 'Back button closes place details', arg: SAMPLE.id, run: async (t) => {
        location.hash = '#/d/jaipur';
        await t.waitFor(() => t.cards().length > 0, 'Jaipur list');
        await t.click('.place-card .card-main');
        await t.waitFor(() => t.sheetOpen(), 'the details sheet');
        history.back();
        await t.waitFor(() => !t.sheetOpen() && location.hash === '#/d/jaipur', 'the sheet to close');
      } },
      { title: 'Escape closes the sheet', run: async (t) => {
        await t.click('.place-card .card-main');
        await t.waitFor(() => t.sheetOpen(), 'the details sheet');
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await t.waitFor(() => !t.sheetOpen(), 'the sheet to close');
      } },
      { title: 'Unknown destination shows Not found', run: async (t) => {
        location.hash = '#/d/atlantis';
        await t.el('.panel h2', 'Not found');
      } },
      { title: 'Food: a day of food on a map, dishes by season, and the best places', shot: 'food', run: async (t) => {
        await t.click('.tab[data-tab="food"]');
        await t.waitFor(() => location.hash === '#/food' && t.$('#food-dest'), 'the Food tab');
        t.setValue(t.$('#food-dest'), 'varanasi');
        await t.waitFor(() => t.text('.food-head h1') === 'Eat like a local in Varanasi' && /Varanasi/.test(t.text('#food-day-h'))
          && t.$$('#food-day .food-stop').length >= 3, 'a day of food in Varanasi');
        const n = t.$$('#food-day .food-stop').length;
        await t.waitFor(() => t.$$('#food-map .food-pin').length === n && t.$('#food-map path.route-flow.route-food'), 'numbered pins and arrows on the map');
        t.expect(t.$$('#food-day .food-stop')[0].dataset.slot === 'breakfast', 'the day starts with breakfast');
        const dishNames = t.$$('#dishes .dish').map((x) => x.dataset.dish);
        t.expect(dishNames.length >= 5 && dishNames.includes('Lassi'), 'dishes to try (' + dishNames.join(', ') + ')');
        const m = new Date().getMonth() + 1;
        if ([11, 12, 1, 2].includes(m)) t.expect(t.$('#dishes .dish[data-dish="Malaiyo"]').classList.contains('is-season'), 'winter dishes marked in season now');
        t.expect(t.$$('#dishes .dish img').length >= 3 && t.$$('#dishes .credit a').length >= 3, 'photos with credits');
        t.expect(t.$$('#best-eats li').length >= 5 && /Wikivoyage pick/.test(t.text('#best-eats')), 'the best places to eat, with the guide\'s picks');
        t.expect(/Uttar Pradesh cuisine/.test(t.text('.food-history h3')), 'where the food comes from');
      } },
    ],
  },
  {
    name: 'desktop',
    viewport: desktop,
    start: '#/',
    steps: [
      { title: 'Home: navigation across the top, a moving photo hero, and a grid of destinations', shot: 'home', run: async (t) => {
        await t.waitFor(() => t.homeReady(), 'destination cards');
        const nav = t.$('.tabs').getBoundingClientRect(), top = t.$('.topbar').getBoundingClientRect();
        t.expect(nav.top >= top.top && nav.bottom <= top.bottom && nav.width > 500, 'the main sections run across the top bar');
        t.expect(t.$$('.tab').length === 8 && t.visible(t.$('.tab[data-tab="tours"]')), 'eight sections, Tours included on wide screens');
        t.expect(t.$$('.hero-slides img').length === 7 && getComputedStyle(t.$('.hero-slides img')).animationName === 'hero-slide', 'landscape photos slide behind the hero');
        t.expect(!!t.$('a.top-sos[href="#/safety"]'), 'an SOS button in the top bar');
        t.expect(t.$('#hero-video') && t.$('#hero-video').getAttribute('href') === 'promo.html', 'a button to play the promo video');
        await t.settle();
        const cards = t.$$('.dest-card').map((c) => c.getBoundingClientRect());
        const hero = t.$('.hero-copy').getBoundingClientRect(), map = t.$('.hero-map').getBoundingClientRect();
        t.expect(map.left >= hero.right - 1, 'the opening map sits beside the headline');
        t.expect(cards[0].top === cards[1].top, 'cards side by side');
      } },
      { title: 'Search shows cities, states, places and dishes as you type, and opens the one you pick', shot: 'search', run: async (t) => {
        await t.fill('#hero-q', 'rajasthan');
        await t.waitFor(() => /Jaipur, Udaipur, Jodhpur/.test(t.text('#hero-results')), 'a state lists its cities');
        await t.fill('#hero-q', 'taj');
        await t.waitFor(() => /Taj Mahal/.test(t.text('#hero-results .is-active')) && /Agra/.test(t.text('#hero-results .is-active')), 'Taj Mahal, in Agra, is the first result');
      } },
      { title: 'Enter opens the result on its city page', run: async (t) => {
        t.$('.hero-search').requestSubmit();
        await t.waitFor(() => location.hash.startsWith('#/d/agra?place=agra.') && t.sheetOpen() && /Taj Mahal/.test(t.text('#sheet-title')), 'the Taj Mahal, open on the Agra page');
        location.hash = '#/';
        await t.waitFor(() => !!t.$('#hero-q') && t.homeReady(), 'back home');
        await t.fill('#hero-q', 'qqqq');
        await t.waitFor(() => /No match for "qqqq"/.test(t.text('#hero-results')), 'no match says what Ghumo India covers');
        t.setValue(t.$('#hero-q'), '');
      } },
      { title: 'Destination: list and map side by side', shot: 'dest', run: async (t) => {
        await t.click('.dest-card[data-dest="jaipur"]');
        await t.waitFor(() => t.cards().length >= 10 && Number(t.$('#map').dataset.markers) >= 10, 'list and markers');
        const map = t.$('#map').getBoundingClientRect(), list = t.$('#ex-list').getBoundingClientRect();
        t.expect(map.width > 700 && list.right <= map.left + 1, 'map to the right of the list');
        t.expect(!t.visible(t.$('.seg-mode')), 'no list/map switch on wide screens');
        try { await t.waitFor(() => t.$$('.leaflet-tile-loaded').length >= 4, 'map tiles', 10000); } catch (e) { return { note: 'map tiles did NOT load' }; }
      } },
      { title: 'Place details open as a side panel', shot: 'place', run: async (t) => {
        const card = t.cards()[1];
        card.querySelector('.card-main').click();
        await t.waitFor(() => t.sheetOpen(), 'the details panel');
        await t.settle();
        const r = t.$('.sheet').getBoundingClientRect();
        t.expect(r.width > 420 && r.width < 500 && Math.abs(r.right - innerWidth) < 2, 'a side panel on the right');
        t.expect(card.classList.contains('is-selected'), 'the card is highlighted');
        t.expect(!!t.$('#map-card'), 'the map shows the chosen place');
        await t.click('.sheet-close');
      } },
      { title: 'The Taj Mahal: closed on Fridays, tickets, and a card to show a driver', shot: 'taj', arg: TAJ.id, run: async (t, id) => {
        location.hash = '#/d/agra?place=agra.' + id;
        await t.waitFor(() => t.sheetOpen() && t.text('#sheet-title') === 'Taj Mahal', 'the Taj Mahal');
        t.expect(t.text('.closed-day') === 'Closed every Friday' && /₹1,100/.test(t.text('.tickets')), 'closed day and ticket prices');
        await t.click('.driver-btn', 'Show the driver');
        await t.waitFor(() => t.text('#driver-card .driver-name') === 'Taj Mahal', 'the driver card');
      } },
      { title: 'Delhi monuments show the Biennale pass while it applies', arg: HUMAYUN.id, run: async (t, id) => {
        location.hash = '#/d/delhi?place=delhi.' + id;
        await t.waitFor(() => t.sheetOpen() && /Humayun/.test(t.text('#sheet-title')), "Humayun's Tomb");
        if (t.localDay() <= '2027-03-21') t.expect(!!t.$('.sheet [data-notice="biennale"]'), 'the India Biennale Pass notice');
        await t.click('.sheet-close');
      } },
      { title: 'Trip page with the route map', shot: 'trip', run: async (t) => {
        await t.click('.tab[data-tab="trip"]');
        await t.click('.route-card[data-route="royal-rajasthan"] .btn', 'Use this route');
        await t.waitFor(() => t.stops().join() === 'delhi,jaipur,jodhpur,udaipur', 'Royal Rajasthan stops');
        await t.fill('#trip-start', '2027-11-05');
        await t.waitFor(() => t.$$('#trip-map .stop-pin').length === 4, 'four pins');
        const map = t.$('#trip-map').getBoundingClientRect();
        t.expect(map.width > 350 && map.left > innerWidth / 2, 'route map beside the stops');
      } },
      { title: 'People: matches in a grid', shot: 'people', run: async (t) => {
        location.hash = '#/profile';
        await t.fill('#pf-name', 'Ben');
        await t.fill('#pf-country', 'Australia');
        await t.click('button[type="submit"]', 'Save profile');
        await t.waitFor(() => location.hash === '#/people' && t.$$('.match').length >= 3, 'matches');
        const r = t.$$('.match').map((m) => m.getBoundingClientRect());
        t.expect(r[0].top === r[1].top, 'match cards side by side');
      } },
      { title: 'Chat on a wide screen', shot: 'chat', run: async (t) => {
        t.$$('.match .btn-primary')[0].click();
        await t.click('.sheet .btn-primary', 'Send request');
        await t.waitFor(() => t.$$('.msg:not(.mine) .bubble').length >= 1, 'a reply', 9000);
        const page = t.$('.chat-page').getBoundingClientRect();
        t.expect(page.width <= 902, 'the chat keeps a readable width');
      } },
      { title: 'Safety page', shot: 'safety', run: async (t) => {
        await t.click('.tab[data-tab="safety"]');
        await t.waitFor(() => t.$$('#near .help-row').length >= 3, 'nearest hospitals');
      } },
      { title: 'India at a glance on a wide screen', shot: 'india', run: async (t) => {
        await t.click('.tab[data-tab="india"]');
        await t.click('.tour-list .link-btn', 'Agra');
        await t.waitFor(() => t.$('.tour-card[data-dest="agra"]'), 'Agra card');
        await t.sleep(4000); // the flight to Agra
        const map = t.$('#fly-map').getBoundingClientRect(), card = t.$('.tour-card').getBoundingClientRect();
        t.expect(card.left >= map.right - 1, 'the story sits beside the map');
        let note;
        try { await t.waitFor(() => t.$$('#fly-map .leaflet-tile-loaded').length >= 4, 'satellite tiles', 10000); } catch (e) { note = 'satellite tiles did NOT load'; }
        return note ? { note } : undefined;
      } },
      { title: 'Complete India tours: a route map, the best months and a day-by-day plan', shot: 'tour', run: async (t) => {
        location.hash = '#/tours';
        await t.waitFor(() => t.$$('.tour-pack').length === 4, 'four tours');
        t.$('[data-tour="full-india"]').click();
        await t.waitFor(() => location.hash === '#/tours/full-india' && t.$$('#tour-map .stop-pin').length === 15, 'all 15 destinations on the map');
        t.expect(t.$$('.tour-months .tm').length === 12 && t.$$('.tour-months .is-top').length === 3, 'the best months');
        t.expect(t.$$('#tour-days .tour-day').length === 39, 'a plan for every day (38 nights)');
        t.expect(/Taj Mahal/.test(t.text('#tour-days')) && /Dinner: try/.test(t.text('#tour-days')), 'famous places and dishes in the plan');
        await t.settle();
      } },
      { title: 'A tour becomes the trip with one click', run: async (t) => {
        t.$('#use-tour').click();
        await t.waitFor(() => location.hash === '#/trip' && t.stops().length === 15, 'the trip has all 15 stops');
      } },
      { title: 'Plan it for me: a sentence becomes the trip, with a budget check', shot: 'ai-plan', run: async (t) => {
        t.expect(!!t.$('.ai-plan #ai-text') && t.$('#ai-go').disabled, 'the box is at the top of the trip, and waits for words');
        t.setValue(t.$('#ai-text'), 'hey i want ot plan a trip to goa for 7 days and my budget is around 30k');
        await t.waitFor(() => !t.$('#ai-go').disabled, 'ready to plan');
        await t.click('#ai-go');
        await t.waitFor(() => t.stops().join() === 'goa' && !!t.$('#ai-result'), 'the trip is now Goa');
        t.expect(/built-in rules/.test(t.text('#ai-result')) && /7 days means 6 nights/.test(t.text('#ai-result')), 'it says how it read the sentence');
        t.expect(/budget stays and food/.test(t.text('#ai-result')) && /Planned for 3 travellers/.test(t.text('#ai-result')), 'and which style the budget covers, for how many');
        t.expect(t.$('#trip-budget').value === '30000' && /6 nights/.test(t.text('.stop[data-dest="goa"] .nights')), 'budget and nights are set');
        await t.waitFor(() => !!t.$('#ai-trip'), 'the complete trip appears under the box');
        t.expect(/Stay:/.test(t.text('#ai-trip')) && !/choose a place/.test(t.text('#ai-trip')), 'with a stay picked in Goa');
        t.expect(/See:/.test(t.text('#ai-trip')) && /Dinners at:/.test(t.text('#ai-trip')), 'places to see and places for dinner');
        t.expect(/Estimated cost: ₹/.test(t.text('#ai-trip-cost')) && t.$$('#ai-trip .ai-days li').length >= 7, 'the cost, and every day');
        t.expect(/^\d{4}-\d{2}-\d{2}$/.test(t.$('#trip-start').value) && /Start date set to/.test(t.text('#ai-result')), 'a start date, said as an assumption');
        await t.waitFor(() => /fits your budget/.test(t.text('#budget-total')), 'the estimate fits ₹30,000');
        t.expect(t.$$('.cost-table tr').length >= 3 && t.$$('.cost-table a[href*="wikivoyage"]').length >= 3, 'every line has its source');
        t.$('#ai-trip').scrollIntoView({ block: 'start' });
      } },
      { title: 'Undo brings the earlier trip back', run: async (t) => {
        await t.click('.toast .toast-action', 'Undo');
        await t.waitFor(() => t.stops().length === 15, 'undo brings the tour back');
      } },
      { title: 'Each city: choose the stay, the places to see and the places to eat', run: async (t) => {
        t.setValue(t.$('#ai-text'), 'Goa for 7 days, budget 30k');
        await t.click('#ai-go');
        await t.waitFor(() => t.stops().join() === 'goa', 'Goa again');
        const box = t.$('.stop[data-dest="goa"] .stop-choices');
        box.open = true;
        await t.waitFor(() => t.$$('.stop[data-dest="goa"] .choice-list').length >= 2, 'the choices open, with places to stay and see');
        t.$('.stop[data-dest="goa"] .level input[value="mid"]').click();
        await t.waitFor(() => /is over your budget/.test(t.text('#budget-total')), 'mid-range stays for 3 are over ₹30,000, and it says so');
        t.expect(!!t.$('.stop[data-dest="goa"] input[name^="stay-"]:checked') && !t.$('.stop[data-dest="goa"] .choice-list li:first-child input[name^="stay-"]:checked'),
          'the planner picked a place to stay, not "decide later"');
        await t.waitFor(() => t.$$('.stop[data-dest="goa"] .choice-group:nth-of-type(3) input:checked').length >= 2, 'and places to eat');
        const before = t.$$('.stop[data-dest="goa"] .choice-group:nth-of-type(3) input:checked').length;
        t.$('.stop[data-dest="goa"] .choice-group:nth-of-type(3) input:checked').click();
        await t.waitFor(() => new RegExp((before - 1) + ' to eat').test(t.text('.stop[data-dest="goa"] .choices-sum')), 'unticking one updates the summary');
        t.expect(/Mid-range stay/.test(t.text('.stop[data-dest="goa"] .choices-sum')), 'the summary follows the choices');
      } },
    ],
  },
  {
    name: 'still',
    viewport: phone,
    query: '?still',
    start: '#/',
    steps: [
      { title: 'Still mode: nothing moves, and nothing waits to appear', run: async (t) => {
        await t.waitFor(() => t.homeReady(), 'the home page');
        t.expect(document.documentElement.classList.contains('still') && !t.$('.reveal-on'), 'still mode is on and nothing is hidden');
        t.expect(document.getAnimations().length === 0, 'no animations running (' + document.getAnimations().length + ')');
        t.expect(!t.$('.hm-plane animateMotion') && /^translate\(/.test(t.$('.hm-plane').getAttribute('transform')), 'the plane waits on the route');
        t.expect(t.text('.hero-proof strong') === String(window.GHUMO_INDEX.destinations.length), 'numbers shown in full straight away');
      } },
      { title: 'A first-time visitor is sent to build a route before booking', run: async (t) => {
        location.hash = '#/book';
        await t.el('.cta-panel h2', 'First, build your route');
        location.hash = '#/start';
        await t.waitFor(() => t.$('.step.is-next') && t.$('.step.is-next').dataset.step === 'entry', 'next: check you can go');
        t.expect(t.text('.step[data-step="book"] .step-note') === 'Needs a route', 'booking needs a route');
      } },
    ],
  },
];

// Firefox opens these directly (fresh profile, real CSP) and saves a screenshot when the page has loaded.
export const FIREFOX_SHOTS = [
  { name: 'phone-home', size: '412,900', hash: '#/' },
  { name: 'phone-dest', size: '412,900', hash: '#/d/jaipur' },
  { name: 'phone-map', size: '412,900', hash: '#/d/jaipur/map' },
  { name: 'phone-place', size: '412,900', hash: '#/d/jaipur?place=jaipur.' + SAMPLE.id },
  { name: 'phone-trip', size: '412,900', hash: '#/trip' },
  { name: 'phone-safety', size: '412,900', hash: '#/safety' },
  { name: 'phone-people', size: '412,900', hash: '#/people' },
  { name: 'phone-profile', size: '412,900', hash: '#/profile' },
  { name: 'phone-account', size: '412,900', hash: '#/account' },
  { name: 'desktop-account', size: '1440,900', hash: '#/account' },
  { name: 'desktop-home', size: '1440,900', hash: '#/' },
  { name: 'desktop-india', size: '1440,900', hash: '#/india' },
  { name: 'phone-india', size: '412,900', hash: '#/india' },
  { name: 'desktop-dest', size: '1440,900', hash: '#/d/jaipur' },
  { name: 'desktop-place', size: '1440,900', hash: '#/d/jaipur?place=jaipur.' + SAMPLE.id },
  { name: 'phone-start', size: '412,900', hash: '#/start' },
  { name: 'phone-ready', size: '412,900', hash: '#/ready' },
  { name: 'desktop-start', size: '1440,900', hash: '#/start' },
  { name: 'desktop-agra', size: '1440,900', hash: '#/d/agra' },
  { name: 'phone-agra-map', size: '412,900', hash: '#/d/agra/map' },
  { name: 'phone-arrive', size: '412,900', hash: '#/arrive' },
  { name: 'phone-taj', size: '412,900', hash: '#/d/agra?place=agra.' + TAJ.id },
  { name: 'desktop-safety', size: '1440,900', hash: '#/safety' },
  { name: 'phone-food', size: '412,900', hash: '#/food/varanasi' },
  { name: 'desktop-food', size: '1440,900', hash: '#/food/mumbai' },
  { name: 'phone-tours', size: '412,900', hash: '#/tours' },
  { name: 'desktop-tour', size: '1440,900', hash: '#/tours/full-india' },
];

// tests/e2e/out/<from>.png -> docs/screenshots/<to>.png with --docs
export const DOCS_SHOTS = [
  ['phone-home', 'phone-home'], ['phone-dest', 'phone-dest'], ['phone-place', 'phone-place'], ['phone-trip', 'phone-trip'],
  ['phone-people', 'phone-people'], ['phone-chat', 'phone-chat'], ['phone-safety', 'phone-safety'],
  ['desktop-dest', 'desktop-dest'], ['desktop-trip', 'desktop-trip'], ['desktop-people', 'desktop-people'],
  ['phone-india', 'phone-india'], ['desktop-india', 'desktop-india'],
  ['desktop-home', 'desktop-home'], ['phone-map', 'phone-map'], ['phone-start', 'phone-start'], ['phone-ready', 'phone-ready'], ['phone-book', 'phone-book'],
  ['phone-arrive', 'phone-arrive'], ['desktop-taj', 'desktop-taj'], ['phone-food', 'phone-food'], ['desktop-tour', 'desktop-tour'],
  ['desktop-ai-plan', 'desktop-ai-plan'], ['phone-signin', 'phone-signin'], ['desktop-search', 'desktop-search'], ['phone-plan', 'phone-plan'],
];
