import type { Destination } from '../data/types';
import { bestMonths, monthOf, rating, RATING_LABEL, MONTHS } from '../lib/seasons';
import { currentMonth } from '../pages/HomePage';
import { Icon } from './Icon';
import { MonthChart } from './MonthChart';

export function WhenToGo({ d }: { d: Destination }) {
  if (!d.months || d.months.length !== 12) return null;
  const now = currentMonth();
  const m = monthOf(d, now)!;
  const best = bestMonths(d.months);
  return (
    <section className="when" aria-labelledby="when-h">
      <h2 id="when-h"><Icon name="calendar" />When to go</h2>
      <p className="when-sum">
        {best ? <>Best months: <strong>{best}</strong>. </> : null}
        <span className="nowrap">{MONTHS[now - 1]} is <span className={'rate rate-' + rating(m.score)}>{RATING_LABEL[rating(m.score)].toLowerCase()}</span>.</span>
      </p>
      <MonthChart months={d.months} place={d.name} now={now} />
      <p className="fine">
        Pleasant days: dry, with a high of 35°C or less that feels like 18 to 37°C, averaged over 2015–2024 (weather by Open-Meteo.com).
        Traveller interest: Wikivoyage readers in that month compared with an average month.
      </p>
    </section>
  );
}
