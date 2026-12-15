import { useRef, type CSSProperties } from 'react';
import { accent } from '../../styles/palette';
import { useT } from '../../i18n/I18nProvider';
import { gsap, ScrollTrigger, useGSAP } from '../../motion/gsap';
import { MM } from '../../motion/reducedMotion';
import ui from '../../styles/ui.module.css';
import s from './Home.module.css';

/** Statement words light up one by one as the paragraph scrolls through the viewport. */
export function About() {
  const t = useT();
  const root = useRef<HTMLElement>(null);
  const statement = useRef<HTMLParagraphElement>(null);
  const words = t.about.statement.split(/\s+/);

  useGSAP(
    () => {
      gsap.matchMedia().add(MM.motion, () => {
        const el = statement.current!;
        const spans = Array.from(el.querySelectorAll<HTMLElement>('[data-word]'));
        const paint = (p: number) => {
          const lit = Math.round(p * spans.length);
          spans.forEach((w, i) => {
            w.dataset.lit = String(i < lit);
            w.dataset.lead = String(i === lit - 1 && p < 1);
          });
        };
        ScrollTrigger.create({
          trigger: el,
          start: 'top 82%',
          end: () => `+=${el.offsetHeight + window.innerHeight * 0.35}`,
          onUpdate: (self) => paint(self.progress),
          onRefresh: (self) => paint(self.progress),
        });
      });
    },
    { scope: root, dependencies: [t.about.statement], revertOnUpdate: true },
  );

  return (
    <section ref={root} className={s.about} data-section={t.about.eyebrow}>
      <h2 className={ui.eyebrow}>{t.about.eyebrow}</h2>
      <p ref={statement} className={`${ui.display} ${s.statement}`}>
        {words.map((w, i) => (
          // Trailing space collapses inside the inline-block but keeps the text readable.
          <span key={i} className={s.litWord} data-word style={{ '--lead-c': accent(i).color } as CSSProperties}>
            {w}{' '}
          </span>
        ))}
      </p>
      <div className={s.aboutCols} data-reveal>
        <p className={s.aboutBody}>{t.about.body}</p>
        <p className={s.kicker}>{t.about.kicker}</p>
      </div>
    </section>
  );
}
