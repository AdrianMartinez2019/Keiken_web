import { useRef, type CSSProperties } from 'react';
import { accent } from '../../styles/palette';
import { useT } from '../../i18n/I18nProvider';
import { gsap, ScrollTrigger, useGSAP } from '../../motion/gsap';
import { MM } from '../../motion/reducedMotion';
import { site } from '../../content/site';
import s from './Home.module.css';

/** Hidden until Keiken confirms the figures (site.statsConfirmed): no placeholder numbers in production. */
export function Stats() {
  return site.statsConfirmed ? <StatsBand /> : null;
}

/** Count-up (1.4s, cubic ease-out, once) with a drifting blue rule over each number. */
function StatsBand() {
  const t = useT();
  const root = useRef<HTMLUListElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MM.motion, () => {
        gsap.utils.toArray<HTMLElement>('[data-drift]', root.current).forEach((el) => {
          gsap.fromTo(el, { y: 34 }, { y: -34, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
        });

        gsap.utils.toArray<HTMLElement>('[data-count]', root.current).forEach((el) => {
          if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return; // already in view: keep final value
          const target = Number(el.dataset.count);
          const suffix = el.dataset.suffix ?? '';
          const n = { v: 0 };
          el.textContent = `0${suffix}`;
          ScrollTrigger.create({
            trigger: el,
            start: 'top 92%',
            once: true,
            onEnter: () =>
              gsap.to(n, {
                v: target,
                duration: 1.4,
                ease: 'power2.out',
                onUpdate: () => (el.textContent = `${Math.round(n.v)}${suffix}`),
              }),
          });
        });
      });
    },
    { scope: root },
  );

  return (
    <ul ref={root} className={s.stats} data-section={t.statsLabel}>
      {t.stats.map((n, i) => (
        <li key={n.label} className={s.stat}>
          <span className={s.statRule} data-drift style={{ '--c': accent(i).color } as CSSProperties} />
          <span className={s.statNum}>
            <span className="visually-hidden">
              {n.value}
              {n.suffix}
            </span>
            <span aria-hidden="true" data-count={n.value} data-suffix={n.suffix}>
              {n.value}
              {n.suffix}
            </span>
          </span>
          <span className={s.statLabel}>{n.label}</span>
        </li>
      ))}
    </ul>
  );
}
