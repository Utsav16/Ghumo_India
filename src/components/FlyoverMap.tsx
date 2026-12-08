// The India fly-over: a satellite view of the country with every destination. flyTo() glides the camera to a
// place (Leaflet zooms out and back in on long flights, like a drone), and its highlights appear as labelled dots.
import { forwardRef, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import * as L from 'leaflet';
import type { Destination } from '../data/types';
import { cat } from '../data/catalog';
import { calm } from '../lib/motion';
import { flowLine, numberIcon, routeRenderer } from './mapRoutes';

export interface FlyoverHandle {
  flyTo: (d: Destination) => void;
  flyToPoint: (lat: number, lon: number, zoom: number) => void;
  overview: () => void;
}

interface Props {
  dests: Destination[];
  active: string | null;
  satellite: boolean;
  onPick: (id: string) => void;
}

// Sentinel-2 cloudless 2020 by EOX: free for non-commercial use with this credit (CC BY-NC-SA 4.0).
const SATELLITE = {
  url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/{z}/{y}/{x}.jpg',
  attribution: '<a href="https://cloudless.eox.at" target="_blank" rel="noopener">EOxCloudless</a> by EOX IT Services GmbH ' +
    '(contains modified Copernicus Sentinel data 2020)',
  maxNativeZoom: 14,
};
const STREETS = {
  url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, ' +
    'style <a href="https://www.hotosm.org/" target="_blank" rel="noopener">HOT</a>, hosted by <a href="https://www.openstreetmap.fr/" target="_blank" rel="noopener">OSM France</a>',
};

export const FlyoverMap = forwardRef<FlyoverHandle, Props>(function FlyoverMap({ dests, active, satellite, onPick }, ref) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const base = useRef<L.TileLayer | null>(null);
  const places = useRef<L.LayerGroup | null>(null);
  const spots = useRef<L.LayerGroup | null>(null);
  const lines = useRef<L.Renderer | null>(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  const fitAll = (m: L.Map) => {
    const pts = dests.map((d) => [d.lat, d.lon] as L.LatLngTuple);
    if (pts.length) m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], animate: false });
  };

  useImperativeHandle(ref, () => ({
    flyTo: (d) => {
      const m = map.current;
      if (!m) return;
      // Frame the suggested route through the famous places, if there is one.
      const hs = d.highlights || [];
      const along = (d.walk?.ids || []).map((id) => hs.find((h) => h.id === id)).filter((h): h is NonNullable<typeof h> => !!h);
      if (along.length > 1) {
        const b = L.latLngBounds(along.map((h) => [h.lat, h.lon] as L.LatLngTuple));
        const opts = { padding: [70, 70] as L.PointTuple, maxZoom: 15 };
        if (calm()) m.fitBounds(b, { ...opts, animate: false });
        else m.flyToBounds(b, { ...opts, duration: 3.2 });
        return;
      }
      if (calm()) m.setView([d.lat, d.lon], 12, { animate: false });
      else m.flyTo([d.lat, d.lon], 12, { duration: 3.2 });
    },
    flyToPoint: (lat, lon, zoom) => {
      const m = map.current;
      if (!m) return;
      if (calm()) m.setView([lat, lon], zoom, { animate: false });
      else m.flyTo([lat, lon], zoom, { duration: 1.6 });
    },
    overview: () => {
      const m = map.current;
      if (!m) return;
      const pts = dests.map((d) => [d.lat, d.lon] as L.LatLngTuple);
      if (calm()) fitAll(m);
      else m.flyToBounds(L.latLngBounds(pts), { padding: [40, 40], duration: 2.5 });
    },
  }), [dests]);

  useLayoutEffect(() => {
    const m = L.map(box.current!, { zoomControl: true, minZoom: 4, maxZoom: 16, preferCanvas: false });
    places.current = L.layerGroup().addTo(m);
    spots.current = L.layerGroup().addTo(m);
    lines.current = routeRenderer(m, 'under');
    map.current = m;
    fitAll(m);
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current!);
    return () => {
      ro.disconnect();
      m.stop();
      // Removing a map mid-zoom crashes Leaflet's end-of-zoom timer, so wait for it.
      if ((m as unknown as { _animatingZoom?: boolean })._animatingZoom) setTimeout(() => m.remove(), 300);
      else m.remove();
      map.current = null;
    };
    // The destinations do not change while the page is open.
  }, []);

  useLayoutEffect(() => {
    const m = map.current;
    if (!m) return;
    if (base.current) m.removeLayer(base.current);
    base.current = satellite
      ? L.tileLayer(SATELLITE.url, { attribution: SATELLITE.attribution, maxNativeZoom: SATELLITE.maxNativeZoom, maxZoom: 16 })
      : L.tileLayer(STREETS.url, { attribution: STREETS.attribution, subdomains: 'abc', maxZoom: 19 });
    base.current.addTo(m);
    box.current!.dataset.base = satellite ? 'satellite' : 'streets';
  }, [satellite]);

  useLayoutEffect(() => {
    const g = places.current, s = spots.current;
    if (!g || !s) return;
    g.clearLayers();
    s.clearLayers();
    // Names stay on the map for a short list; with a whole region they would cover each other, so they show on hover.
    const named = dests.length <= 16;
    for (const d of dests) {
      const on = d.id === active;
      // The chosen destination's name is in the story card; its label would cover its own sights.
      L.circleMarker([d.lat, d.lon], { radius: on ? 10 : 7, color: '#ffffff', weight: 2.5, fillColor: on ? '#c2185b' : '#0d7a5f', fillOpacity: 1 })
        .bindTooltip(d.name, { permanent: !on && named, direction: 'right', offset: [8, 0], className: 'fly-label' + (on ? ' is-on' : '') })
        .on('click', () => pick.current(d.id))
        .addTo(g);
    }
    const d = dests.find((x) => x.id === active);
    // Permanent labels for the four best-known sights, pointing different ways so they rarely collide; the rest on hover.
    // Sights on the suggested route are numbered pins, joined in order by a line with arrows.
    const sides: L.Direction[] = ['top', 'bottom', 'right', 'left'];
    const hs = d?.highlights || [];
    const order = d?.walk?.ids || [];
    const walk = order.map((id) => hs.find((h) => h.id === id)).filter((h): h is NonNullable<typeof h> => !!h);
    if (walk.length > 1) flowLine(walk.map((h) => [h.lat, h.lon]), 'walk', lines.current!, s);
    hs.forEach((h, i) => {
      const n = walk.indexOf(h);
      const side = sides[i % 4];
      const gap = n >= 0 ? 14 : 6;
      const tip = { permanent: i < 4, direction: side, className: 'spot-label',
        offset: [side === 'right' ? gap : side === 'left' ? -gap : 0, side === 'top' ? -gap : side === 'bottom' ? gap : 0] as L.PointTuple };
      if (n >= 0) L.marker([h.lat, h.lon], { icon: numberIcon('walk', n + 1), keyboard: false }).bindTooltip((n + 1) + '. ' + h.name, tip).addTo(s);
      else L.circleMarker([h.lat, h.lon], { radius: 6, color: '#ffffff', weight: 2, fillColor: cat(h.cat).color, fillOpacity: 1 }).bindTooltip(h.name, tip).addTo(s);
    });
    box.current!.dataset.spots = String(hs.length);
    box.current!.dataset.walk = String(walk.length);
  }, [dests, active]);

  return <div ref={box} className="fly-map" id="fly-map" role="region" aria-label="Map of India with Ghumo India's destinations" />;
});
