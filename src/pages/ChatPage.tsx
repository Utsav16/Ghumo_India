// One conversation: messages, shared routes (compared with mine), meetup proposals with RSVPs, report and block.
import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { destination } from '../data/catalog';
import { useDestination } from '../data/useDestination';
import { useStore } from '../app/store';
import { useToast } from '../app/toasts';
import { go } from '../app/router';
import { fmtDay } from '../lib/dates';
import { directionsUrl } from '../lib/links';
import { addStop } from '../lib/trip';
import { isSee } from '../lib/filter';
import { overlapOf } from '../social/match';
import { useSocial } from '../social/SocialContext';
import type { Conversation, Meetup, Message, PlanStop, Report } from '../social/types';
import { Icon } from '../components/Icon';
import { Avatar } from '../components/People';
import { Sheet } from '../components/Sheet';

function RouteCard({ plan, title, mine }: { plan: PlanStop[]; title: string; mine: boolean }) {
  const s = useSocial();
  const { trip, updateTrip } = useStore();
  const toast = useToast();
  return (
    <div className="route-msg">
      <strong><Icon name="route" />{mine ? 'Your route' : title}</strong>
      <ul>
        {plan.map((p) => {
          const together = mine ? null : s.plan.map((m) => overlapOf(m, p, 0)).find(Boolean);
          const inTrip = trip.stops.some((x) => x.dest === p.dest);
          const name = destination(p.dest)?.name || p.dest;
          return (
            <li key={p.dest + p.from} className={together ? 'is-together' : ''}>
              <span><strong>{name}</strong> {fmtDay(p.from)} – {fmtDay(p.to)}</span>
              {together && <span className="together">Together {fmtDay(together.from)} – {fmtDay(together.to)}</span>}
              {!mine && !inTrip && (
                <button type="button" className="link-btn" onClick={() => { updateTrip((t) => addStop(t, p.dest)); toast(name + ' added to your trip.'); }}>
                  Add {name} to my trip</button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MeetupCard({ msg, meetup }: { msg: Message; meetup: Meetup }) {
  const s = useSocial();
  const me = s.me?.id || '';
  const counts = { yes: 0, maybe: 0, no: 0 };
  Object.values(meetup.rsvp).forEach((v) => { counts[v]++; });
  const mine = meetup.rsvp[me];
  return (
    <div className="meetup-msg">
      <strong><Icon name="pin" />Meet at {meetup.placeName}</strong>
      <span>{destination(meetup.dest)?.name} · {fmtDay(meetup.date)} at {meetup.time}</span>
      {meetup.note && <span className="muted">{meetup.note}</span>}
      <span className="rsvp-count">{counts.yes} going{counts.maybe ? ' · ' + counts.maybe + ' maybe' : ''}{counts.no ? ' · ' + counts.no + " can't" : ''}</span>
      <div className="rsvp" role="group" aria-label="Your answer">
        {([['yes', 'Going'], ['maybe', 'Maybe'], ['no', "Can't"]] as const).map(([v, l]) => (
          <button key={v} type="button" className="chip" aria-pressed={mine === v} onClick={() => s.rsvp(msg.id, v)}>{l}</button>
        ))}
        {meetup.lat != null && meetup.lon != null && (
          <a className="btn btn-sm" href={directionsUrl(meetup.lat, meetup.lon)} target="_blank" rel="noopener noreferrer"><Icon name="nav" />Directions</a>
        )}
      </div>
    </div>
  );
}

function MeetupSheet({ conv, onClose }: { conv: Conversation; onClose: () => void }) {
  const s = useSocial();
  const other = conv.kind === 'direct' ? s.matches.find((m) => m.traveller.profile.id === conv.members[0]) : undefined;
  const options = conv.dest ? s.plan.filter((p) => p.dest === conv.dest) : other && other.overlaps.length
    ? other.overlaps.map((o) => ({ dest: o.dest, from: o.from, to: o.to })) : s.plan;
  const [destId, setDestId] = useState(options[0]?.dest || '');
  const win = options.find((o) => o.dest === destId) || options[0];
  const [date, setDate] = useState(win ? win.from : '');
  const [time, setTime] = useState('10:00');
  const [q, setQ] = useState('');
  const [place, setPlace] = useState<{ id?: string; name: string; lat?: number; lon?: number } | null>(null);
  const [note, setNote] = useState('');
  const st = useDestination(destId || undefined);
  const results = useMemo(() => {
    if (!st.data) return [];
    const needle = q.trim().toLowerCase();
    return st.data.places.filter((p) => (isSee(p) || p.cat === 'eat') && (!needle || p.name.toLowerCase().includes(needle))).slice(0, 8);
  }, [st.data, q]);
  const custom = q.trim();
  const ready = !!destId && !!date && !!time && !!(place || custom);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    const chosen = place || { name: custom.slice(0, 80) };
    s.send(conv.id, { kind: 'meetup', meetup: { dest: destId, placeId: chosen.id, placeName: chosen.name, lat: chosen.lat, lon: chosen.lon,
      date, time, note: note.trim().slice(0, 200), rsvp: s.me ? { [s.me.id]: 'yes' } : {} } });
    onClose();
  };

  return (
    <Sheet onClose={onClose} kind="meetup">
      <form onSubmit={submit}>
        <h2 id="sheet-title" className="sheet-title">Propose a meetup</h2>
        <p className="muted">Pick a busy public place for a first meeting: a sight, a café or a restaurant.</p>
        <div className="form-grid">
          <label className="field"><span className="legend">Where</span>
            <select id="mu-dest" value={destId} onChange={(e) => { setDestId(e.target.value); setPlace(null); const w = options.find((o) => o.dest === e.target.value); if (w) setDate(w.from); }}>
              {options.map((o) => <option key={o.dest + o.from} value={o.dest}>{destination(o.dest)?.name}</option>)}
            </select></label>
          <label className="field"><span className="legend">Day</span>
            <input id="mu-date" type="date" value={date} min={win?.from} max={win?.to} onChange={(e) => setDate(e.target.value)} /></label>
          <label className="field"><span className="legend">Time</span>
            <input id="mu-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
        </div>
        <label className="field"><span className="legend">Place</span>
          <input id="mu-place" type="search" value={place ? place.name : q} placeholder="Search a sight, café or restaurant"
            onChange={(e) => { setPlace(null); setQ(e.target.value); }} /></label>
        {!place && (
          <ul className="rows compact place-pick">
            {results.map((p) => (
              <li key={p.id} className="row"><button type="button" className="row-main" onClick={() => setPlace({ id: p.id, name: p.name, lat: p.lat, lon: p.lon })}>
                <span className="card-text"><span className="card-name">{p.name}</span><span className="card-sub">{p.sub}</span></span></button></li>
            ))}
            {st.status === 'loading' && <li className="muted">Loading places…</li>}
          </ul>
        )}
        <label className="field"><span className="legend">Note (optional)</span>
          <input id="mu-note" value={note} maxLength={200} placeholder="e.g. I'll wait at the main gate" onChange={(e) => setNote(e.target.value)} /></label>
        <button type="submit" className="btn btn-primary btn-block" disabled={!ready}><Icon name="pin" />Send proposal</button>
      </form>
    </Sheet>
  );
}

function ReportSheet({ userName, onDone, onClose }: { userName: string; onDone: (reason: Report['reason'], note: string, block: boolean) => void; onClose: () => void }) {
  const [reason, setReason] = useState<Report['reason']>('harassment');
  const [note, setNote] = useState('');
  const [block, setBlock] = useState(true);
  return (
    <Sheet onClose={onClose} kind="report">
      <form onSubmit={(e) => { e.preventDefault(); onDone(reason, note, block); }}>
        <h2 id="sheet-title" className="sheet-title">Report {userName}</h2>
        <fieldset><legend>What happened?</legend>
          <div className="opts" role="radiogroup">
            {([['harassment', 'Harassment or abuse'], ['scam', 'Scam or asking for money'], ['fake', 'Fake profile'], ['unsafe', 'Made me feel unsafe'], ['other', 'Something else']] as const).map(([v, l]) => (
              <label className="opt" key={v}><input type="radio" name="report" checked={reason === v} onChange={() => setReason(v)} /><span>{l}</span></label>
            ))}
          </div></fieldset>
        <label className="field"><span className="legend">Details (optional)</span>
          <textarea rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        <label className="switch"><input type="checkbox" checked={block} onChange={(e) => setBlock(e.target.checked)} /><span>Also block {userName}</span></label>
        <p className="fine">If you are in danger, call 112 now.</p>
        <button type="submit" className="btn btn-primary btn-block"><Icon name="shield" />Send report</button>
      </form>
    </Sheet>
  );
}

export function ChatPage({ id }: { id: string }) {
  const s = useSocial();
  const toast = useToast();
  const conv = s.conversations.find((c) => c.id === id);
  const messages = s.messages(id);
  const [text, setText] = useState('');
  const [sheet, setSheet] = useState<'meetup' | 'report' | null>(null);
  const end = useRef<HTMLLIElement>(null);
  const meId = s.me?.id || '';

  useEffect(() => {
    if (conv && s.unread(id)) s.markRead(id);
    end.current?.scrollIntoView({ block: 'end' });
  }, [messages.length, id]);

  if (!conv || !s.me) {
    return <div className="page"><div className="panel"><h2>Chat not found</h2><a className="btn" href="#/chats"><Icon name="back" />All chats</a></div></div>;
  }
  const other = conv.kind === 'direct' ? s.person(conv.members[0]) : undefined;
  const match = other ? s.matches.find((m) => m.traveller.profile.id === other.id) : undefined;
  const incoming = conv.status === 'request' && conv.requestedBy !== meId;
  const waiting = conv.status === 'request' && conv.requestedBy === meId;
  const canSend = conv.status === 'active';

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t || !canSend) return;
    s.send(id, { kind: 'text', text: t.slice(0, 2000) });
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } };
  const subtitle = conv.kind === 'group' ? conv.members.length + ' other travellers'
    : match ? match.reasons[0] : other ? other.country : '';

  return (
    <div className="chat-page">
      <header className="chat-head">
        <a className="icon-btn" href="#/chats" aria-label="All chats"><Icon name="back" /></a>
        {other ? <Avatar p={other} size="sm" /> : <span className="avatar avatar-sm avatar-group" aria-hidden="true"><Icon name="users" /></span>}
        <div className="chat-title"><strong id="chat-title">{conv.title}</strong><span className="muted">{subtitle}</span></div>
        {other && (
          <details className="menu">
            <summary className="icon-btn" aria-label="More"><Icon name="chevron" /></summary>
            <div className="menu-pop">
              <button type="button" onClick={() => setSheet('report')}><Icon name="shield" />Report {other.name}</button>
              <button type="button" onClick={() => { s.block(other.id); toast(other.name + ' is blocked.'); go('#/chats', true); }}><Icon name="x" />Block {other.name}</button>
            </div>
          </details>
        )}
      </header>
      <p className="chat-safety"><Icon name="shield" />Meet in public places. Never share your passport, money or room number.</p>

      <ol className="messages" aria-live="polite" aria-labelledby="chat-title">
        {messages.map((m) => {
          if (m.body.kind === 'system') return <li key={m.id} className="msg-system">{m.body.text}</li>;
          const mine = m.from === meId;
          const who = mine ? undefined : s.person(m.from);
          return (
            <li key={m.id} className={'msg' + (mine ? ' mine' : '')} data-kind={m.body.kind}>
              {!mine && conv.kind === 'group' && who && <span className="msg-who">{who.name}</span>}
              {m.body.kind === 'text' && <p className="bubble">{m.body.text}</p>}
              {m.body.kind === 'route' && <RouteCard plan={m.body.plan} title={m.body.title} mine={mine} />}
              {m.body.kind === 'meetup' && <MeetupCard msg={m} meetup={m.body.meetup} />}
              <span className="msg-meta">{new Date(m.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}{m.demo ? ' · demo reply' : ''}</span>
            </li>
          );
        })}
        <li ref={end} className="msg-end" aria-hidden="true" />
      </ol>

      {incoming && (
        <div className="request-bar">
          <span>{conv.title} wants to chat with you.</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => s.respond(id, true)}><Icon name="check" />Accept</button>
          <button type="button" className="btn btn-sm" onClick={() => { s.respond(id, false); go('#/chats', true); }}>Decline</button>
        </div>
      )}
      {waiting && <p className="request-bar muted">Waiting for {conv.title} to accept your request.</p>}

      <form className="composer" onSubmit={send}>
        <div className="composer-tools">
          <button type="button" className="btn btn-sm" disabled={!canSend || !s.plan.length}
            onClick={() => s.send(id, { kind: 'route', plan: s.plan, title: s.me!.name + "'s route" })}><Icon name="route" />Share my route</button>
          <button type="button" className="btn btn-sm" disabled={!canSend || !s.plan.length} onClick={() => setSheet('meetup')}><Icon name="pin" />Propose a meetup</button>
        </div>
        <div className="composer-row">
          <label className="sr-only" htmlFor="composer-text">Message</label>
          <textarea id="composer-text" rows={1} value={text} maxLength={2000} disabled={!canSend}
            placeholder={canSend ? 'Write a message' : 'You can write once the request is accepted'} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} />
          <button type="submit" className="btn btn-primary" disabled={!canSend || !text.trim()} aria-label="Send"><Icon name="nav" /></button>
        </div>
      </form>

      {sheet === 'meetup' && <MeetupSheet conv={conv} onClose={() => setSheet(null)} />}
      {sheet === 'report' && other && (
        <ReportSheet userName={other.name} onClose={() => setSheet(null)} onDone={(reason, note, block) => {
          s.report(other.id, reason, note);
          setSheet(null);
          if (block) { s.block(other.id); go('#/chats', true); }
          toast('Thank you. ' + (s.mode === 'demo' ? 'In demo mode the report is kept on this device.' : 'Our team will review it.') + (block ? ' ' + other.name + ' is blocked.' : ''));
        }} />
      )}
    </div>
  );
}
