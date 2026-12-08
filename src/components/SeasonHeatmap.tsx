// "When is India at its best?": pleasant days for every destination (rows) and month (columns), one blue ramp in
// four steps (light = few pleasant days). Hover or tap a cell, or focus a row, for the numbers; all of them are in the table.
import { useLayoutEffect, useRef, useState } from 'react';
import type { Destination, RegionId } from '../data/types';
import { bestMonths, MON, MONTHS, rating, RATING_LABEL, type Rating } from '../lib/seasons';

const STEPS: Array<{ r: Rating; label: string }> = [
  { r: 'poor', label: 'Under 25%' }, { r: 'fair', label: '25–49%' }, { r: 'good', label: '50–74%' }, { r: 'best', label: '75% or more' },
];
const CELL = 22, GAP = 2, TOP = 18;

export function SeasonHeatmap({ dests, regions, now }: { dests: Destination[]; regions: RegionId[]; now: number }) {
  const rows = regions.flatMap((r) => dests.filter((d) => d.region === r && d.months.length === 12));
  const [focus, setFocus] = useState<{ d: Destination; m: number } | { d: Destination; m: null } | null>(null);
  // Room for the longest name, so "Thiruvananthapuram" fits: first a guess, then the width measured in this browser's
  // font (fonts differ a lot: Linux's default is much wider than Windows').
  const svg = useRef<SVGSVGElement>(null);
  const [measured, setMeasured] = useState(0);
  useLayoutEffect(() => {
    const names = svg.current ? Array.from(svg.current.querySelectorAll<SVGTextElement>('.hm-name')) : [];
    const widest = Math.ceil(Math.max(0, ...names.map((n) => n.getComputedTextLength())));
    if (widest && Math.abs(widest - measured) > 1) setMeasured(widest);
  });
  const NAME_W = Math.max(92, 14 + (measured || 6.6 * Math.max(0, ...rows.map((d) => d.name.length))));
  const W = NAME_W + 12 * (CELL + GAP), H = TOP + rows.length * (CELL + GAP);
  let readout = 'Hover or tap a square to see a destination and month. Darker means more pleasant days.';
  if (focus && focus.m !== null) {
    const c = focus.d.months[focus.m - 1];
    readout = focus.d.name + ', ' + MONTHS[focus.m - 1] + ': ' + c.score + '% pleasant days (' + RATING_LABEL[rating(c.score)].toLowerCase() + '), highs '
      + Math.round(c.hi) + '°C, ' + c.rain + ' mm rain';
  } else if (focus) readout = focus.d.name + ': best ' + (bestMonths(focus.d.months) || 'no month stands out');

  return (
    <div className="heatmap">
      <div className="heatmap-scroll">
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Share of pleasant days by destination and month" className="hm-svg">
          {MON.map((m, i) => (
            <text key={m} className={'hm-month' + (i + 1 === now ? ' is-now' : '')} x={NAME_W + i * (CELL + GAP) + CELL / 2} y={12} textAnchor="middle">{m[0]}</text>
          ))}
          <rect className="hm-now" x={NAME_W + (now - 1) * (CELL + GAP) - 1.5} y={TOP - 2} width={CELL + 3} height={rows.length * (CELL + GAP) + 1} rx={4} />
          {rows.map((d, r) => (
            <g key={d.id} className="hm-row" tabIndex={0} role="button" aria-label={d.name + ': best months ' + (bestMonths(d.months) || 'none')}
              onFocus={() => setFocus({ d, m: null })} data-dest={d.id}>
              <text className="hm-name" x={NAME_W - 8} y={TOP + r * (CELL + GAP) + CELL / 2 + 4} textAnchor="end">{d.name}</text>
              {d.months.map((c) => (
                <rect key={c.m} className={'hm-cell hm-' + rating(c.score)} x={NAME_W + (c.m - 1) * (CELL + GAP)} y={TOP + r * (CELL + GAP)}
                  width={CELL} height={CELL} rx={3} onPointerEnter={() => setFocus({ d, m: c.m })} onClick={() => setFocus({ d, m: c.m })} />
              ))}
            </g>
          ))}
        </svg>
      </div>
      <p className="hm-readout" aria-live="polite">{readout}</p>
      <div className="hm-legend" aria-label="Pleasant days in the month">
        {STEPS.map((s) => <span key={s.r} className="hm-key"><span className={'hm-swatch hm-' + s.r} aria-hidden="true" />{s.label}</span>)}
      </div>
      <details className="mc-table">
        <summary>Show as a table</summary>
        <div className="hm-table-wrap">
          <table>
            <thead><tr><th>Destination</th>{MON.map((m) => <th key={m}>{m}</th>)}<th>Best</th></tr></thead>
            <tbody>
              {rows.map((d) => (
                <tr key={d.id}><td>{d.name}</td>{d.months.map((c) => <td key={c.m}>{c.score}%</td>)}<td>{bestMonths(d.months) || '–'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
