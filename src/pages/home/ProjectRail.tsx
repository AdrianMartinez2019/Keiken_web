import { useRef, useState, type CSSProperties } from 'react';
import { Link } from '../../i18n/Links';
import { Media } from '../../components/Media';
import { categoryColor, featured } from '../../content/projects';
import { localizedProject } from '../../content/projects.pl';
import { useI18n } from '../../i18n/I18nProvider';
import { prefersReducedMotion } from '../../motion/reducedMotion';
import { useIsomorphicLayoutEffect } from '../../useHydrated';
import ui from '../../styles/ui.module.css';
import s from './Home.module.css';

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * "More projects": a native horizontal scroller when the cards need more space.
 * The arrows work alongside native swiping whenever the cards overflow.
 */
export function ProjectRail() {
  const { lang, t } = useI18n();
  const items = featured.rail.map((p) => localizedProject(p, lang));
  const root = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const destination = useRef<number | null>(null);
  const cancelStep = () => { destination.current = null; };
  const count = useRef<HTMLSpanElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [edge, setEdge] = useState({ start: true, end: true });

  useIsomorphicLayoutEffect(() => {
    const vp = viewport.current;
    if (!vp) return;
    const cards = vp.querySelectorAll('[data-rail-card]').length;
    const onScroll = () => {
      // A lazy route can hide the rail while a resize callback is queued.
      if (viewport.current !== vp || !bar.current || !count.current) return;
      const max = vp.scrollWidth - vp.clientWidth;
      if (destination.current !== null && Math.abs(vp.scrollLeft - destination.current) <= 1) {
        destination.current = null;
      }
      const p = Math.min(1, Math.max(0, vp.scrollLeft / Math.max(1, max)));
      bar.current.style.transform = `scaleX(${p.toFixed(4)})`;
      count.current.textContent = pad(Math.min(cards, Math.floor(p * cards * 0.999) + 1));
      const start = vp.scrollLeft <= 1;
      const end = vp.scrollLeft >= max - 1;
      setEdge((prev) => prev.start === start && prev.end === end ? prev : { start, end });
    };
    onScroll();
    vp.addEventListener('scroll', onScroll, { passive: true });
    // Showing the controls changes the section height. Finish the resize
    // before applying that change, including on mobile orientation changes.
    let frame = 0;
    const ro = new ResizeObserver(() => {
      destination.current = null;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(onScroll);
    });
    ro.observe(vp);
    return () => {
      vp.removeEventListener('scroll', onScroll);
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  /** The last link is narrower than a project. Go to the adjacent snap point in either direction. */
  const step = (dir: 1 | -1) => {
    const vp = viewport.current!;
    const links = Array.from(vp.querySelectorAll('a'));
    const stops = links.map((link) => Math.min(vp.scrollWidth - vp.clientWidth, link.offsetLeft - links[0].offsetLeft));
    // A second tap during smooth scrolling starts from the requested stop.
    const from = destination.current ?? vp.scrollLeft;
    const left = (dir > 0 ? stops : stops.reverse()).find((x) => (x - from) * dir > 1);
    if (left === undefined) return;
    destination.current = left;
    vp.scrollTo({ left, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <section ref={root} className={s.rail} data-section={t.rail.title} aria-label={t.rail.title}>
      <div className={s.railSticky}>
        <div className={s.railHead} data-scrollable={!edge.start || !edge.end}>
          <h2 className={ui.label}>{t.rail.title}</h2>
          <span className={`${ui.label} ${s.railCount}`} aria-hidden="true">
            <span ref={count} className={s.railCurrent}>
              01
            </span>
            <span>/ {pad(items.length)}</span>
            <span className={s.railBar}>
              <span ref={bar} className={s.railBarFill} />
            </span>
          </span>
          <span className={s.railArrows}>
            <button type="button" className={s.railArrow} aria-label={t.rail.prev} disabled={edge.start} onClick={() => step(-1)}>
              ←
            </button>
            <button type="button" className={s.railArrow} aria-label={t.rail.next} disabled={edge.end} onClick={() => step(1)}>
              →
            </button>
          </span>
        </div>
        <div
          ref={viewport}
          className={s.railViewport}
          onPointerDown={cancelStep}
          onWheel={cancelStep}
          onKeyDown={cancelStep}
        >
          <div className={s.railTrack}>
            {items.map((p, i) => (
              <Link key={p.slug} to={`/work/${p.slug}`} className={s.railCard} data-rail-card>
                <div className={s.railMedia}>
                  <Media {...p.cover} sizes="(min-width: 768px) 540px, 78vw" />
                  <span className={s.railNum} aria-hidden="true">
                    {pad(i + 5)}
                  </span>
                  <span className={`${s.railCat} ${ui.swatch}`} style={{ '--swatch': categoryColor(p.category) } as CSSProperties}>{t.categories[p.category]}</span>
                </div>
                <div className={s.railBody}>
                  <h3 className={s.railTitle}>{p.client}</h3>
                  <span className={s.railClient}>{p.title}</span>
                </div>
              </Link>
            ))}
            <Link to="/work" className={s.railIndex}>
              <span className={ui.mono}>{t.rail.index}</span>
              <span className={s.railIndexTitle}>
                {t.rail.all[0]}
                <br />
                {t.rail.all[1]}
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
