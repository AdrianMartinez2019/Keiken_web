import { useRef } from 'react';
import { EASE_OUT, gsap, ScrollTrigger, useGSAP } from './gsap';
import { MM } from './reducedMotion';

/**
 * Page-level reveals for everything inside the returned ref:
 * - [data-reveal]: fade-up (opacity 0→1, y 26→0, .9s) on entering the bottom 6% of
 *   the viewport. Elements already in view on mount stay visible.
 * - [data-clip]: scroll-linked clip-path inset(18% 12%) → inset(0), opacity .4 → 1.
 * Reduced motion: nothing is hidden or transformed.
 */
export function useReveals<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useGSAP(
    () => {
      if (!ref.current) return; // e.g. a detail page that rendered <NotFound /> instead
      gsap.matchMedia().add(MM.motion, () => {
        const vh = window.innerHeight;

        gsap.utils.toArray<HTMLElement>('[data-reveal]', ref.current).forEach((el) => {
          if (el.getBoundingClientRect().top < vh * 0.94) return;
          gsap.set(el, { opacity: 0, y: 26 });
          ScrollTrigger.create({
            trigger: el,
            start: 'top 94%',
            once: true,
            onEnter: () => gsap.to(el, { opacity: 1, y: 0, duration: 0.9, ease: EASE_OUT, clearProps: 'transform' }),
          });
        });

        gsap.utils.toArray<HTMLElement>('[data-clip]', ref.current).forEach((el) => {
          gsap.fromTo(
            el,
            { clipPath: 'inset(18% 12% 18% 12%)', opacity: 0.4 },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              opacity: 1,
              ease: EASE_OUT,
              scrollTrigger: {
                trigger: el,
                start: () => `top+=${el.offsetHeight * 0.04} bottom`,
                end: () => `+=${(window.innerHeight + el.offsetHeight) * 0.3}`,
                scrub: true,
                invalidateOnRefresh: true,
              },
            },
          );
        });
      });
    },
    { scope: ref },
  );

  return ref;
}
