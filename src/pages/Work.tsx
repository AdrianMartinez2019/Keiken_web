import type { CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Link } from '../i18n/Links';
import { Media } from '../components/Media';
import { categories, categoryBySlug, categoryColor, projects, projectsForClient } from '../content/projects';
import { localizedProject } from '../content/projects.pl';
import { useI18n } from '../i18n/I18nProvider';
import { useReveals } from '../motion/useReveals';
import { useHydrated } from '../useHydrated';
import { ClientMarquee } from './home/ClientMarquee';
import { Stats } from './home/Stats';
import { TalkBand } from './home/TalkBand';
import ui from '../styles/ui.module.css';
import s from './Pages.module.css';

export default function Work() {
  const { lang, t } = useI18n();
  const [params, setParams] = useSearchParams();
  // The prerendered /work page shows "All"; apply ?type= / ?client= once hydrated so markup matches.
  const hydrated = useHydrated();
  const active = hydrated ? categoryBySlug(params.get('type')) : undefined;
  const clientParam = hydrated ? params.get('client') : null;
  const clientProjects = projectsForClient(clientParam);
  const client = clientProjects[0]?.client; // only when the slug matches a real client
  const pool = client ? clientProjects : projects;
  const visible = (active ? pool.filter((p) => p.category === active.label) : pool).map((p) => localizedProject(p, lang));
  const ref = useReveals<HTMLDivElement>();

  const update = (next: { type?: string | null; client?: string | null }) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    setParams(p, { replace: true, preventScrollReset: true });
  };

  return (
    <div ref={ref}>
      <section className={s.intro} data-section={t.work.title}>
        <h1 className={ui.pageTitle}>{t.work.title}</h1>
        <p className={s.lede}>{t.work.intro}</p>
        <div className={s.filters} role="group" aria-label={t.work.filters}>
          {client && (
            <button type="button" className={s.chipClient} aria-pressed="true" aria-label={`${t.work.clearClient}: ${client}`} onClick={() => update({ client: null })}>
              {client} <span aria-hidden="true">×</span>
            </button>
          )}
          <button type="button" className={s.chip} aria-pressed={!active} onClick={() => update({ type: null })}>
            {t.work.all}
          </button>
          {categories.map((c) => (
            <button
              key={c.slug}
              type="button"
              className={`${s.chip} ${ui.swatch}`}
              style={{ '--swatch': c.color, '--chip': c.color, '--chip-ink': c.ink } as CSSProperties}
              aria-pressed={active?.slug === c.slug}
              onClick={() => update({ type: c.slug })}
            >
              {t.categories[c.label]}
            </button>
          ))}
        </div>
      </section>
      <ul className={s.workGrid} data-section={client ?? (active ? t.categories[active.label] : t.work.all)}>
        {visible.map((p) => (
          <li key={p.slug}>
            <Link to={`/work/${p.slug}`} className={s.workCard}>
              <Media {...p.cover} ratio="4/3" sizes="(min-width: 900px) 50vw, 100vw" />
              {/* Client first: the brand is the selling point; the project title supports it. */}
              <h2 className={s.workClient}>{p.client}</h2>
              <div className={s.row}>
                <span className={s.workTitle}>{p.title}</span>
                <span className={`${s.cat} ${ui.swatch}`} style={{ '--swatch': categoryColor(p.category) } as CSSProperties}>{t.categories[p.category]}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
      <ClientMarquee />
      <Stats />
      <TalkBand />
    </div>
  );
}
