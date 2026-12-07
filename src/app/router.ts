// Hash routes, so the app works from a file, on GitHub Pages and in a phone-app wrapper alike.
//   #/                     home: what Ghumo does, the six steps, where to go now, routes
//   #/start                the whole trip, step by step   #/ready  visa, money, health   #/book  the booking checklist
//   #/arrive               the last 3 days and the airport
//   #/food, #/food/jaipur  what to eat, when and where      #/tours, #/tours/<id>  complete India tours
//   #/d/jaipur             a destination as a list    (#/d/jaipur/map as a map)
//   #/trip                 the trip builder               #/trip/plan  the whole trip, to download
//   #/account              sign in, and your account
//   #/people               travel companions on the same dates      #/profile   my traveller profile
//   #/chats                conversations                            #/chats/<id> one conversation
//   #/safety               emergency numbers and nearest help
// Any route can carry ?place=jaipur.n123 to show that place's details over it.
import { useEffect, useMemo, useState } from 'react';

export type Page =
  | { name: 'home' }
  | { name: 'start' }
  | { name: 'ready' }
  | { name: 'book' }
  | { name: 'arrive' }
  | { name: 'food'; dest?: string }
  | { name: 'tours' }
  | { name: 'tour'; id: string }
  | { name: 'dest'; dest: string; mode: 'list' | 'map' }
  | { name: 'trip' }
  | { name: 'tripdoc' }
  | { name: 'account' }
  | { name: 'india' }
  | { name: 'people' }
  | { name: 'profile' }
  | { name: 'chats' }
  | { name: 'chat'; id: string }
  | { name: 'safety' };

export interface Loc {
  page: Page;
  place?: { dest: string; id: string };
  base: string; // the route without ?place=...
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return '';
  }
}

export function parseHash(hash: string): Loc {
  const raw = hash.replace(/^#\/?/, '');
  const q = raw.indexOf('?');
  const path = q >= 0 ? raw.slice(0, q) : raw;
  const query = q >= 0 ? raw.slice(q + 1) : '';
  const parts = path.split('/').filter(Boolean).map(decode);
  let page: Page = { name: 'home' };
  if (parts[0] === 'd' && parts[1]) page = { name: 'dest', dest: parts[1], mode: parts[2] === 'map' ? 'map' : 'list' };
  else if (parts[0] === 'start') page = { name: 'start' };
  else if (parts[0] === 'ready') page = { name: 'ready' };
  else if (parts[0] === 'book') page = { name: 'book' };
  else if (parts[0] === 'arrive') page = { name: 'arrive' };
  else if (parts[0] === 'food') page = { name: 'food', dest: parts[1] && /^[a-z0-9-]{1,40}$/.test(parts[1]) ? parts[1] : undefined };
  else if (parts[0] === 'tours' && parts[1] && /^[a-z0-9-]{1,40}$/.test(parts[1])) page = { name: 'tour', id: parts[1] };
  else if (parts[0] === 'tours') page = { name: 'tours' };
  else if (parts[0] === 'trip' && parts[1] === 'plan') page = { name: 'tripdoc' };
  else if (parts[0] === 'trip') page = { name: 'trip' };
  else if (parts[0] === 'account') page = { name: 'account' };
  else if (parts[0] === 'india') page = { name: 'india' };
  else if (parts[0] === 'people' || parts[0] === 'travellers') page = { name: 'people' };
  else if (parts[0] === 'profile') page = { name: 'profile' };
  else if (parts[0] === 'chats' && parts[1] && /^[\w-]{1,80}$/.test(parts[1])) page = { name: 'chat', id: parts[1] };
  else if (parts[0] === 'chats') page = { name: 'chats' };
  else if (parts[0] === 'safety') page = { name: 'safety' };
  const m = /^([a-z0-9-]{1,40})\.([nwr]\d{1,20})$/.exec(new URLSearchParams(query).get('place') || '');
  return { page, place: m ? { dest: m[1], id: m[2] } : undefined, base: pageHash(page) };
}

export function pageHash(p: Page): string {
  switch (p.name) {
    case 'dest':
      return '#/d/' + encodeURIComponent(p.dest) + (p.mode === 'map' ? '/map' : '');
    case 'start':
      return '#/start';
    case 'ready':
      return '#/ready';
    case 'book':
      return '#/book';
    case 'arrive':
      return '#/arrive';
    case 'food':
      return '#/food' + (p.dest ? '/' + encodeURIComponent(p.dest) : '');
    case 'tours':
      return '#/tours';
    case 'tour':
      return '#/tours/' + encodeURIComponent(p.id);
    case 'trip':
      return '#/trip';
    case 'tripdoc':
      return '#/trip/plan';
    case 'account':
      return '#/account';
    case 'india':
      return '#/india';
    case 'people':
      return '#/people';
    case 'profile':
      return '#/profile';
    case 'chats':
      return '#/chats';
    case 'chat':
      return '#/chats/' + encodeURIComponent(p.id);
    case 'safety':
      return '#/safety';
    default:
      return '#/';
  }
}

export function withPlace(base: string, dest: string, id: string): string {
  return base + '?place=' + dest + '.' + id;
}

export function go(hash: string, replace = false): void {
  if (replace) location.replace(hash);
  else location.hash = hash;
}

export function useLoc(): Loc {
  const [hash, setHash] = useState(() => location.hash);
  useEffect(() => {
    const on = () => setHash(location.hash);
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return useMemo(() => parseHash(hash), [hash]);
}
