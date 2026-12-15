import { useRef } from 'react';
import { BLADE_PATH } from '../../components/Brandmark';
import type { TeamMember } from '../../content/team';
import { gsap, useGSAP } from '../../motion/gsap';
import { MM } from '../../motion/reducedMotion';
import s from './AperturePortrait.module.css';

/** Aperture diameter as a share of the square tile (matches the framing in team-portraits.py). */
const APERTURE = 0.92;
/** One blade, in the clip's 0–1 box: centred, scaled from the logo's 2090-unit viewBox, turned. */
const blade = (deg: number, scale = 1) => `translate(.5 .5) scale(${((APERTURE * scale) / 2090).toFixed(6)}) rotate(${deg.toFixed(2)})`;
const SIZES = '(min-width: 1500px) 25vw, (min-width: 760px) 50vw, 100vw';
const set = (base: string) => ({ src: `${base}-800.webp`, srcSet: `${base}-480.webp 480w, ${base}-800.webp 800w`, sizes: SIZES });

/**
 * Team card as in the Keiken deck: the person rises out of the six-blade aperture. Inside the
 * blades the photo is tinted in the member's colour; above them the cut-out person stands free
 * and fades into the blades at the chest.
 *
 * Motion (none under reduced motion): the blades fly in and the person rises when the card
 * scrolls into view; the aperture turns slowly with scroll; hover turns it further and lifts
 * the person.
 */
export function AperturePortrait({ member }: { member: TeamMember & { photo: NonNullable<TeamMember['photo']> } }) {
  const root = useRef<HTMLDivElement>(null);
  const clipId = `km-aperture-${member.id}`;

  useGSAP(
    () => {
      gsap.matchMedia().add(MM.motion, () => {
        const el = root.current!;
        const blades = [...el.querySelectorAll<SVGPathElement>('[data-blade]')];
        const cut = el.querySelector('[data-cut]');
        const inner = el.querySelector('[data-inner]');
        // <clipPath> children can't be grouped, so every blade carries the whole transform:
        // its own entrance (turn + scale), plus the scroll turn and the hover turn shared by all.
        const shared = { scroll: 0, hover: 0 };
        const own = blades.map(() => ({ turn: -60, scale: 0.4 }));
        const render = () =>
          blades.forEach((p, i) =>
            p.setAttribute('transform', blade(i * 60 + own[i].turn + shared.scroll + shared.hover, own[i].scale)),
          );
        render();

        gsap
          .timeline({ scrollTrigger: { trigger: el, start: 'top 85%', once: true } })
          .to(own, { turn: 0, scale: 1, duration: 1.1, ease: 'expo.out', stagger: 0.06, onUpdate: render }, 0)
          .from(inner, { opacity: 0, duration: 0.6, ease: 'power1.out' }, 0)
          .from(cut, { yPercent: 6, opacity: 0, duration: 0.9, ease: 'power3.out' }, 0.35);

        gsap.fromTo(
          shared,
          { scroll: -14 },
          { scroll: 14, ease: 'none', onUpdate: render, scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.6 } },
        );

        const card = el.closest('li') ?? el;
        const turn = (hover: number) => () => {
          gsap.to(shared, { hover, duration: 1.2, ease: 'power3.out', overwrite: 'auto', onUpdate: render });
          gsap.to(cut, { scale: hover ? 1.04 : 1, duration: 0.9, ease: 'power3.out', overwrite: 'auto' });
        };
        const over = turn(30);
        const out = turn(0);
        card.addEventListener('pointerenter', over);
        card.addEventListener('pointerleave', out);
        return () => {
          card.removeEventListener('pointerenter', over);
          card.removeEventListener('pointerleave', out);
          blades.forEach((p, i) => p.setAttribute('transform', blade(i * 60)));
        };
      });
    },
    { scope: root },
  );

  return (
    <div ref={root} className={s.card} data-cursor="media">
      <svg className={s.defs} aria-hidden="true" focusable="false">
        <clipPath id={clipId} clipPathUnits="objectBoundingBox">
          {[0, 60, 120, 180, 240, 300].map((r) => (
            <path key={r} d={BLADE_PATH} transform={blade(r)} data-blade />
          ))}
        </clipPath>
      </svg>
      {/* Not lazy: Chrome never lazy-loads an image whose clip-path starts out empty. */}
      <img className={s.inner} {...set(member.photo.inner)} alt="" style={{ clipPath: `url(#${clipId})` }} decoding="async" width={800} height={800} data-inner />
      <img className={s.cut} {...set(member.photo.cut)} alt={member.portrait.alt} loading="lazy" decoding="async" width={800} height={800} data-cut />
    </div>
  );
}
