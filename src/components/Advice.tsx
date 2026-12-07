// Shared pieces for showing advice: tips with their sources, what touts say and what to do, and trip warnings.
import type { ScamLine, Src, Tip } from '../data/advice';
import type { Note } from '../lib/advice';
import { Icon, type IconName } from './Icon';

export function SourceLinks({ src }: { src?: Src[] }) {
  if (!src || !src.length) return null;
  return (
    <span className="src">
      {' '}(
      {src.map((s, i) => (
        <span key={s.url + i}>{i ? ', ' : ''}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></span>
      ))}
      )
    </span>
  );
}

export function TipList({ tips, className }: { tips: Tip[]; className?: string }) {
  if (!tips.length) return null;
  return (
    <ul className={'tip-list' + (className ? ' ' + className : '')}>
      {tips.map((t, i) => <li key={i}>{t.text}<SourceLinks src={t.src} /></li>)}
    </ul>
  );
}

export function ScamCards({ scams }: { scams: ScamLine[] }) {
  if (!scams.length) return null;
  return (
    <ul className="scams">
      {scams.map((s) => (
        <li className="scam" key={s.id} data-scam={s.id}>
          <p className="scam-they"><span className="scam-tag">They say</span>{s.they}</p>
          <p className="scam-you"><span className="scam-tag">You do</span>{s.you}<SourceLinks src={s.src} /></p>
        </li>
      ))}
    </ul>
  );
}

const TONE_ICON: Record<Note['tone'], IconName> = { alert: 'shield', warn: 'info', info: 'sparkle' };

export function NoteList({ notes, className }: { notes: Note[]; className?: string }) {
  if (!notes.length) return null;
  return (
    <ul className={'notes' + (className ? ' ' + className : '')}>
      {notes.map((n) => (
        <li key={n.id} className={'note note-' + n.tone} data-note={n.id}>
          <Icon name={TONE_ICON[n.tone]} />
          <span>{n.text}<SourceLinks src={n.src} />
            {n.link && <> <a href={n.link.url} target="_blank" rel="noopener noreferrer">{n.link.label}</a></>}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A collapsible topic with tips; used on the Safety, Prepare and city pages. */
export function TipTopic({ id, icon, title, tips, open, children }: {
  id: string; icon: IconName; title: string; tips?: Tip[]; open?: boolean; children?: React.ReactNode;
}) {
  return (
    <details className="tip-topic" id={id} open={open}>
      <summary><Icon name={icon} /><span>{title}</span></summary>
      <div className="tip-topic-body">
        {tips && <TipList tips={tips} />}
        {children}
      </div>
    </details>
  );
}
