// Bottom sheet on phones, side panel on wide screens. Traps focus, closes on Escape or a tap outside.
import { useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icon';

function focusables(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'))
    .filter((el) => el.getClientRects().length > 0);
}

export function Sheet({ onClose, kind, children }: { onClose: () => void; kind?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    document.body.classList.add('has-sheet');
    ref.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close.current(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.classList.remove('has-sheet');
      if (before && before.isConnected) before.focus({ preventScroll: true });
    };
  }, []);

  const trap = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab' || !ref.current) return;
    const items = focusables(ref.current);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };

  return createPortal(
    <div id="sheet-root">
      <div className="backdrop" onClick={() => close.current()} />
      <div ref={ref} className={'sheet' + (kind ? ' sheet-' + kind : '')} role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabIndex={-1} onKeyDown={trap}>
        <button type="button" className="icon-btn sheet-close" onClick={() => close.current()} aria-label="Close"><Icon name="x" /></button>
        <div className="sheet-body">{children}</div>
      </div>
    </div>,
    document.body,
  );
}
