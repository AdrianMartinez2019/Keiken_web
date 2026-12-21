import { useRef, useState, type CSSProperties } from 'react';
import { useParams } from 'react-router-dom';
import { Link } from '../i18n/Links';
import { categoryColor, getProject, projects, type Project as ProjectData } from '../content/projects';
import { localizedProject } from '../content/projects.pl';
import { testimonialsFor } from '../content/testimonials';
import { useI18n } from '../i18n/I18nProvider';
import { lockScroll } from '../motion/smoothScroll';
import { useReveals } from '../motion/useReveals';
import { useIsomorphicLayoutEffect } from '../useHydrated';
import ui from '../styles/ui.module.css';
import s from './Pages.module.css';
import g from './ProjectGallery.module.css';
import NotFound from './NotFound';
import { Testimonials } from './home/Testimonials';

const thumbnailSizes = '(min-width: 900px) 31vw, (min-width: 680px) 46vw, 100vw';
const initialCount = 9;

function Gallery({ project }: { project: ProjectData }) {
  const { t, lang } = useI18n();
  const photos = project.gallery.filter(photo => photo.src);
  const [expanded, setExpanded] = useState(false);
  const more = photos.length > 12 && !expanded;
  const firstAdded = useRef<HTMLButtonElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const start = useRef<{ clientX: number; clientY: number } | null>(null);
  const photo = index === null ? null : photos[index];
  const open = !!photo;
  const labels = lang === 'PL'
    ? { open: 'Powiększ zdjęcie', previous: 'Poprzednie zdjęcie', next: 'Następne zdjęcie' }
    : { open: 'Enlarge photo', previous: 'Previous photo', next: 'Next photo' };

  useIsomorphicLayoutEffect(() => {
    if (!open) return;
    dialog.current?.showModal();
    lockScroll(true);
    return () => lockScroll(false);
  }, [open]);

  useIsomorphicLayoutEffect(() => {
    if (expanded) firstAdded.current?.focus({ preventScroll: true });
  }, [expanded]);

  function step(direction: number) {
    setIndex(i => i === null ? null : (i + photos.length + direction) % photos.length);
  }

  if (!photos.length) return null;
  return (
    <>
      <ul
        className={s.gallery} data-section={t.project.galleryPlaceholder} aria-label={t.project.galleryPlaceholder}
        style={more ? { paddingBottom: 'var(--grid-gap)' } : undefined}
      >
        {(more ? photos.slice(0, initialCount) : photos).map((image, i) => (
          <li key={i} data-reveal>
            <button
              ref={i === initialCount ? firstAdded : undefined}
              type="button"
              className={g.tile}
              aria-haspopup="dialog"
              aria-label={`${labels.open} ${i + 1} — ${image.alt || project.client}`}
              onClick={event => { opener.current = event.currentTarget; setIndex(i); }}
            >
              <picture>
                {image.sources?.map(source => (
                  <source key={source.type} type={source.type} srcSet={source.srcSet} sizes={thumbnailSizes} />
                ))}
                <img
                  src={image.src} alt={image.alt} srcSet={image.srcSet} sizes={image.srcSet ? thumbnailSizes : undefined}
                  style={{ aspectRatio: image.ratio }} loading="lazy" decoding="async"
                />
              </picture>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M14 4h6v6m0-6-7 7M10 20H4v-6m0 6 7-7" /></svg>
            </button>
          </li>
        ))}
      </ul>
      {more && (
        <div className={g.more}>
          <button type="button" className={ui.btnOutline} onClick={() => setExpanded(true)}>
            {lang === 'PL' ? `Pokaż wszystkie zdjęcia (${photos.length})` : `Show all ${photos.length} photos`}
            <span aria-hidden="true">↓</span>
          </button>
        </div>
      )}
      {photo && index !== null && (
        <dialog
          ref={dialog} className={g.viewer} data-theme="dark" data-lenis-prevent=""
          aria-label={`${project.client} — ${t.project.galleryPlaceholder}`}
          onClose={() => {
            setIndex(null);
            opener.current?.focus({ preventScroll: true });
          }}
          onKeyDown={event => {
            if (event.altKey || event.metaKey || event.ctrlKey) return;
            if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
            event.preventDefault();
            step(event.key === 'ArrowRight' ? 1 : -1);
          }}
        >
          <div className={g.top}>
            <span className={ui.mono}>{project.client}</span>
            <button type="button" aria-label={t.nav.close} onClick={() => dialog.current?.close()}>
              <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m5 5 14 14M19 5 5 19" /></svg>
            </button>
          </div>
          <div
            className={g.stage}
            onTouchStart={event => { start.current = event.touches.length === 1 ? event.touches[0] : null; }}
            onTouchCancel={() => { start.current = null; }}
            onTouchEnd={event => {
              const origin = start.current;
              start.current = null;
              if (!origin || event.touches.length) return;
              const end = event.changedTouches[0];
              const dx = end.clientX - origin.clientX;
              if (Math.abs(dx) > Math.max(44, Math.abs(end.clientY - origin.clientY) * 1.5)) step(dx < 0 ? 1 : -1);
            }}
          >
            <img key={photo.src} src={photo.src} alt={photo.alt} draggable={false} />
          </div>
          <div className={g.bottom}>
            <div className={g.caption} role="status" aria-atomic="true">
              <span className={ui.mono}>{index + 1} / {photos.length}</span>
              {photo.alt && <p>{photo.alt}</p>}
            </div>
            {photos.length > 1 && (
              <>
                <button type="button" aria-label={labels.previous} onClick={() => step(-1)}>
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M21 12H3m8-8-8 8 8 8" /></svg>
                </button>
                <button type="button" aria-label={labels.next} onClick={() => step(1)}>
                  <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12h18m-8-8 8 8-8 8" /></svg>
                </button>
              </>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}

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

      {project.film ? (
        <div className={s.projectStill} data-section={project.title}>
          <video
            key={project.slug}
            src={project.film}
            poster={project.filmPoster || project.cover.src}
            style={{ '--film-ratio': project.filmRatio || '16 / 9' } as CSSProperties}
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

      <Gallery project={project} />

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
