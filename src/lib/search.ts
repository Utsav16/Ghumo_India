// Search across India as you type: cities (by name, other name or state), states, famous places and dishes. Each
// result says where it leads: a city, a place opened on its city's page, or the city's food.
import type { Destination } from '../data/types';

export interface SearchResult {
  kind: 'city' | 'state' | 'place' | 'dish';
  label: string;
  sub: string;
  href: string;
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '') // drop accents.replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

/** 3 for a match at the start, 2 at the start of a word, 1 anywhere, 0 for none. */
function rank(text: string, q: string): number {
  const t = norm(text);
  if (!q || !t) return 0;
  if (t.startsWith(q)) return 3;
  if (t.includes(' ' + q)) return 2;
  return t.includes(q) ? 1 : 0;
}

export function searchIndia(query: string, dests: Destination[], max = 8): SearchResult[] {
  const q = norm(query);
  if (q.length < 2) return [];
  const out: Array<SearchResult & { score: number }> = [];
  const states = new Map<string, Destination[]>();
  for (const d of dests) states.set(d.state, [...(states.get(d.state) || []), d]);

  for (const d of dests) {
    const r = Math.max(rank(d.name, q), d.aka ? rank(d.aka, q) : 0, d.id === q ? 3 : 0);
    if (r) out.push({ kind: 'city', label: d.name, sub: d.state, href: '#/d/' + d.id, score: 100 + r * 10 });
  }
  for (const [state, ds] of states) {
    const r = rank(state, q);
    if (r && !(ds.length === 1 && ds[0].name === state)) {
      out.push({ kind: 'state', label: state, sub: ds.length + (ds.length === 1 ? ' city: ' : ' cities: ') + ds.map((d) => d.name).join(', '),
        href: '#/d/' + ds[0].id, score: 90 + r * 10 });
    }
  }
  for (const d of dests) {
    for (const h of d.highlights || []) {
      const r = rank(h.name, q);
      if (r) out.push({ kind: 'place', label: h.name, sub: (h.sub ? h.sub + ' · ' : '') + d.name, href: '#/d/' + d.id + '?place=' + d.id + '.' + h.id, score: 50 + r * 10 });
    }
    for (const dish of d.food?.dishes || []) {
      const r = rank(dish.name, q);
      if (r) out.push({ kind: 'dish', label: dish.name, sub: 'Food in ' + d.name, href: '#/food/' + d.id, score: 40 + r * 10 });
    }
  }
  const seen = new Set<string>();
  return out.sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .filter((x) => !seen.has(x.kind + x.label + x.href) && !!seen.add(x.kind + x.label + x.href))
    .slice(0, max)
    .map(({ score: _score, ...r }) => r);
}
