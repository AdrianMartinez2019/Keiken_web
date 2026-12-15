import { PRIVACY_UPDATED, privacyPolicy } from '../content/privacy';
import { useI18n } from '../i18n/I18nProvider';
import ui from '../styles/ui.module.css';
import s from './Pages.module.css';

const formatDate = (iso: string, lang: 'EN' | 'PL') =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === 'PL' ? 'pl-PL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export default function Privacy() {
  const { t, lang } = useI18n();
  return (
    <article className={s.article} data-section={t.privacy.title}>
      <span className={ui.eyebrow}>
        {t.privacy.updated} · <time dateTime={PRIVACY_UPDATED}>{formatDate(PRIVACY_UPDATED, lang)}</time>
      </span>
      <h1 className={s.postH1}>{t.privacy.title}</h1>
      <div className={s.rich}>
        {privacyPolicy(lang).map((section) => (
          <section key={section.id} id={section.id} className={s.policySection}>
            <h2>{section.title}</h2>
            {section.blocks.map((b, i) =>
              Array.isArray(b) ? (
                <ul key={i}>
                  {b.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              ) : (
                <p key={i}>{b}</p>
              ),
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
