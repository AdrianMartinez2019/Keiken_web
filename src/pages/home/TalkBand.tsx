import { Link } from 'react-router-dom';
import { site } from '../../content/site';
import { useT } from '../../i18n/I18nProvider';
import s from './Home.module.css';

/** Dots between the words cycle through the palette (not violet: it would vanish on the band). */
const DOT_COLORS = ['var(--amber)', 'var(--pink)', 'var(--orange)', 'var(--lavender)', 'var(--red)', 'var(--graphite)'];

export function TalkBand() {
  const t = useT();
  return (
    <Link to="/contact" className={s.talk} data-section={t.talk.word} data-theme="dark">
      <span className="visually-hidden">{t.talk.word}</span>
      <span className={s.talkTrack} aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={s.talkItem}>
            {t.talk.word}
            <span className={s.talkDot} style={{ background: DOT_COLORS[i % DOT_COLORS.length] }} />
          </span>
        ))}
      </span>
      <span className={s.talkRow}>
        <span>{site.email}</span>
        <span>{site.phone}</span>
        <span>{t.talk.start}</span>
      </span>
    </Link>
  );
}
