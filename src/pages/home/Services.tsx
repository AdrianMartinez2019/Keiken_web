import { useId, useState, type CSSProperties } from 'react';
import { Link } from '../../i18n/Links';
import { accent } from '../../styles/palette';
import { SplitText } from '../../components/SplitText';
import { services } from '../../content/services';
import { useI18n } from '../../i18n/I18nProvider';
import ui from '../../styles/ui.module.css';
import s from './Home.module.css';

/** Each service expands to a short description (one open at a time). */
export function Services() {
  const { t, lang } = useI18n();
  const id = useId();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <section className={s.services} data-section={t.services.eyebrow}>
      <div className={s.servicesHead}>
        <div className={s.stack}>
          <span className={ui.eyebrow}>{t.services.eyebrow}</span>
          <SplitText lines={t.services.title} className={s.h2Services} />
        </div>
        <p className={s.bodyLg}>{t.services.lead}</p>
      </div>
      <ul className={s.svcList}>
        {services[lang].map((svc, i) => {
          const isOpen = open === svc.index;
          const panel = `${id}-svc-${svc.index}`;
          return (
            <li key={svc.index} data-open={isOpen} style={{ '--fill': accent(i).color, '--fill-ink': accent(i).ink } as CSSProperties}>
              <button
                type="button"
                className={s.svc}
                data-reveal
                aria-expanded={isOpen}
                aria-controls={panel}
                onClick={() => setOpen(isOpen ? null : svc.index)}
              >
                <span className={s.svcFill} />
                <span className={s.svcIndex}>{svc.index}</span>
                <span className={s.svcTitle}>{svc.title}</span>
                <span className={s.svcArrow} aria-hidden="true">
                  →
                </span>
              </button>
              <div id={panel} className={s.svcPanel}>
                <div className={s.svcPanelInner}>
                  {/* Same columns as the row, so the text lines up under the title. */}
                  <span className={s.svcIndex} aria-hidden="true" style={{ visibility: 'hidden' }}>
                    {svc.index}
                  </span>
                  <p className={s.svcBody}>{svc.body}</p>
                  <Link to="/contact" className={s.svcCta}>
                    {t.services.ask}
                  </Link>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
