// Opening and closing a place's details from anywhere in the app, and "show this place on the map".
import { createContext, useContext } from 'react';
import { go } from './router';

export interface Nav {
  openPlace: (dest: string, id: string, opts?: { replace?: boolean }) => void;
  closePlace: () => void;
}

export const NavContext = createContext<Nav>({ openPlace: () => {}, closePlace: () => {} });

export function useNav(): Nav {
  return useContext(NavContext);
}

let pendingFocus: string | null = null;

/** Go to a destination's map, zoomed to one place. */
export function showOnMap(dest: string, id: string): void {
  pendingFocus = id;
  go('#/d/' + dest + '/map', true);
}

/** The place the destination map should zoom to when it opens. It is cleared after this render, so React's
 *  double render in development still sees it. */
export function takePendingFocus(): string | null {
  const id = pendingFocus;
  if (id) setTimeout(() => { if (pendingFocus === id) pendingFocus = null; }, 0);
  return id;
}
