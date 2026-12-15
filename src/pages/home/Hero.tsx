import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Brandmark } from '../../components/Brandmark';
import { Media } from '../../components/Media';
import { SplitText } from '../../components/SplitText';
import { heroReel } from '../../content/hero';
import { useT } from '../../i18n/I18nProvider';
import { whenApertureOpen } from '../../motion/aperture';
import { gsap, ScrollTrigger, useGSAP } from '../../motion/gsap';
import { MM, prefersReducedMotion } from '../../motion/reducedMotion';
import ui from '../../styles/ui.module.css';
import s from './Home.module.css';

/**
 * Cinematic hero: slow push-in on the reel, vignette, film grain, a slowly turning aperture,
 * and letterbox bars that open as the page aperture opens. Everything is transform/opacity
 * (compositor-only) and switched off under reduced motion.
 */
export function Hero() {
  const t = useT();
  const root = useRef<HTMLElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MM.motion, () => {
        // Video layer scales up and fades as the hero scrolls out.
        gsap.to(media.current, {
          scale: 1.14,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom top', scrub: true },
        });
        // Aperture turns with page scroll: rotate(scrollY × .06deg).
        const turn = gsap.quickSetter(mark.current, 'rotate', 'deg');
        ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => turn(self.scroll() * 0.06) });
      });
    },
    { scope: root },
  );

  // Both happen while the aperture overlay still covers the page, so neither is ever seen:
  // - Letterbox: close the bars now, open them as the aperture opens (a film starting).
  //   Without JS or with reduced motion the bars never appear.
  // - Effects (grain, push-in, spin) are switched on only when the aperture opens, so the
  //   first paint (and LCP) doesn't pay for them. Without JS the hero stays clean.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let alive = true;
    const bars = !prefersReducedMotion();
    if (bars) el.dataset.bars = 'closed';
    whenApertureOpen().then(() => {
      if (!alive) return;
      el.dataset.fx = 'on';
      if (bars) requestAnimationFrame(() => delete el.dataset.bars);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <section ref={root} className={s.hero} data-section={t.hero.reel} data-theme="dark">
      <div ref={media} className={s.heroMedia}>
        <div className={s.heroPush}>
          <Media {...heroReel} label={t.hero.reelPlaceholder} priority />
        </div>
      </div>
      <div className={s.heroScrim} />
      <div className={s.heroVignette} aria-hidden="true" />
      {/* Outer: scroll-linked turn (GSAP). Inner: continuous spin (CSS). */}
      <div ref={mark} className={s.heroMark}>
        <div className={s.heroMarkSpin}>
          <Brandmark />
        </div>
      </div>
      {/* Film grain as inline SVG: a 180px noise tile repeated via <pattern>. Not a CSS
          background image on purpose — those count as LCP candidates, and a full-bleed grain
          would become the page's "largest image". */}
      <svg className={s.heroGrain} aria-hidden="true" focusable="false">
        <defs>
          <filter id="km-grain-noise">
            <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} stitchTiles="stitch" />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <pattern id="km-grain-tile" width="180" height="180" patternUnits="userSpaceOnUse">
            <rect width="180" height="180" filter="url(#km-grain-noise)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#km-grain-tile)" />
      </svg>
      <div className={s.heroStrip}>
        <span className={s.reel}>
          <span className={s.dot} />
          {t.hero.reel}
        </span>
        <span>{t.hero.strip}</span>
      </div>
      <div className={s.heroBottom}>
        <SplitText as="h1" lines={t.hero.title} className={s.heroTitle} />
        <div className={s.heroRow}>
          <p className={s.heroSub}>{t.hero.sub}</p>
          <div className={s.ctas}>
            <Link to="/work" className={ui.btnPrimary}>
              {t.hero.ctaWork}
            </Link>
            <Link to="/contact" className={ui.btnGhost}>
              {t.hero.ctaTalk}
            </Link>
          </div>
        </div>
      </div>
      <div className={`${s.heroBar} ${s.heroBarTop}`} aria-hidden="true" />
      <div className={`${s.heroBar} ${s.heroBarBottom}`} aria-hidden="true" />
    </section>
  );
}
