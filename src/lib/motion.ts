// Motion helpers. Everything moves only when the reader has not asked for less motion, and never in "still"
// mode (?still in the address, used for screenshots), so content is never hidden waiting for an animation.
import { useEffect, useRef, useState } from 'react';

export function calm(): boolean {
  return document.documentElement.classList.contains('still') || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Fade sections in as they scroll into view. Children with data-reveal get the class "is-in". */
export function useReveal<T extends HTMLElement>(): React.RefObject<T | null> {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-in)'));
    if (calm() || !('IntersectionObserver' in window)) { items.forEach((el) => el.classList.add('is-in')); return; }
    // Only a page that runs this hook hides its sections before they scroll in (see .reveal-on in motion.css).
    root.classList.add('reveal-on');
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  });
  return ref;
}

/** Count up to a number once (about a second), for headline figures. */
export function useCountUp(target: number, ms = 1100): number {
  const [n, setN] = useState(() => (calm() ? target : 0));
  useEffect(() => {
    if (calm()) { setN(target); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      setN(Math.round(target * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return n;
}
