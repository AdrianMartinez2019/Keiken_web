import { useEffect } from 'react';
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import { gsap, ScrollTrigger } from './gsap';
import { MM } from './reducedMotion';

/** The single Lenis instance for the app (null under reduced motion). */
let lenis: Lenis | null = null;


export function scrollToY(y: number, immediate = false) {
  if (lenis) lenis.scrollTo(y, { immediate, force: true });
  else window.scrollTo({ top: y, behavior: immediate ? 'instant' : 'smooth' });
}

export function lockScroll(locked: boolean) {
  document.documentElement.style.overflow = locked ? 'hidden' : '';
  if (lenis) {
    if (locked) lenis.stop();
    else lenis.start();
  }
}

/**
 * Mounts Lenis, drives it from GSAP's ticker and keeps ScrollTrigger in sync.
 * The reduced-motion query is read inside the effect (not via React state) so the
 * component using this hook never re-renders during hydration.
 */
export function useSmoothScroll() {
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    const mq = window.matchMedia(MM.reduce);
    let stop: (() => void) | null = null;

    const start = () => {
      const instance = new Lenis({ autoRaf: false, lerp: 0.1 });
      lenis = instance;
      instance.on('scroll', ScrollTrigger.update);
      const tick = (time: number) => instance.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      return () => {
        gsap.ticker.remove(tick);
        instance.destroy();
        if (lenis === instance) lenis = null;
      };
    };
    const sync = () => {
      stop?.();
      stop = mq.matches ? null : start();
    };
    sync();
    mq.addEventListener('change', sync);
    return () => {
      mq.removeEventListener('change', sync);
      stop?.();
    };
  }, []);

  // Content height changes (lazy routes, images, fonts) need fresh trigger positions.
  useEffect(() => {
    let t = 0;
    let lastH = 0;
    const ro = new ResizeObserver(() => {
      const h = document.body.scrollHeight;
      if (h === lastH) return;
      lastH = h;
      window.clearTimeout(t);
      t = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    });
    ro.observe(document.body);
    document.fonts?.ready.then(() => ScrollTrigger.refresh());
    return () => {
      ro.disconnect();
      window.clearTimeout(t);
    };
  }, []);
}
