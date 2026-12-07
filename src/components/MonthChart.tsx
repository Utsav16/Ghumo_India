// "When to go": the share of pleasant days in each month (one series, one colour), with the chosen month
// highlighted. Hover, tap or focus a month for its details; the same numbers are in the table below.
import { useState } from 'react';
import type { MonthClimate } from '../data/types';
import { concerns, MON, MONTHS, rating, RATING_LABEL } from '../lib/seasons';

const W = 360, H = 150, TOP = 16, BASE = 122, LEFT = 30, COL = (W - LEFT) / 12, BAR = 16, R = 4;

/** A column with a 4px rounded top and a square foot on the baseline. */
function columnPath(x: number, y: number, w: number): string {
  const h = BASE - y;
  if (h <= 0) return '';
  const r = Math.min(R, h, w / 2);
  return `M${x},${BASE}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${BASE}Z`;
}

function detail(m: MonthClimate): string {
  const bits = [m.score + '% pleasant days', 'highs ' + Math.round(m.hi) + '°C, lows ' + Math.round(m.lo) + '°C', m.rain + ' mm rain'];
  if (m.interest != null) bits.push('traveller interest ' + m.interest.toFixed(1) + '×');
  return bits.join(' · ');
}

export function MonthChart({ months, place, now }: { months: MonthClimate[]; place: string; now: number }) {
  const [shown, setShown] = useState(now);
  const cur = months.find((m) => m.m === shown) || months[0];
  const y = (score: number) => BASE - ((BASE - TOP) * score) / 100;
  const worries = concerns(cur);
  return (
    <div className="month-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={'Share of pleasant days in each month in ' + place}>
        {[0, 50, 100].map((v) => (
          <g key={v} className="mc-grid">
            <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} />
            <text x={LEFT - 6} y={y(v) + 3.5} textAnchor="end">{v}%</text>
          </g>
        ))}
        {months.map((m, i) => {
          const x = LEFT + i * COL + (COL - BAR) / 2;
          const on = m.m === shown;
          return (
            <g key={m.m} className={'mc-col' + (on ? ' is-on' : '') + (m.m === now ? ' is-now' : '')} tabIndex={0} role="button"
              aria-pressed={on} aria-label={MONTHS[m.m - 1] + ': ' + detail(m)}
              onPointerEnter={() => setShown(m.m)} onFocus={() => setShown(m.m)} onClick={() => setShown(m.m)}>
              <rect className="mc-hit" x={LEFT + i * COL} y={TOP - 12} width={COL} height={H - TOP + 12} />
              <path className="mc-bar" d={columnPath(x, y(m.score), BAR)} />
              {on && <text className="mc-value" x={x + BAR / 2} y={y(m.score) - 5} textAnchor="middle">{m.score}%</text>}
              <text className="mc-month" x={x + BAR / 2} y={BASE + 14} textAnchor="middle">{MON[m.m - 1][0]}</text>
              {m.m === now && <circle className="mc-now" cx={x + BAR / 2} cy={BASE + 22} r={2} />}
            </g>
          );
        })}
      </svg>
      <p className="mc-readout" aria-live="polite">
        <strong>{MONTHS[cur.m - 1]}{cur.m === now ? ' (now)' : ''}: {RATING_LABEL[rating(cur.score)]}</strong>
        <span>{detail(cur)}</span>
        {worries.length > 0 && <span className="mc-worry">Expect {worries.join(', ')}.</span>}
      </p>
      <details className="mc-table">
        <summary>Show as a table</summary>
        <table>
          <thead><tr><th>Month</th><th>Pleasant days</th><th>High</th><th>Low</th><th>Rain</th><th>Traveller interest</th></tr></thead>
          <tbody>
            {months.map((m) => (
              <tr key={m.m}>
                <td>{MON[m.m - 1]}</td><td>{m.score}%</td><td>{Math.round(m.hi)}°C</td><td>{Math.round(m.lo)}°C</td><td>{m.rain} mm</td>
                <td>{m.interest != null ? m.interest.toFixed(2) + '×' : '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
