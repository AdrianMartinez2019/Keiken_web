import type { CSSProperties } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Media } from '../components/Media';
import { categoryColor, getProject, projects } from '../content/projects';
import { localizedProject } from '../content/projects.pl';
import { testimonialsFor } from '../content/testimonials';
import { useI18n } from '../i18n/I18nProvider';
import { useReveals } from '../motion/useReveals';
import ui from '../styles/ui.module.css';
import s from './Pages.module.css';
import NotFound from './NotFound';
import { Testimonials } from './home/Testimonials';

export default function Project() {
  const { lang, t } = useI18n();
  const { slug } = useParams();
  const source = getProject(slug);
  const ref = useReveals<HTMLDivElement>();
  if (!source) return <NotFound />;

  const project = localizedProject(source, lang);
  const i = projects.indexOf(source);
  const prev = localizedProject(projects[(i + projects.length - 1) % projects.length], lang);
  const next = localizedProject(projects[(i + 1) % projects.length], lang);

  return (
    <div ref={ref}>
      <section className={s.projectHead} data-section={project.client}>
        <span className={`${ui.eyebrow} ${ui.swatch}`} style={{ '--swatch': categoryColor(project.category) } as CSSProperties}>{t.categories[project.category]}</span>
        {/* Client first: brand as the headline, project title as its second line (one H1). */}
        <h1 className={s.projectTitle}>
          <span className={s.projectClient}>{project.client}</span>{' '}
          <span className={s.projectName}>{project.title}</span>
        </h1>
        <p className={s.context}>{project.context}</p>
        {project.results?.length ? (
          <dl className={s.results} aria-label={t.project.results}>
            {project.results.map((r) => (
              <div key={r.label} className={s.result}>
                <dt>{r.label}</dt>
                <dd>{r.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
      </section>

      {project.filmRatio ? (
        <div className={s.projectStill} data-section={project.title}>
          <video
            key={project.slug}
            src={`/video/projects/${project.slug}.mp4`}
            poster={project.filmPoster ?? project.cover.src}
            style={{ '--film-ratio': project.filmRatio } as CSSProperties}
            aria-label={`${project.client} — ${project.title}`}
            preload="none"
            controls
            playsInline
          />
        </div>
      ) : project.video ? (
        <div className={s.embed} data-section={t.project.videoPlaceholder}>
          <iframe
            src={project.video}
            title={`${project.title} — ${project.client}`}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allow="autoplay; fullscreen; picture-in-picture"
            allowFullScreen
          />
        </div>
      ) : project.cover.src ? (
        <div className={s.projectStill} data-section={project.title}>
          <img src={project.cover.src} srcSet={project.cover.srcSet} sizes="100vw" alt={project.cover.alt} />
        </div>
      ) : null}

      <section className={s.twoCol} data-section={t.project.challenge}>
        <div className={s.col}>
          <h2 className={ui.label}>{t.project.challenge}</h2>
          <p className={s.body}>{project.challenge}</p>
        </div>
        <div className={s.col}>
          <h2 className={ui.label}>{t.project.made}</h2>
          <p className={s.body}>{project.made}</p>
        </div>
      </section>

      <Testimonials items={testimonialsFor(project.slug)} />

      {project.gallery.length > 0 && (
        <ul className={s.gallery} data-section={t.project.galleryPlaceholder}>
          {project.gallery.map((g, gi) => (
            <li key={gi} data-reveal>
              <Media {...g} label={t.project.galleryPlaceholder} sizes="(min-width: 700px) 33vw, 100vw" />
            </li>
          ))}
        </ul>
      )}

      {/* Closing call to action: every case study ends with a way to start one. */}
      <section className={s.projectCta} aria-label={t.project.cta}>
        <p className={s.projectCtaText}>{t.project.cta}</p>
        <Link to="/contact" className={ui.btnPrimary}>
          {t.project.ctaLink}
        </Link>
      </section>

      <nav className={s.pager} aria-label={`${t.project.previous} / ${t.project.next}`}>
        <Link to={`/work/${prev.slug}`} rel="prev" aria-label={`${t.project.previous}: ${prev.title}`}>
          ← {prev.title}
        </Link>
        <Link to={`/work/${next.slug}`} rel="next" aria-label={`${t.project.next}: ${next.title}`}>
          {next.title} →
        </Link>
      </nav>
    </div>
  );
}
