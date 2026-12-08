// The opening animation: India's outline, the destinations lighting up, and a plane flying a classic route
// (drawn as it goes). SMIL moves the plane, CSS draws the line; both stay still for readers who prefer less motion.
import { useMemo } from 'react';
import type { Destination } from '../data/types';
import { INDIA_OUTLINE, toOutline } from '../data/indiaOutline';
import { calm } from '../lib/motion';
import { CLASSIC } from '../lib/tours';

const ROUTE = ['delhi', 'agra', 'jaipur', 'udaipur', 'mumbai', 'goa', 'hampi', 'kochi'];
const LABELS = new Set(['delhi', 'jaipur', 'varanasi', 'mumbai', 'goa', 'kochi', 'agra']);
const LABEL_LEFT = new Set(['jaipur', 'mumbai', 'goa', 'kochi']); // on the coast, or next to another city

/** A smooth curve through the points (Catmull-Rom turned into cubic Béziers). */
function smooth(pts: Array<{ x: number; y: number }>): string {
  if (pts.length < 2) return '';
  let d = `M${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 };
    const c2 = { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 };
    d += ` C${c1.x.toFixed(1)},${c1.y.toFixed(1)} ${c2.x.toFixed(1)},${c2.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
  }
  return d;
}

export function HeroMap({ dests }: { dests: Destination[] }) {
  const still = calm();
  const pts = useMemo(() => dests.map((d) => ({ d, ...toOutline(d.lat, d.lon) })), [dests]);
  const stops = useMemo(() => ROUTE.map((id) => pts.find((p) => p.d.id === id)).filter(Boolean) as Array<{ x: number; y: number }>, [pts]);
  const route = useMemo(() => smooth(stops), [stops]);
  // Standing still, the plane waits halfway between Mumbai and Goa, pointing the way it is going.
  const parked = useMemo(() => {
    const a = stops[4], b = stops[5];
    if (!a || !b) return '';
    const deg = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    return `translate(${((a.x + b.x) / 2).toFixed(1)} ${((a.y + b.y) / 2).toFixed(1)}) rotate(${deg.toFixed(1)})`;
  }, [stops]);
  const O = INDIA_OUTLINE;
  return (
    <svg className={'hero-map' + (still ? ' is-still' : '')} viewBox={`-20 -10 ${O.width + 40} ${O.height + 20}`} role="img"
      aria-label={"Map of India with Ghumo India's " + dests.length + ' destinations and a plane flying a classic route from Delhi to Kochi'}>
      <path className="hm-land" d={O.path} />
      <path className="hm-route-base" d={route} />
      <path id="hero-route" className="hm-route" d={route} pathLength={1000} strokeDasharray="1000">
        {/* Drawn behind the plane, on the same clock, so the line always ends at the plane. */}
        {!still && <animate attributeName="stroke-dashoffset" values="1000;0" dur="9s" repeatCount="indefinite" />}
      </path>
      {/* The classic 15 pulse; the other destinations are small dots, so the map stays calm with a hundred of them. */}
      {pts.filter((p) => !CLASSIC.has(p.d.id)).map((p) => <circle key={p.d.id} className="hm-dot hm-dot-sm" cx={p.x} cy={p.y} r={2.6} />)}
      {pts.filter((p) => CLASSIC.has(p.d.id)).map((p, i) => (
        <g key={p.d.id} className="hm-city" data-i={i % 8}>
          <circle className="hm-pulse" cx={p.x} cy={p.y} r={9} />
          <circle className="hm-dot" cx={p.x} cy={p.y} r={5} />
          {LABELS.has(p.d.id) && (LABEL_LEFT.has(p.d.id)
            ? <text className="hm-label" x={p.x - 11} y={p.y + 5} textAnchor="end">{p.d.name}</text>
            : <text className="hm-label" x={p.x + 11} y={p.y + 5}>{p.d.name}</text>)}
        </g>
      ))}
      <g className="hm-plane" transform={still ? parked : undefined}>
        <path d="M0,-11 L3,-3 L12,2 L12,5 L3,2 L2,9 L5,12 L5,14 L0,12.5 L-5,14 L-5,12 L-2,9 L-3,2 L-12,5 L-12,2 L-3,-3 Z" transform="rotate(90)" />
        {!still && <animateMotion dur="9s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="linear"><mpath href="#hero-route" /></animateMotion>}
      </g>
    </svg>
  );
}
