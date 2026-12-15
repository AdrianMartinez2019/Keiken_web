import { Link } from 'react-router-dom';
import { Media } from '../components/Media';
import { formatPostDate, posts } from '../content/posts';
import { useI18n } from '../i18n/I18nProvider';
import { useReveals } from '../motion/useReveals';
import ui from '../styles/ui.module.css';
import { TalkBand } from './home/TalkBand';
import s from './Pages.module.css';

export default function Blog() {
  const { t, lang } = useI18n();
  const ref = useReveals<HTMLDivElement>();
  const [latest, ...rest] = posts; // posts are newest first

  return (
    <div ref={ref}>
      <section className={s.blogIntro} data-section={t.blog.title}>
        <h1 className={ui.pageTitle}>{t.blog.title}</h1>
        <p className={s.lede}>{t.blog.intro}</p>
      </section>
      {latest && (
        <Link to={`/blog/${latest.slug}`} className={s.postLead} data-section={t.blog.latest} data-reveal>
          <Media {...latest.cover} label={t.blog.coverPlaceholder} ratio="16/10" priority sizes="(min-width: 900px) 60vw, 100vw" />
          <span className={s.postLeadText}>
            <span className={s.cat}>
              {t.blog.latest} · {latest.category} · <time dateTime={latest.date}>{formatPostDate(latest.date, lang)}</time>
            </span>
            <h2 className={s.postLeadTitle}>{latest.title}</h2>
            <p className={s.excerpt}>{latest.excerpt}</p>
            <span className={s.postRead}>{t.blog.read}</span>
          </span>
        </Link>
      )}
      <ul className={s.blogGrid} data-section={rest.map((p) => p.category).join(' · ')}>
        {rest.map((p) => (
          <li key={p.slug} data-reveal>
            <Link to={`/blog/${p.slug}`} className={s.postCard}>
              <Media {...p.cover} label={t.blog.coverPlaceholder} ratio="16/10" sizes="(min-width: 1100px) 33vw, (min-width: 760px) 50vw, 100vw" />
              <span className={s.cat}>
                {p.category} · <time dateTime={p.date}>{formatPostDate(p.date, lang)}</time>
              </span>
              <h2 className={s.postTitle}>{p.title}</h2>
              <p className={s.excerpt}>{p.excerpt}</p>
            </Link>
          </li>
        ))}
      </ul>
      <TalkBand />
    </div>
  );
}
