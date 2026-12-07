// Small pieces for showing travellers: avatar initials, trust badges, a demo tag.
import type { Profile } from '../social/types';
import { Icon } from './Icon';

const TONES = ['t1', 't2', 't3', 't4', 't5', 't6'];

export function Avatar({ p, size }: { p: Pick<Profile, 'name' | 'id'>; size?: 'sm' | 'lg' }) {
  const n = [...p.id].reduce((a, c) => a + c.charCodeAt(0), 0);
  return <span className={'avatar ' + TONES[n % TONES.length] + (size ? ' avatar-' + size : '')} aria-hidden="true">{p.name.slice(0, 1).toUpperCase()}</span>;
}

export function TrustBadges({ p }: { p: Profile }) {
  return (
    <span className="badges">
      {p.verified.id && <span className="badge badge-id"><Icon name="check" />ID verified</span>}
      {!p.verified.id && p.verified.phone && <span className="badge"><Icon name="phone" />Phone verified</span>}
      {p.rating && p.rating.count > 0 && <span className="badge"><Icon name="star" />{p.rating.avg.toFixed(1)} · {p.rating.count} {p.rating.count === 1 ? 'review' : 'reviews'}</span>}
      {p.womenOnly && <span className="badge">Women only</span>}
      {p.demo && <span className="badge badge-demo">Demo</span>}
    </span>
  );
}

export const LANGUAGES = ['English', 'Hindi', 'Spanish', 'French', 'German', 'Italian', 'Portuguese', 'Dutch', 'Japanese', 'Chinese', 'Korean',
  'Russian', 'Hebrew', 'Arabic', 'Swedish', 'Vietnamese'];

export const INTERESTS: Array<[string, string]> = [['heritage', 'History & temples'], ['nature', 'Nature & views'], ['food', 'Food'],
  ['adventure', 'Treks & adventure'], ['spiritual', 'Yoga & spiritual'], ['shopping', 'Markets & shopping'], ['photo', 'Photography'], ['quiet', 'Quiet & offbeat']];
