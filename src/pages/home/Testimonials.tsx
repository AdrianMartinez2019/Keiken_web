import type { CSSProperties } from 'react';
import { type Testimonial, testimonials as all } from '../../content/testimonials';
import { useT } from '../../i18n/I18nProvider';
import { accent } from '../../styles/palette';
import ui from '../../styles/ui.module.css';
import s from './Home.module.css';

/** Client quotes. Renders nothing until real testimonials exist (content/testimonials.ts). */
export function Testimonials({ items = all }: { items?: Testimonial[] }) {
  const t = useT();
  if (!items.length) return null;
  return (
    <section className={s.quotes} data-section={t.testimonials.eyebrow}>
      <h2 className={ui.eyebrow}>{t.testimonials.eyebrow}</h2>
      <ul className={s.quoteList}>
        {items.map((q, i) => (
          <li key={i} data-reveal>
            <figure className={s.quote} style={{ '--c': accent(i).color } as CSSProperties}>
              <blockquote className={s.quoteText}>
                <p>“{q.quote}”</p>
              </blockquote>
              <figcaption className={s.quoteBy}>
                <strong>{q.name}</strong>
                <span>
                  {q.role}, {q.company}
                </span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
