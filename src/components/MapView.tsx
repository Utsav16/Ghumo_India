// Leaflet map. Places are canvas circles (fast with hundreds of them); trip stops and a city's suggested order of
// famous places are numbered pins on a route line with flowing arrows.
import { useLayoutEffect, useRef } from 'react';
import * as L from 'leaflet';
import { flowLine, numberIcon, routeRenderer } from './mapRoutes';

export interface MapPoint {
  id: string;
  lat: number;
  lon: number;
  color: string;
  label: string;
}

export interface MapStop {
  lat: number;
  lon: number;
  label: string;
  n: number;
}

/** A stop on a city's suggested route; id is the place, so tapping it selects the place. */
export interface MapWalkStop {
  id: string;
  lat: number;
  lon: number;
  label: string;
}

interface Props {
  id?: string;
  label: string; // accessible name of the map
  points?: MapPoint[];
  hub?: { lat: number; lon: number; label: string };
  route?: MapStop[];
  walk?: MapWalkStop[];
  walkKind?: 'walk' | 'food';
  fitKey: string; // change it to zoom the map to everything on it
  focus?: { lat: number; lon: number }; // ...or to this one place
  zoomTo?: 'walk'; // ...or to the suggested route only
  selected?: string | null;
  onSelect?: (id: string | null) => void;
}

export const MAX_POINTS = 1500;
// Map tiles: the Humanitarian (HOT) style hosted by OpenStreetMap France. Free for public, non-profit sites with
// moderate traffic and a visible credit (openstreetmap.fr/usage). Unlike tile.openstreetmap.org, it also serves
// Firefox when the app is opened from a file. A commercial or busy Ghumo needs a paid tile provider here.
const TILES = {
  url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
  subdomains: 'abc',
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, ' +
    'style <a href="https://www.hotosm.org/" target="_blank" rel="noopener">HOT</a>, hosted by ' +
    '<a href="https://www.openstreetmap.fr/" target="_blank" rel="noopener">OSM France</a>',
};

