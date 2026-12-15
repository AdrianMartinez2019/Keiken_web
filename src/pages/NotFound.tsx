import { Link } from 'react-router-dom';
import { useT } from '../i18n/I18nProvider';
import ui from '../styles/ui.module.css';
import s from './Pages.module.css';

export default function NotFound() {
  const t = useT();
  return (
    <section className={s.intro} data-section={t.notFound.title} style={{ minHeight: '50vh' }}>
      <h1 className={ui.pageTitle}>{t.notFound.title}</h1>
      <Link to="/" className={ui.btnOutline} style={{ alignSelf: 'flex-start' }}>
        {t.notFound.back}
      </Link>
    </section>
  );
}
