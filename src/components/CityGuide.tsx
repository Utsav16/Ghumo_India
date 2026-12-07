// "Know before you go" for one destination: notices in force, this month's season notes, arriving, getting around,
// the scams to watch for, local rules, and notes for women, water, wildlife and shopping. Every tip is sourced.
import type { Destination } from '../data/types';
import { CITY } from '../data/advice';
import { noticesFor, scamsFor } from '../lib/advice';
import { todayIso } from '../lib/dates';
import { MON } from '../lib/seasons';
import { Icon } from './Icon';
import { ScamCards, SourceLinks, TipList, TipTopic } from './Advice';

export function CityGuide({ d, month }: { d: Destination; month?: number }) {
  const a = CITY[d.id] || {};
  const now = month || new Date().getMonth() + 1;
  const notices = noticesFor(d.id, todayIso());
  const scams = scamsFor(d.id);
  const seasonNow = (a.season || []).filter((t) => t.months.includes(now));
  const sections: Array<[string, string, typeof a.arrive]> = [
    ['arrive', 'Arriving', a.arrive], ['around', 'Getting around', a.around], ['rules', 'Local rules', a.rules], ['women', 'Women travellers', a.women],
    ['water', 'Swimming and water', a.water], ['wildlife', 'Animals', a.wildlife], ['buy', 'Shopping without being cheated', a.buy],
  ];
  return (
    <section className="guide" aria-labelledby="guide-h" id="guide">
      <h2 id="guide-h"><Icon name="shield" />Know before you go</h2>
      {notices.map((n) => (
        <div className="notice" key={n.id} data-notice={n.id}>
          <strong>{n.title}</strong>
          <p>{n.text} <a href={n.link.url} target="_blank" rel="noopener noreferrer">{n.link.label}</a><SourceLinks src={n.src} /></p>
        </div>
      ))}
      {seasonNow.length > 0 && (
        <div className="guide-now">
          <p className="legend">In {MON[now - 1]}</p>
          <TipList tips={seasonNow} />
        </div>
      )}
      {scams.length > 0 && (
        <TipTopic id="guide-scams" icon="info" title={'Scams to watch for in ' + d.name + ' (' + scams.length + ')'} open>
          <ScamCards scams={scams} />
        </TipTopic>
      )}
      {sections.filter(([, , tips]) => tips && tips.length).map(([id, title, tips]) => (
        <TipTopic key={id} id={'guide-' + id} icon={id === 'arrive' ? 'plane' : id === 'around' ? 'car' : id === 'buy' ? 'ticket' : id === 'women' ? 'users' : id === 'water' ? 'leaf' : id === 'wildlife' ? 'mountain' : 'shield'}
          title={title} tips={tips} />
      ))}
      {(a.season || []).length > 0 && (
        <TipTopic id="guide-season" icon="calendar" title="Through the year"
          tips={(a.season || []).map((t) => ({ ...t, text: t.months.map((m) => MON[m - 1]).join(', ') + ': ' + t.text }))} />
      )}
      <p className="fine">Also read the traveller tips below, and Ghumo's <a href="#/safety">Safety</a> page for what to do if something goes wrong.</p>
    </section>
  );
}
