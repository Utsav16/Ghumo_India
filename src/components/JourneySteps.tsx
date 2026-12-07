// The steps of a trip to India in the order they have to happen, with where each one stands for this traveller and,
// once the trip has dates, when to do it. (You choose dates before the e-Visa, because the e-Visa asks for them;
// the arrival forms only open in the last days.)
import { destination } from '../data/catalog';
import { useStore } from '../app/store';
import { useSocial } from '../social/SocialContext';
import { buildChecklist } from '../lib/checklist';
import { addMonths } from '../lib/advice';
import { addDays, fmtDate, fmtDay } from '../lib/dates';
import { schedule } from '../lib/trip';
import { Icon, type IconName } from './Icon';

type Status = 'done' | 'started' | 'todo' | 'info';

export interface Step {
  id: 'entry' | 'where' | 'route' | 'book' | 'prepare' | 'together' | 'arrive' | 'travel';
  title: string;
  text: string;
  href: string;
  cta: string;
  icon: IconName;
}

export const STEPS: Step[] = [
  { id: 'entry', title: 'Check you can go', text: 'Your passport, and which visa you need for your nationality: most people use the e-Visa.', href: '#/ready', cta: 'Check my entry', icon: 'globe' },
  { id: 'where', title: 'Choose where and when', text: 'See which places are at their best in your month, and fly over India to compare them.', href: '#/india', cta: 'Explore India', icon: 'india' },
  { id: 'route', title: 'Build your route', text: 'Pick cities and nights, or start from a complete India tour. Ghumo India works out every date, checks the pace, and warns about closed days and festivals.', href: '#/trip', cta: 'Build my route', icon: 'route' },
  { id: 'book', title: 'Book in the right order', text: 'Flights first, then the e-Visa (it asks for your arrival), stays, trains when booking opens, and guides.', href: '#/book', cta: 'Open my checklist', icon: 'ticket' },
  { id: 'prepare', title: 'Get ready', text: 'Health and insurance, money, phone and internet, local laws and customs.', href: '#/ready', cta: 'Read the essentials', icon: 'badge' },
  { id: 'together', title: 'Find travel companions', text: 'Optional: meet travellers in the same places on the same dates, and plan a day out together.', href: '#/people', cta: 'Find people', icon: 'users' },
  { id: 'arrive', title: 'Arrive safely', text: 'The two online forms in the last 3 days, then from the plane to your hotel without touts.', href: '#/arrive', cta: 'Plan my arrival', icon: 'plane' },
  { id: 'travel', title: 'Travel safely', text: 'Scams to know, getting home safely, emergency numbers and the nearest help in every city.', href: '#/safety', cta: 'Safety and help', icon: 'shield' },
];

const PREPARE = ['health', 'insurance', 'money', 'phone'];
const ARRIVE = ['arrival-card', 'air-suvidha', 'arrival-plan'];

export function useStepStatus(): Record<Step['id'], { status: Status; note: string; when?: string }> {
  const { trip, checks, prefs } = useStore();
  const { me } = useSocial();
  const list = buildChecklist(trip, destination);
  const done = list.filter((i) => checks[i.id]).length;
  const hasRoute = trip.stops.length > 0;
  const start = trip.start;
  const end = schedule(trip).end;
  const count = (ids: string[]) => ids.filter((id) => checks[id]).length;
  const partial = (ids: string[], noun: string): { status: Status; note: string } => {
    const n = count(ids);
    return n === ids.length ? { status: 'done', note: 'All ' + n + ' ' + noun + ' ready' } : { status: n ? 'started' : 'todo', note: n ? n + ' of ' + ids.length + ' ' + noun + ' ready' : '' };
  };
  return {
    entry: prefs.passport && checks.passport ? { status: 'done', note: 'Passport and visa type checked' }
      : { status: prefs.passport || checks.passport ? 'started' : 'todo', note: '',
        when: start ? 'Now. Your passport must be valid until at least ' + fmtDate(addMonths(start, 6)) + '.' : 'Now, before you plan anything.' },
    where: hasRoute ? { status: 'done', note: trip.stops.length + (trip.stops.length === 1 ? ' destination chosen' : ' destinations chosen') } : { status: 'todo', note: '' },
    route: hasRoute && start ? { status: 'done', note: 'Dates set' } : hasRoute ? { status: 'started', note: 'Add a start date' } : { status: 'todo', note: '' },
    book: !hasRoute ? { status: 'todo', note: 'Needs a route' } : done === list.length ? { status: 'done', note: 'All ' + list.length + ' done' }
      : { status: done ? 'started' : 'todo', note: done + ' of ' + list.length + ' done',
        when: start ? 'Flights now. e-Visa between ' + fmtDate(addDays(start, -120)) + ' and ' + fmtDate(addDays(start, -4)) + '. Trains from 60 days before each ride.' : undefined },
    prepare: { ...partial(PREPARE, 'things'), when: start ? 'In the weeks before ' + fmtDate(start) + '.' : undefined },
    together: me ? { status: 'done', note: 'Profile ready' } : { status: 'todo', note: '', when: hasRoute ? 'Once your route is set.' : undefined },
    arrive: { ...partial(ARRIVE, 'steps'), when: start ? 'Arrival card from ' + fmtDay(addDays(start, -3)) + ', health form on ' + fmtDay(addDays(start, -1)) + ', landing ' + fmtDay(start) + '.' : undefined },
    travel: { status: 'info', note: '', when: start && end ? fmtDate(start) + ' – ' + fmtDate(end) + '.' : undefined },
  };
}

export function JourneySteps({ compact }: { compact?: boolean }) {
  const st = useStepStatus();
  const next = STEPS.find((s) => st[s.id].status !== 'done' && st[s.id].status !== 'info' && s.id !== 'together')?.id;
  return (
    <ol className={'journey' + (compact ? ' is-compact' : '')}>
      {STEPS.map((s, i) => {
        const x = st[s.id];
        return (
          <li key={s.id} className={'step step-' + x.status + (s.id === next ? ' is-next' : '')} data-step={s.id} data-reveal>
            <span className="step-n" aria-hidden="true">{x.status === 'done' ? <Icon name="check" /> : i + 1}</span>
            <div className="step-body">
              <h3><Icon name={s.icon} />{s.title}{s.id === next && <span className="tag tag-next">Next</span>}</h3>
              <p>{s.text}</p>
              {!compact && x.when && <p className="step-when"><Icon name="calendar" />{x.when}</p>}
              {x.note && <p className="step-note">{x.note}</p>}
              <a className={'btn btn-sm' + (s.id === next ? ' btn-primary' : '')} href={s.href}>{s.cta}<Icon name="chevronRight" /></a>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
