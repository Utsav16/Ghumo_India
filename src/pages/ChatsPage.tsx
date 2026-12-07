// All conversations: requests waiting for an answer first, then chats with the newest message on top.
import { useSocial } from '../social/SocialContext';
import type { Conversation, Message } from '../social/types';
import { Icon } from '../components/Icon';
import { Avatar } from '../components/People';

function preview(m: Message | undefined, me: string): string {
  if (!m) return '';
  const who = m.from === me ? 'You: ' : '';
  switch (m.body.kind) {
    case 'text': return who + m.body.text;
    case 'route': return who + 'shared a route';
    case 'meetup': return who + 'proposed meeting at ' + m.body.meetup.placeName;
    default: return m.body.text;
  }
}

function timeOf(iso: string): string {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export function ChatsPage() {
  const s = useSocial();
  const meId = s.me?.id || '';
  const last = (c: Conversation) => { const ms = s.messages(c.id); return ms[ms.length - 1]; };
  const sorted = [...s.conversations].sort((a, b) => (last(b)?.at || b.createdAt).localeCompare(last(a)?.at || a.createdAt));
  const incoming = sorted.filter((c) => c.status === 'request' && c.requestedBy !== meId);
  const rest = sorted.filter((c) => !(c.status === 'request' && c.requestedBy !== meId));

  const row = (c: Conversation) => {
    const m = last(c);
    const other = c.kind === 'direct' ? s.person(c.members[0]) : undefined;
    const n = s.unread(c.id);
    return (
      <li key={c.id}>
        <a className={'chat-row' + (n ? ' has-unread' : '')} href={'#/chats/' + c.id} data-conv={c.id}>
          {other ? <Avatar p={other} /> : <span className="avatar avatar-group" aria-hidden="true"><Icon name="users" /></span>}
          <span className="card-text">
            <span className="card-name">{c.title}{c.status === 'request' && c.requestedBy === meId ? ' · request sent' : ''}</span>
            <span className="card-sub">{preview(m, meId)}</span>
          </span>
          <span className="chat-meta">
            {m && <span className="chat-time">{timeOf(m.at)}</span>}
            {n > 0 && <span className="unread" aria-label={n + ' unread'}>{n}</span>}
          </span>
        </a>
      </li>
    );
  };

  return (
    <div className="page chats">
      <h1 className="page-title"><Icon name="nav" />Chats</h1>
      {s.mode === 'demo' && <p className="demo-note"><Icon name="info" />Demo mode: replies from demo travellers are simulated.</p>}
      {!s.conversations.length && (
        <section className="panel cta-panel">
          <h2>No chats yet</h2>
          <p className="muted">Find travellers on your dates and say hello, or join the group chat for a stop on your route.</p>
          <a className="btn btn-primary" href="#/people"><Icon name="users" />Find travel companions</a>
        </section>
      )}
      {incoming.length > 0 && (
        <section aria-labelledby="req-h">
          <h2 id="req-h" className="section-title">Requests <span className="count-badge">{incoming.length}</span></h2>
          <ul className="chat-list">{incoming.map(row)}</ul>
        </section>
      )}
      {rest.length > 0 && (
        <section aria-labelledby="conv-h">
          {incoming.length > 0 && <h2 id="conv-h" className="section-title">Chats</h2>}
          <ul className="chat-list">{rest.map(row)}</ul>
        </section>
      )}
    </div>
  );
}