export function MapView({ id, label, points, hub, route, walk, walkKind = 'walk', fitKey, focus, zoomTo, selected, onSelect }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.FeatureGroup | null>(null);
  const ring = useRef<L.CircleMarker | null>(null);
  const lines = useRef<L.Renderer | null>(null);
  const markers = useRef(new Map<string, L.CircleMarker>());
  const select = useRef(onSelect);
  select.current = onSelect;
  const needsFit = useRef(false);
  // Moves made by the app jump straight there (no animation), so leaving the page right after is always safe.
  const fit = useRef(() => {});
  fit.current = () => {
    const m = map.current;
    if (!m) return;
    const along = (walk || []).map((s) => [s.lat, s.lon] as L.LatLngTuple);
    if (zoomTo === 'walk' && along.length > 1) {
      m.fitBounds(L.latLngBounds(along), { paddingTopLeft: [40, 80], paddingBottomRight: [40, 40], maxZoom: 16, animate: false });
      return;
    }
    const pts: L.LatLngTuple[] = (points || []).slice(0, MAX_POINTS).map((p) => [p.lat, p.lon]);
    if (hub) pts.push([hub.lat, hub.lon]);
    for (const s of route || []) pts.push([s.lat, s.lon]);
    pts.push(...along);
    if (focus) m.setView([focus.lat, focus.lon], 15, { animate: false });
    else if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [32, 32], maxZoom: 13, animate: false });
    else if (pts.length === 1) m.setView(pts[0], 11, { animate: false });
  };

  function highlight(pid: string | null | undefined, pan: boolean) {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    if (ring.current) { g.removeLayer(ring.current); ring.current = null; }
    const mk = pid ? markers.current.get(pid) : undefined;
    if (!mk) return;
    const at = mk.getLatLng();
    ring.current = L.circleMarker(at, { radius: 12, color: mk.options.fillColor, weight: 3, fill: false, interactive: false }).addTo(g);
    mk.bringToFront();
    if (pan && !m.getBounds().pad(-0.15).contains(at)) m.panTo(at, { animate: false });
  }

  useLayoutEffect(() => {
    const m = L.map(box.current!, { preferCanvas: true, zoomControl: true, minZoom: 4, maxZoom: 18 });
    L.tileLayer(TILES.url, { subdomains: TILES.subdomains, maxZoom: TILES.maxZoom, attribution: TILES.attribution }).addTo(m);
    layer.current = L.featureGroup().addTo(m);
    lines.current = routeRenderer(m);
    m.on('click', () => select.current?.(null));
    m.setView([22.5, 79], 5);
    map.current = m;
    const ro = new ResizeObserver(() => {
      m.invalidateSize();
      // A hidden map (a phone in list mode) has no size to fit to, so it is fitted when it shows.
      const size = m.getSize();
      if (needsFit.current && size.x > 0 && size.y > 0) { needsFit.current = false; fit.current(); }
    });
    ro.observe(box.current!);
    return () => {
      ro.disconnect();
      // Removing a map in the middle of a zoom animation crashes Leaflet's end-of-zoom timer (250 ms),
      // so wait for the animation to finish first.
      if ((m as unknown as { _animatingZoom?: boolean })._animatingZoom) setTimeout(() => m.remove(), 300);
      else m.remove();
      map.current = null;
      layer.current = null;
      ring.current = null;
      lines.current = null;
      markers.current.clear();
    };
  }, []);

  useLayoutEffect(() => {
    const g = layer.current;
    if (!g) return;
    g.clearLayers();
    markers.current.clear();
    ring.current = null;
    if (hub) {
      L.circleMarker([hub.lat, hub.lon], { radius: 7, color: '#ffffff', weight: 2, fillColor: '#142019', fillOpacity: 1 })
        .bindTooltip(hub.label, { direction: 'top', offset: [0, -6] }).addTo(g);
    }
    if (route && route.length) {
      flowLine(route.map((s) => [s.lat, s.lon]), 'trip', lines.current!, g);
      for (const s of route) {
        L.marker([s.lat, s.lon], { icon: numberIcon('trip', s.n), keyboard: false })
          .bindTooltip(s.label, { direction: 'top', offset: [0, -14] }).addTo(g);
      }
    }
    if (walk && walk.length) {
      flowLine(walk.map((s) => [s.lat, s.lon]), walkKind, lines.current!, g);
      walk.forEach((s, i) => {
        L.marker([s.lat, s.lon], { icon: numberIcon(walkKind, i + 1), keyboard: false, zIndexOffset: 500 })
          .bindTooltip(s.label, { direction: 'top', offset: [0, -14] })
          .on('click', (e) => { L.DomEvent.stop(e); select.current?.(s.id); })
          .addTo(g);
      });
    }
    box.current!.dataset.walk = String(walk ? walk.length : 0);
    for (const p of (points || []).slice(0, MAX_POINTS)) {
      const mk = L.circleMarker([p.lat, p.lon], { radius: 6.5, color: '#ffffff', weight: 1.5, fillColor: p.color, fillOpacity: 1 });
      mk.bindTooltip(p.label, { direction: 'top', offset: [0, -6] });
      mk.on('click', (e) => { L.DomEvent.stop(e); select.current?.(p.id); });
      mk.addTo(g);
      markers.current.set(p.id, mk);
    }
    box.current!.dataset.markers = String(markers.current.size);
    highlight(selected, false);
  }, [points, hub, route, walk, walkKind]);

  useLayoutEffect(() => {
    const m = map.current;
    if (!m) return;
    m.invalidateSize();
    const size = m.getSize();
    needsFit.current = !size.x || !size.y;
    if (!needsFit.current) fit.current();
  }, [fitKey]);

  useLayoutEffect(() => {
    highlight(selected, true);
  }, [selected]);

  return (
    <div className="map-box">
      <div ref={box} className="map" id={id} role="region" aria-label={label} />
    </div>
  );
}
