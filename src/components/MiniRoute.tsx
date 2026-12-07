// A small India outline with a route on it, for route cards. The line flows in the direction of travel.
import { destination } from '../data/catalog';
import { INDIA_OUTLINE, toOutline } from '../data/indiaOutline';

export function MiniRoute({ stops }: { stops: string[] }) {
  const pts = stops.map((id) => destination(id)).filter(Boolean).map((d) => toOutline(d!.lat, d!.lon));
  const O = INDIA_OUTLINE;
  const line = pts.map((p, i) => (i ? 'L' : 'M') + p.x.toFixed(0) + ',' + p.y.toFixed(0)).join(' ');
  return (
    <svg className="mini-route" viewBox={`0 0 ${O.width} ${O.height}`} aria-hidden="true">
      <path className="mr-land" d={O.path} />
      <path className="mr-line" d={line} />
      {pts.map((p, i) => <circle key={i} className={'mr-dot' + (i === 0 ? ' is-first' : '')} cx={p.x} cy={p.y} r={i === 0 ? 34 : 24} />)}
    </svg>
  );
}
