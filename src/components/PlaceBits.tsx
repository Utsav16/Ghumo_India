// Small pieces shared by the lists: the icon + name + detail label, and the heart button.
import { cat } from '../data/catalog';
import type { CatId, Place } from '../data/types';
import { useStore, type SavedPlace } from '../app/store';
import { useToast } from '../app/toasts';
import { Icon } from './Icon';

export function CatDot({ id }: { id: CatId | 'help' }) {
  const icon = id === 'help' ? 'hospital' : cat(id).icon;
  return <span className={'cat-dot cat-' + id}><Icon name={icon} /></span>;
}

export function PlaceLabel({ p, detail }: { p: { cat: CatId; name: string }; detail: string }) {
  return (
    <>
      <CatDot id={p.cat} />
      <span className="card-text">
        <span className="card-name">{p.name}</span>
        <span className="card-sub">{detail}</span>
      </span>
    </>
  );
}

export function VegBadge({ veg }: { veg?: 'only' | 'yes' }) {
  if (!veg) return null;
  return <span className={'veg veg-' + veg}><Icon name="leaf" />{veg === 'only' ? 'Pure veg' : 'Veg options'}</span>;
}

export function SaveButton({ place, variant }: { place: Place | SavedPlace; variant: 'icon' | 'text' }) {
  const { isSaved, toggleSave } = useStore();
  const toast = useToast();
  const on = isSaved(place.id);
  const click = () => {
    const now = toggleSave(place);
    toast(now ? 'Saved ' + place.name + '. Find it in your trip.' : 'Removed ' + place.name + ' from saved places.');
  };
  if (variant === 'text') {
    return (
      <button type="button" className={'btn save-text' + (on ? ' is-on' : '')} aria-pressed={on} onClick={click}>
        <Icon name="heart" />{on ? 'Saved' : 'Save'}
      </button>
    );
  }
  return (
    <button type="button" className="save-btn" aria-pressed={on} onClick={click}
      aria-label={on ? 'Remove ' + place.name + ' from saved places' : 'Save ' + place.name}>
      <Icon name="heart" />
    </button>
  );
}
