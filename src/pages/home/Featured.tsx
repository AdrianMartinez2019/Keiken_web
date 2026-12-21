import type { CSSProperties } from 'react';
import { Link } from '../../i18n/Links';
import { Media } from '../../components/Media';
import { SplitText } from '../../components/SplitText';
import { categoryColor, featured, projects } from '../../content/projects';
import { localizedProject } from '../../content/projects.pl';
import type { Ratio } from '../../content/types';
import { useI18n, useT } from '../../i18n/I18nProvider';
import ui from '../../styles/ui.module.css';
import { accent } from '../../styles/palette';
import s from './Home.module.css';

const TILE_RATIOS: Ratio[] = ['4/3', '4/5', '4/3'];

export function Featured() {
  const { lang, t } = useI18n();
  const lead = localizedProject(featured.lead, lang);
  const tiles = featured.tiles.map((p) => localizedProject(p, lang));

  return (
    <div data-section={t.featured.title}>
      <section className={s.featHead}>
        <div className={s.featHeadText}>
          <span className={ui.eyebrow}>{t.featured.eyebrow}</span>
          <SplitText lines={[t.featured.title]} className={s.h2Featured} />
        </div>
        <Link to="/work" className={ui.btnOutline}>
          {t.featured.all.replace('{count}', String(projects.length))}
        </Link>
      </section>

      <Link to={`/work/${lead.slug}`} className={s.lead} data-reveal data-theme="dark">
        <div className={s.leadZoom}>
          <Media {...lead.cover} sizes="100vw" clip />
        </div>
        <div className={s.leadScrim} />
        <div className={s.chips}>
          <span className={`${s.chipAccent} ${ui.swatch}`} style={{ '--swatch': categoryColor(lead.category) } as CSSProperties}>{t.categories[lead.category]}</span>
          {lead.meta?.trim() && <span className={s.chip}>{lead.meta}</span>}
        </div>
        <div className={s.leadBottom}>
          <div className={s.leadText}>
            {/* Client first: the brand is the headline, the project title the label. */}
            <span className={s.leadClient}>{lead.title}</span>
            <h3 className={s.leadTitle}>{lead.client}</h3>
          </div>
          <span className={s.pill}>{t.featured.view}</span>
        </div>
      </Link>

      <section className={s.tiles} aria-label={t.featured.title}>
        {tiles.map((p, i) => (
          <Link key={p.slug} to={`/work/${p.slug}`} className={i === 1 ? s.tileOffset : s.tile} data-reveal>
            <div className={s.tileMedia}>
              <Media {...p.cover} ratio={TILE_RATIOS[i]} clip sizes="(min-width: 800px) 33vw, 100vw" />
              <span className={s.num} aria-hidden="true">
                {String(i + 2).padStart(2, '0')}
              </span>
            </div>
            <div className={s.tileBody}>
              <div className={s.tileRow}>
                <h3 className={s.cardTitle}>{p.client}</h3>
                <span className={`${s.cat} ${ui.swatch}`} style={{ '--swatch': categoryColor(p.category) } as CSSProperties}>{t.categories[p.category]}</span>
              </div>
              <span className={s.metaLine}>
                {p.title}{p.meta?.trim() && ` · ${p.meta}`}
              </span>
            </div>
          </Link>
        ))}
      </section>
    </div>
  );
}

/** Speed / Cost / Frequency — from the prototype (not in the README section list). */
export function Diffs() {
  const t = useT();
  return (
    <ul className={s.diffs} data-section={t.diffs.map((d) => d.title).join(' · ')} data-reveal>
      {t.diffs.map((d, i) => (
        <li key={d.index} className={s.diff} style={{ '--c': accent(i).color } as CSSProperties}>
          <span className={ui.label}>{d.index}</span>
          <h3 className={s.diffTitle}>{d.title}</h3>
          <p className={s.diffBody}>{d.body}</p>
        </li>
      ))}
    </ul>
  );
}
