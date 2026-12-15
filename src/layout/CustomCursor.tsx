import { useEffect, useRef } from 'react';
import { gsap } from '../motion/gsap';
import { ACCENTS } from '../styles/palette';
import { useReducedMotion } from '../motion/reducedMotion';

const HOT = 'a, button, select, label, [data-cursor="media"]';

/** Lerping ring that follows the pointer. Fine pointers only; off under reduced motion. */
export function CustomCursor() {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced || !window.matchMedia('(pointer: fine)').matches) return;

    let x = 0;
    let y = 0;
    let tx = 0;
    let ty = 0;
    let shown = false;
    let tint = -1;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      tx = e.clientX;
      ty = e.clientY;
      if (!shown) {
        x = tx;
        y = ty;
        shown = true;
        el.style.opacity = '1';
      }
      const hot = (e.target as Element | null)?.closest?.(HOT);
      const isHot = !!hot;
      // Each time the ring grows over something interactive it takes the next palette colour.
      if (isHot && el.dataset.hot !== 'true') el.style.setProperty('--cursor-c', ACCENTS[++tint % ACCENTS.length].color);
      el.dataset.hot = isHot ? 'true' : 'false';
    };
    const onLeave = () => {
      shown = false;
      el.style.opacity = '0';
    };
    const tick = () => {
      x += (tx - x) * 0.18;
      y += (ty - y) * 0.18;
      el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    gsap.ticker.add(tick);
    return () => {
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      gsap.ticker.remove(tick);
    };
  }, [reduced]);

  return <div ref={ref} className="km-cursor" aria-hidden="true" />;
}
