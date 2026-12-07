// "Book your trip": a checklist made from the route, in the order things should be done, each with a due date
// and links. Ghumo does not sell anything; it says what to book, when, and where.
import { destination } from '../data/catalog';
import { useStore } from '../app/store';
import { buildChecklist, dueLabel, GROUP_TITLES, type CheckGroup } from '../lib/checklist';
import { todayIso, fmtDate } from '../lib/dates';
import { schedule } from '../lib/trip';
import { useReveal } from '../lib/motion';
import { Icon } from '../components/Icon';
import { PageHero } from '../components/PageHero';

const GROUPS: CheckGroup[] = ['before', 'stays', 'travel', 'ready'];

export function BookPage() {
  const { trip, checks, setCheck } = useStore();
  const root = useReveal<HTMLDivElement>();
  const list = buildChecklist(trip, destination);
  const done = list.filter((i) => checks[i.id]).length;
  const pct = list.length ? Math.round((100 * done) / list.length) : 0;
  const today = todayIso();
  const s = schedule(trip);
  // What to do next: the first things not done yet, in the checklist's order, leaving out those that have not opened.
  const next = list.filter((i) => !checks[i.id] && !(i.opens && today < i.opens)).slice(0, 3);
  const jump = (id: string) => document.querySelector('[data-check="' + id + '"]')?.scrollIntoView({ block: 'center' });

  return (
    <div className="page book" ref={root}>
      <PageHero dest="udaipur" kicker="Step 4 · Book in the right order" icon="ticket" title="Book your trip">
        <p>Everything to book or sort out, made from your route and in the order to do it: flights, then the e-Visa (it asks for your arrival),
          stays, trains when booking opens, and the last forms before you land. Tick things off as you go; Ghumo India remembers.</p>
      </PageHero>

      {!trip.stops.length ? (
        <section className="panel cta-panel" data-reveal>
          <h2><Icon name="route" />First, build your route</h2>
          <p className="muted">Your checklist is made from your cities and dates.</p>
          <a className="btn btn-primary" href="#/trip"><Icon name="route" />Build my route</a>
        </section>
      ) : (
        <>
          <section className="panel progress-panel" data-reveal aria-label="Progress">
            <div className="progress-top">
              <strong id="book-progress">{done} of {list.length} done</strong>
              <span className="muted">{trip.stops.map((x) => destination(x.dest)?.name).join(' → ')}
                {trip.start && s.end ? ' · ' + fmtDate(trip.start) + ' – ' + fmtDate(s.end) : ''}</span>
            </div>
            <div className="progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Checklist done">
              <span className={'progress-fill p' + Math.round(pct / 5) * 5} />
            </div>
            {!trip.start && <p className="warn">Add a start date to your trip to see what is due when. <a href="#/trip">Set dates</a></p>}
            {next.length > 0 && (
              <div className="do-next">
                <p className="legend">Do next</p>
                <ol id="do-next">
                  {next.map((i) => (
                    <li key={i.id}><button type="button" className="link-btn" onClick={() => jump(i.id)}>{i.title}</button>
                      {dueLabel(i, today) && <span className={'due due-' + dueLabel(i, today)!.tone}>{dueLabel(i, today)!.text}</span>}</li>
                  ))}
                </ol>
              </div>
            )}
          </section>

          {GROUPS.map((g) => {
            const items = list.filter((i) => i.group === g);
            if (!items.length) return null;
            return (
              <section className="panel check-group" key={g} aria-labelledby={'g-' + g} data-reveal>
                <h2 id={'g-' + g}>{GROUP_TITLES[g]} <span className="count-badge">{items.filter((i) => checks[i.id]).length}/{items.length}</span></h2>
                <ul className="checks">
                  {items.map((i) => {
                    const due = checks[i.id] ? null : dueLabel(i, today);
                    return (
                      <li key={i.id} className={'check' + (checks[i.id] ? ' is-done' : '')} data-check={i.id}>
                        <label className="check-box">
                          <input type="checkbox" checked={!!checks[i.id]} onChange={(e) => setCheck(i.id, e.target.checked)} />
                          <span className="sr-only">Done: {i.title}</span>
                        </label>
                        <div className="check-body">
                          <div className="check-title"><strong>{i.title}</strong>{due && <span className={'due due-' + due.tone}>{due.text}</span>}</div>
                          <p>{i.detail}</p>
                          {i.links.length > 0 && (
                            <div className="check-links">
                              {i.links.map((l) => l.url.startsWith('#')
                                ? <a key={l.url} className="btn btn-sm" href={l.url}>{l.label}</a>
                                : <a key={l.url} className="btn btn-sm" href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<Icon name="chevronRight" /></a>)}
                            </div>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
          <p className="fine">Ghumo India is not paid by any of these services. Dates follow your route; rules were checked on 5 Dec 2026 against the official
            Indian e-Visa site and GOV.UK travel advice.</p>
        </>
      )}
    </div>
  );
}
