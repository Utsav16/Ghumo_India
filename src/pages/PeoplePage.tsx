// Travel together: who will be where I am, when I am there, ranked by how well we would travel together.
import { useState } from 'react';
import { destination } from '../data/catalog';
import { useStore } from '../app/store';
import { go } from '../app/router';
import { fmtDay } from '../lib/dates';
import { useSocial, groupId } from '../social/SocialContext';
import type { Match } from '../social/types';
import { Icon } from '../components/Icon';
import { Avatar, TrustBadges } from '../components/People';
import { Sheet } from '../components/Sheet';

const FLEX = [[0, 'Exact dates'], [1, '± 1 day'], [3, '± 3 days'], [7, '± 1 week']] as const;

function monthTitle(month: string) {
  const [y, m] = month.split('-');
  return new Date(Date.UTC(+y, +m - 1, 1)).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

function HelloSheet({ m, onClose }: { m: Match; onClose: () => void }) {
  const { me, requestChat } = useSocial();
  const p = m.traveller.profile, o = m.overlaps[0];
  const place = destination(o.dest)?.name || o.dest;
  const [text, setText] = useState('Hi ' + p.name + ", I'm " + (me?.name || '') + (me?.country ? ' from ' + me.country : '') + '. I will be in ' + place +
    ' around ' + fmtDay(o.from) + ' too. Would you like to explore together?');
  return (
    <Sheet onClose={onClose} kind="hello">
      <h2 id="sheet-title" className="sheet-title">Say hello to {p.name}</h2>
      <p className="muted">Your first message is a request. {p.name} sees your profile and your cities and dates, never where you stay, and can accept or decline.</p>
      <label className="field"><span className="legend">Message</span>
        <textarea id="hello-text" rows={4} maxLength={500} value={text} onChange={(e) => setText(e.target.value)} /></label>
      <button type="button" className="btn btn-primary btn-block" disabled={!text.trim()}
        onClick={() => { const id = requestChat(m.traveller, text.trim()); onClose(); go('#/chats/' + id); }}>
        <Icon name="nav" />Send request</button>
    </Sheet>
  );
}

function MatchCard({ m, onHello }: { m: Match; onHello: () => void }) {
  const { conversations } = useSocial();
  const p = m.traveller.profile;
  const conv = conversations.find((c) => c.kind === 'direct' && c.members[0] === p.id);
  return (
    <article className="match panel" data-person={p.id}>
      <div className="match-head">
        <Avatar p={p} />
        <div className="match-who">
          <strong>{p.name}</strong>
          <span className="muted">{p.country} · {p.ageRange} · speaks {p.languages.join(', ')}</span>
          <TrustBadges p={p} />
        </div>
        <span className="score" title="How well your dates, style and trust line up (out of 100)" aria-label={'Match ' + m.score + ' out of 100'}>{m.score}</span>
      </div>
      {p.bio && <p className="match-bio">{p.bio}</p>}
      <ul className="reasons">{m.reasons.map((r) => <li key={r}><Icon name="check" />{r}</li>)}</ul>
      <div className="match-actions">
        {conv ? <a className="btn btn-sm" href={'#/chats/' + conv.id}><Icon name="nav" />{conv.status === 'request' ? 'Request sent' : 'Open chat'}</a>
          : <button type="button" className="btn btn-sm btn-primary" onClick={onHello}><Icon name="nav" />Say hello</button>}
      </div>
    </article>
  );
}

export function PeoplePage() {
  const s = useSocial();
  const { trip } = useStore();
  const [hello, setHello] = useState<Match | null>(null);
  const f = s.filters;
  const set = (patch: Partial<typeof f>) => s.setFilters({ ...f, ...patch });
  const inGroup = (dest: string, month: string) => s.conversations.some((c) => c.id === groupId(dest, month));

  return (
    <div className="page people">
      <section className="people-intro">
        <h1 className="page-title"><Icon name="users" />Travel together</h1>
        <p>Meet travellers who will be in the same place at the same time: share a guide or a car, plan a day out, or just have dinner company.
          Matches are ranked by days together, travel style and trust.</p>
        {s.mode === 'demo' && (
          <p className="demo-note"><Icon name="info" />Demo mode: the travellers here are made-up examples, so you can try everything. Real travellers
            appear once Ghumo India has its server.</p>
        )}
      </section>

      {!s.me ? (
        <section className="panel cta-panel">
          <h2><Icon name="users" />Create your traveller profile</h2>
          <p className="muted">A first name, your country, languages and travel style. It takes a minute.</p>
          <a className="btn btn-primary" href="#/profile"><Icon name="plus" />Create profile</a>
        </section>
      ) : (
        <section className="panel me-card">
          <div className="match-head">
            <Avatar p={s.me} />
            <div className="match-who"><strong>{s.me.name}</strong>
              <span className="muted">{s.me.country} · {s.me.ageRange} · {s.me.visible ? 'visible to matching travellers' : 'hidden from other travellers'}</span></div>
            <a className="btn btn-sm" href="#/profile">Edit</a>
          </div>
        </section>
      )}

      {!s.plan.length ? (
        <section className="panel cta-panel">
          <h2><Icon name="calendar" />Add dates to your trip</h2>
          <p className="muted">Matching works on real dates. Add destinations and a start date to your trip{trip.stops.length ? '' : ', or start from a popular route'}.</p>
          <a className="btn btn-primary" href="#/trip"><Icon name="route" />Go to my trip</a>
        </section>
      ) : (
        <>
          <section className="panel plans" aria-labelledby="plans-h">
            <h2 id="plans-h"><Icon name="calendar" />Your dates</h2>
            <ul className="plan-list">
              {s.plan.map((p) => (
                <li key={p.dest + p.from}><strong>{destination(p.dest)?.name}</strong> <span className="muted">{fmtDay(p.from)} – {fmtDay(p.to)}</span></li>
              ))}
            </ul>
            <div className="filters" role="group" aria-label="Filters">
              <label className="field-inline"><span>Dates</span>
                <select id="flt-flex" value={f.flexDays} onChange={(e) => set({ flexDays: Number(e.target.value) })}>
                  {FLEX.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select></label>
              <label className="field-inline"><span>Where</span>
                <select id="flt-dest" value={f.dest} onChange={(e) => set({ dest: e.target.value })}>
                  <option value="all">All my stops</option>
                  {[...new Set(s.plan.map((p) => p.dest))].map((d) => <option key={d} value={d}>{destination(d)?.name}</option>)}
                </select></label>
              <label className="switch"><input id="flt-women" type="checkbox" checked={f.womenOnly} onChange={(e) => set({ womenOnly: e.target.checked })} /><span>Women only</span></label>
              <label className="switch"><input id="flt-verified" type="checkbox" checked={f.verifiedOnly} onChange={(e) => set({ verifiedOnly: e.target.checked })} /><span>ID verified only</span></label>
              <label className="switch"><input id="flt-lang" type="checkbox" checked={f.sharedLanguage} onChange={(e) => set({ sharedLanguage: e.target.checked })} /><span>Speaks my language</span></label>
            </div>
          </section>

          {s.me && (
            <section aria-labelledby="matches-h">
              <h2 id="matches-h" className="section-title">Best matches <span className="count-badge">{s.matches.length}</span></h2>
              {s.matches.length ? (
                <div className="match-grid" id="matches">
                  {s.matches.map((m) => <MatchCard key={m.traveller.profile.id} m={m} onHello={() => setHello(m)} />)}
                </div>
              ) : <p className="panel muted">Nobody matches these filters yet. Try more flexible dates, or turn a filter off.</p>}
            </section>
          )}

          <section aria-labelledby="groups-h">
            <h2 id="groups-h" className="section-title">Group chats on your route</h2>
            <div className="route-grid">
              {s.groupsForPlan.map((g) => (
                <article className="route-card group-card" key={g.dest + g.month} data-group={g.dest + '-' + g.month}>
                  <h3>{destination(g.dest)?.name} travellers</h3>
                  <p className="route-stops">{monthTitle(g.month)}</p>
                  <p className="muted">{g.members.length} {g.members.length === 1 ? 'traveller' : 'travellers'} there this month. Ask for tips, share a car, find dinner company.</p>
                  <div className="route-foot">
                    {inGroup(g.dest, g.month)
                      ? <a className="btn btn-sm" href={'#/chats/' + groupId(g.dest, g.month)}>Open group</a>
                      : <button type="button" className="btn btn-sm" disabled={!s.me}
                        onClick={() => go('#/chats/' + s.joinGroup(g.dest, g.month))}><Icon name="plus" />Join group</button>}
                  </div>
                </article>
              ))}
            </div>
            {!s.me && <p className="muted">Create your profile to join groups.</p>}
          </section>
        </>
      )}

      <section className="panel safety-tips" aria-labelledby="meet-safe-h">
        <h2 id="meet-safe-h"><Icon name="shield" />Meeting other travellers safely</h2>
        <ul>
          <li>Meet for the first time in a busy public place, in daylight, and tell someone where you are going.</li>
          <li>Keep your passport, money and hotel room number to yourself. Never send money to someone you met here.</li>
          <li>Trust your instincts. Block and report anyone who makes you uncomfortable; the Safety tab has 112 and local help.</li>
        </ul>
      </section>
      {hello && <HelloSheet m={hello} onClose={() => setHello(null)} />}
    </div>
  );
}
