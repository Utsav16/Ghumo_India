// The top of a page: a photo of an Indian landscape or monument (slowly zooming), the page's kicker and title over it,
// and the photo's credit. The photo comes from a destination (its credited Wikimedia Commons photo) or is given.
import type { ReactNode } from 'react';
import { destination } from '../data/catalog';
import type { Photo } from '../data/types';
import { Icon, type IconName } from './Icon';

export function PageHero({ dest, photo, kicker, title, icon, className, children }: {
  dest?: string; photo?: Photo | null; kicker: ReactNode; title: ReactNode; icon: IconName; className?: string; children?: ReactNode;
}) {
  const d = dest ? destination(dest) : undefined;
  const ph = photo || d?.photo || null;
  const big = d && ['agra', 'udaipur', 'varanasi', 'alleppey', 'goa', 'coorg', 'jodhpur'].includes(d.id);
  return (
    <section className={'page-hero' + (ph ? ' has-photo' : '') + (className ? ' ' + className : '')} data-reveal>
      {ph && (
        <img className="page-hero-img" src={ph.src} alt="" decoding="async"
          srcSet={big && d ? 'photos/' + d.id + '.jpg 1000w, photos/hero/' + d.id + '.jpg 1600w' : undefined} sizes={big ? '(min-width: 960px) 1200px, 100vw' : undefined} />
      )}
      <div className="page-hero-body">
        <p className="kicker">{kicker}</p>
        <h1 className="page-title"><Icon name={icon} />{title}</h1>
        {children}
      </div>
      {ph && (
        <p className="page-hero-credit">{d ? d.name + ' · ' : ''}Photo: <a href={ph.page} target="_blank" rel="noopener noreferrer">{ph.author}</a>, {ph.license}</p>
      )}
    </section>
  );
}
