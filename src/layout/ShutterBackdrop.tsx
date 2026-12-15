import { useRef } from 'react';
import { BLADE_PATH } from '../components/Brandmark';
import { gsap, ScrollTrigger, useGSAP } from '../motion/gsap';
import { MM } from '../motion/reducedMotion';
import s from './ShutterBackdrop.module.css';

/** Unit vector from the mark's centre towards a blade's centroid (blade at 0°): "outwards". */
const OUT = { x: -0.92, y: -0.39 };
/** How far an open blade travels outwards, in the mark's 2090-unit viewBox. */
const TRAVEL = 260;
/** Scroll distance for one shutter "click" (open → closed → open), in viewport heights. */
const CLICK = 1.25;

const transform = (deg: number, open: number) =>
  `rotate(${deg.toFixed(2)}) translate(${(OUT.x * TRAVEL * open).toFixed(1)} ${(OUT.y * TRAVEL * open).toFixed(1)})`;

/**
 * Inner pages: a large, faint Keiken aperture behind the content that works like a camera
 * shutter as you scroll — the blades turn and close in, then spring open again, once per
 * ~1¼ screens. Decorative only; static (open) under reduced motion.
 */
export function ShutterBackdrop() {
  const root = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      gsap.matchMedia().add(MM.motion, () => {
        const blades = [...root.current!.querySelectorAll<SVGPathElement>('path')];
        const state = { y: 0 };
        const render = () => {
          const c = state.y / (window.innerHeight * CLICK); // shutter cycles so far
          // Open at rest; closes fast and reopens a bit slower, like a mechanical shutter.
          const phase = c - Math.floor(c);
          const shut = phase < 0.4 ? gsap.parseEase('power2.in')(phase / 0.4) : 1 - gsap.parseEase('power3.out')((phase - 0.4) / 0.6);
          const spin = c * 60 + shut * 20; // each click turns the iris one blade further
          blades.forEach((p, i) => p.setAttribute('transform', transform(i * 60 + spin, 1 - shut)));
        };
        render();
        const st = ScrollTrigger.create({
          start: 0,
          end: 'max',
          onUpdate: (self) => gsap.to(state, { y: self.scroll(), duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: render }),
        });
        return () => st.kill();
      });
    },
    { scope: root },
  );

  return (
    <svg ref={root} className={s.shutter} viewBox="-1045 -1045 2090 2090" aria-hidden="true" focusable="false">
      {[0, 60, 120, 180, 240, 300].map((r) => (
        <path key={r} d={BLADE_PATH} transform={transform(r, 1)} />
      ))}
    </svg>
  );
}
