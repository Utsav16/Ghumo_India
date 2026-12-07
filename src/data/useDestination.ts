import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { loadDestination, loaded } from './catalog';
import type { DestinationData } from './types';

export type DestState =
  | { status: 'loading'; data?: undefined; error?: undefined }
  | { status: 'ready'; data: DestinationData; error?: undefined }
  | { status: 'error'; data?: undefined; error: string };

/** Loads one destination's data file on first use. The request starts during the render that needs it, and
 *  the places appear in the same frame the file arrives. */
export function useDestination(id: string | undefined): DestState {
  const [state, setState] = useState<DestState>(() => {
    const d = id ? loaded(id) : undefined;
    return d ? { status: 'ready', data: d } : { status: 'loading' };
  });
  useLayoutEffect(() => {
    if (!id) return;
    let live = true;
    const d = loaded(id);
    if (d) {
      setState((s) => (s.data === d ? s : { status: 'ready', data: d }));
      return;
    }
    setState({ status: 'loading' });
    loadDestination(id).then(
      (data) => { if (live) flushSync(() => setState({ status: 'ready', data })); },
      (e: Error) => { if (live) setState({ status: 'error', error: e.message }); },
    );
    return () => { live = false; };
  }, [id]);
  return state;
}
