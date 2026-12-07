// Route lines for the Leaflet maps: a white casing, a coloured line whose dashes flow the way you travel, and an
// arrowhead halfway along every leg and at the end. Drawn as SVG (CSS animates it) in a pane that never takes
// clicks, so the places underneath stay easy to tap.
import * as L from 'leaflet';

export type RouteKind = 'trip' | 'walk' | 'food';
export const ROUTE_COLOR: Record<RouteKind, string> = { trip: '#0d7a5f', walk: '#c2410c', food: '#be185d' };

const NS = 'http://www.w3.org/2000/svg';

/** Arrowheads for route lines, defined once per page (SVG markers are found by id across the document). */
function ensureArrows(): void {
  if (document.getElementById('ghumo-arrows')) return;
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('id', 'ghumo-arrows');
  svg.setAttribute('class', 'svg-defs');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  const defs = document.createElementNS(NS, 'defs');
  for (const kind of Object.keys(ROUTE_COLOR) as RouteKind[]) {
    const mk = document.createElementNS(NS, 'marker');
    mk.setAttribute('id', 'arrow-' + kind);
    mk.setAttribute('viewBox', '0 0 12 12');
    mk.setAttribute('refX', '6');
    mk.setAttribute('refY', '6');
    mk.setAttribute('markerWidth', '4.2'); // in line widths
    mk.setAttribute('markerHeight', '4.2');
    mk.setAttribute('orient', 'auto');
    const head = document.createElementNS(NS, 'path');
    head.setAttribute('d', 'M2,1.5 L11,6 L2,10.5 L4.6,6 Z');
    head.setAttribute('fill', ROUTE_COLOR[kind]);
    head.setAttribute('stroke', '#ffffff');
    head.setAttribute('stroke-width', '1.1');
    head.setAttribute('stroke-linejoin', 'round');
    mk.appendChild(head);
    defs.appendChild(mk);
  }
  svg.appendChild(defs);
  document.body.appendChild(svg);
}

/**
 * An SVG renderer in its own pane. "routes" sits above the place dots (busy city maps), "under" below them
 * (the fly-over, where the few dots are labelled). Both panes ignore the pointer (see motion.css).
 */
export function routeRenderer(m: L.Map, pane: 'routes' | 'under' = 'routes'): L.Renderer {
  if (!m.getPane(pane)) m.createPane(pane);
  return L.svg({ pane });
}

/** Adds the route through the points to the group. The group must already be on a map. */
export function flowLine(pts: L.LatLngTuple[], kind: RouteKind, renderer: L.Renderer, g: L.LayerGroup): void {
  if (pts.length < 2) return;
  ensureArrows();
  // A point halfway along each leg carries an arrowhead (marker-mid). smoothFactor 0 keeps Leaflet from
  // simplifying those straight-line points away.
  const withMid: L.LatLngTuple[] = [];
  pts.forEach((p, i) => {
    if (i) withMid.push([(pts[i - 1][0] + p[0]) / 2, (pts[i - 1][1] + p[1]) / 2]);
    withMid.push(p);
  });
  L.polyline(pts, { renderer, color: '#ffffff', weight: 9, opacity: 0.9, interactive: false, className: 'route-case' }).addTo(g);
  const line = L.polyline(withMid, {
    renderer, color: ROUTE_COLOR[kind], weight: 4.5, opacity: 1, interactive: false, smoothFactor: 0, className: 'route-flow route-' + kind,
  }).addTo(g);
  const el = line.getElement();
  if (el) {
    el.setAttribute('marker-mid', 'url(#arrow-' + kind + ')');
    el.setAttribute('marker-end', 'url(#arrow-' + kind + ')');
  }
}

/** A numbered pin. The number sits in an inner element, so it can pop in without fighting Leaflet's positioning. */
export function numberIcon(kind: RouteKind, n: number): L.DivIcon {
  const cls = kind === 'trip' ? 'stop-pin' : 'walk-pin n' + Math.min(n, 9) + (kind === 'food' ? ' food-pin' : '');
  return L.divIcon({ className: cls, html: '<span>' + n + '</span>', iconSize: [28, 28] });
}
