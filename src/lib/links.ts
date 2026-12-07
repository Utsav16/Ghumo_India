// Links to other services. None of them need an account or API key.

const OSM_TYPES: Record<string, string> = { n: 'node', w: 'way', r: 'relation' };

export function httpUrl(u: string | undefined): string {
  if (!u) return '';
  try {
    const x = new URL(u);
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
  } catch {
    return '';
  }
}

export function hostOf(u: string): string {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return u;
  }
}

export function telHref(n: string): string {
  return 'tel:' + n.replace(/[^\d+]/g, '');
}

export function directionsUrl(lat: number, lon: number): string {
  return 'https://www.google.com/maps/dir/?api=1&destination=' + lat + ',' + lon;
}

export function drivingUrl(from: { lat: number; lon: number }, to: { lat: number; lon: number }): string {
  return 'https://www.google.com/maps/dir/?api=1&origin=' + from.lat + ',' + from.lon + '&destination=' + to.lat + ',' + to.lon + '&travelmode=driving';
}

export function mapsSearchUrl(what: string): string {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(what);
}

/** YouTube search for travel videos of a place. Embedded top videos come later with an API key. */
export function youtubeSearchUrl(place: string, city: string): string {
  const q = place === city ? place + ' India travel guide' : place + ' ' + city + ' travel vlog';
  return 'https://www.youtube.com/results?search_query=' + encodeURIComponent(q);
}

export function flightsUrl(from: string, to: string, date?: string): string {
  return 'https://www.google.com/travel/flights?q=' + encodeURIComponent('Flights from ' + from + ' to ' + to + (date ? ' on ' + date : ''));
}

export const TRAINS_URL = 'https://www.irctc.co.in/nget/train-search';
export const BUSES_URL = 'https://www.redbus.in/';

export function osmUrl(id: string): string {
  return 'https://www.openstreetmap.org/' + OSM_TYPES[id[0]] + '/' + id.slice(1);
}

export function osmEditUrl(id: string): string {
  return 'https://www.openstreetmap.org/edit?' + OSM_TYPES[id[0]] + '=' + id.slice(1);
}

export function wikipediaUrl(tag: string | undefined): string {
  const m = /^([a-z-]{2,12}):(.+)$/.exec(tag || '');
  return m ? 'https://' + m[1] + '.wikipedia.org/wiki/' + encodeURIComponent(m[2].replace(/ /g, '_')) : '';
}

export function wikidataUrl(q: string | undefined): string {
  return /^Q\d+$/.test(q || '') ? 'https://www.wikidata.org/wiki/' + q : '';
}
