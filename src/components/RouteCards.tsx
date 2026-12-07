// Popular routes, best first for the chosen month. "Use this route" fills the trip (with an Undo if it replaced one).
import { destination } from '../data/catalog';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { go } from '../app/router';
import { applyTemplate, ROUTE_TEMPLATES, type RouteTemplate } from '../lib/trip';
import { MON, rating, RATING_LABEL, routeScore } from '../lib/seasons';
import { Icon } from './Icon';
import { MiniRoute } from './MiniRoute';

const known = (id: string) => !!destination(id);

export function RouteCards({ month }: { month?: number }) {
  const { trip, updateTrip } = useStore();
  const toast = useToast();
  const use = (tpl: RouteTemplate) => {
    const before = trip;
    updateTrip((t) => applyTemplate(t, tpl, known));
    go('#/trip');
    if (before.stops.length) toast('Your trip now follows the ' + tpl.name + ' route.', { label: 'Undo', run: () => updateTrip(() => before) });
    else toast(tpl.name + ' added. Pick a start date to see your dates.');
  };
  const routes = ROUTE_TEMPLATES.map((tpl) => ({ tpl, score: month ? routeScore(tpl, month, destination) : -1 }));
  if (month) routes.sort((a, b) => b.score - a.score);
  return (
    <div className="route-grid">
      {routes.map(({ tpl, score }) => {
        const nights = tpl.stops.reduce((n, [, x]) => n + x, 0);
        const r = score >= 0 ? rating(score) : null;
        return (
          <article className="route-card" key={tpl.id} data-route={tpl.id} data-reveal>
            <div className="route-top">
              <MiniRoute stops={tpl.stops.map(([d]) => d)} />
              <div>
                <h3>{tpl.name}</h3>
                <p className="route-stops">{tpl.stops.map(([d]) => destination(d)?.name ?? d).join(' → ')}</p>
              </div>
            </div>
            {r && month && <span className={'rate rate-' + r}>{RATING_LABEL[r]} in {MON[month - 1]} · {score}% pleasant days</span>}
            <p className="muted">{tpl.blurb}</p>
            <div className="route-foot">
              <span className="route-nights"><Icon name="calendar" />{nights} nights</span>
              <button type="button" className="btn btn-sm" onClick={() => use(tpl)}><Icon name="route" />Use this route</button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
