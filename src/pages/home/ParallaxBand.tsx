import { useRef } from 'react';
import { Media } from '../../components/Media';
import { SplitText } from '../../components/SplitText';
import { parallaxStill } from '../../content/site';
import { useT } from '../../i18n/I18nProvider';
import { gsap, useGSAP } from '../../motion/gsap';
import { MM } from '../../motion/reducedMotion';
import s from './Home.module.css';

export function ParallaxBand() {
  const t = useT();
  const root = useRef<HTMLElement>(null);
  const media = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      // translateY = (progress − .5) × −46px
      gsap.matchMedia().add(MM.motion, () => {
        gsap.fromTo(
          media.current,
          { y: 23 },
          { y: -23, ease: 'none', scrollTrigger: { trigger: root.current, start: 'top bottom', end: 'bottom top', scrub: true } },
        );
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className={s.band} data-section={t.band.lines.join(' ')} data-theme="dark">
      <div ref={media} className={s.bandMedia}>
        <Media {...parallaxStill} label={t.band.placeholder} />
      </div>
      <div className={s.bandScrim} />
      <div className={s.bandText}>
        <SplitText as="p" lines={t.band.lines} className={s.bandLine} />
      </div>
    </section>
  );
}
