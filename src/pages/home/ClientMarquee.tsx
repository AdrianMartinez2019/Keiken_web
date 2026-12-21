import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { Link } from '../../i18n/Links';
import { clients } from '../../content/clients';
import { clientHref } from '../../content/projects';
import { useT } from '../../i18n/I18nProvider';
import { gsap } from '../../motion/gsap';
import s from './Home.module.css';

/**
 * Client logos looping at 34s (pauses on hover/focus). Each shows in monochrome and crossfades
 * to its original brand colours on hover, and links to that client's work (their project, or
 * the Work index filtered to them). Logos are sized by optical area — height ∝ 1/√aspect.
 * The loop's duplicate half is hidden from assistive tech and out of the tab order.
 */
/**
 * The track holds SETS copies of the logos and scrolls by exactly half its width, so each
 * half (3 sets, ~4000px) is always wider than the screen: a seamless loop with no gap, even
 * on ultra-wide displays.
 */
const SETS = 6;

export function ClientMarquee() {
  const t = useT();
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLUListElement>(null);

  // Hover / keyboard focus glide the loop to a stop (and back up to speed) instead of
  // freezing it — WCAG 2.2.2 pause, done smoothly.
  useEffect(() => {
    const section = root.current;
    const anim = track.current?.getAnimations()[0];
    if (!section || !anim) return; // reduced motion: no animation to steer
    const state = { rate: 1 };
    const to = (rate: number) =>
      gsap.to(state, { rate, duration: rate ? 0.9 : 0.6, ease: 'power2.out', overwrite: true, onUpdate: () => (anim.playbackRate = state.rate) });
    const slow = () => to(0);
    const resume = (e: Event) => {
      const next = (e as FocusEvent).relatedTarget as Node | null;
      if (e.type === 'focusout' && next && section.contains(next)) return;
      if (e.type === 'pointerleave' && section.contains(document.activeElement)) return;
      to(1);
    };
    section.addEventListener('pointerenter', slow);
    section.addEventListener('focusin', slow);
    section.addEventListener('pointerleave', resume);
    section.addEventListener('focusout', resume);
    return () => {
      section.removeEventListener('pointerenter', slow);
      section.removeEventListener('focusin', slow);
      section.removeEventListener('pointerleave', resume);
      section.removeEventListener('focusout', resume);
      gsap.killTweensOf(state);
    };
  }, []);

  return (
    <section ref={root} className={s.marquee} data-section={t.clients.label} aria-label={t.clients.label} data-theme="dark">
      <ul ref={track} className={s.marqueeTrack}>
        {Array.from({ length: SETS }, () => clients).flat().map((c, i) => {
          const dup = i >= clients.length;
          const k = (c.scale ?? 1) / Math.sqrt(c.aspect);
          const w = Math.round(100 * k * c.aspect);
          const h = Math.round(100 * k);
          const href = clientHref(c.name);
          const logo = (
            <span className={s.clientLogo}>
              <img className={s.clientMono} src={c.logo} alt={dup ? '' : c.name} width={w} height={h} decoding="async" draggable={false} />
              <img className={s.clientColor} src={c.color} alt="" width={w} height={h} decoding="async" draggable={false} />
            </span>
          );
          const body: ReactNode = href ? (
            <Link to={href} className={s.clientLink} tabIndex={dup ? -1 : undefined}>
              {logo}
            </Link>
          ) : (
            logo
          );
          return (
            <li key={i} className={s.client} aria-hidden={dup || undefined} style={{ '--k': k.toFixed(3) } as CSSProperties}>
              {body}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
