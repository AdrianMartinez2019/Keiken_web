import { useRef, type CSSProperties } from 'react';
import { accent } from '../../styles/palette';
import { SplitText } from '../../components/SplitText';
import { useT } from '../../i18n/I18nProvider';
import { gsap, ScrollTrigger, useGSAP } from '../../motion/gsap';
import { MM } from '../../motion/reducedMotion';
import ui from '../../styles/ui.module.css';
import s from './Home.module.css';

/** The step nearest 55% of the viewport height is the active one. */
export function HowItWorks() {
  const t = useT();
  const root = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MM.motion, () => {
        const steps = gsap.utils.toArray<HTMLElement>('[data-step]', root.current);
        const pick = () => {
          const focus = window.innerHeight * 0.55;
          let best = 0;
          let bestD = Infinity;
          steps.forEach((el, i) => {
            const r = el.getBoundingClientRect();
            const d = Math.abs(r.top + r.height / 2 - focus);
            if (d < bestD) {
              bestD = d;
              best = i;
            }
          });
          steps.forEach((el, i) => (el.dataset.active = String(i === best)));
        };
        ScrollTrigger.create({ trigger: root.current, start: 'top bottom', end: 'bottom top', onUpdate: pick, onRefresh: pick });
        return () => steps.forEach((el) => delete el.dataset.active);
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} className={s.how} data-section={t.how.eyebrow}>
      <div className={s.howIntro}>
        <span className={ui.eyebrow}>{t.how.eyebrow}</span>
        <SplitText lines={t.how.title} className={s.h2How} />
        <p className={s.howLine}>{t.how.line}</p>
      </div>
      <ol className={s.steps}>
        {t.how.steps.map((st, i) => (
          <li key={i} className={s.step} data-step style={{ '--c': accent(i).color } as CSSProperties}>
            <span className={s.stepBar} />
            <div className={s.stepBody}>
              <span className={ui.label}>{st.day}</span>
              <h3 className={s.stepTitle}>{st.title}</h3>
              <p className={s.stepText}>{st.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
