import { BLADE_PATH } from '../components/Brandmark';
import { prefersReducedMotion } from './reducedMotion';

const NS = 'http://www.w3.org/2000/svg';
const EASE_BRAND = 'cubic-bezier(.2,.7,.1,1)';
const EASE_IO = 'cubic-bezier(.65,0,.2,1)';
/** Blades arrive in the brand palette, then settle into Keiken Violet before opening. */
const BLADE_COLORS = ['#5331FE', '#F8A01B', '#F38590', '#F27C25', '#AB8DBF', '#EC4130'];

let timers: number[] = [];
let current: HTMLElement | null = null;

let open: Promise<void> = Promise.resolve();
let resolveOpen: (() => void) | null = null;
const markClosed = () => {
  if (!resolveOpen) open = new Promise((r) => (resolveOpen = r));
};
const markOpen = () => {
  resolveOpen?.();
  resolveOpen = null;
};

/** Resolves once the aperture has started opening (immediately if none is running). */
export const whenApertureOpen = () => open;

function clear() {
  timers.forEach((t) => window.clearTimeout(t));
  timers = [];
  current?.remove();
  current = null;
  document.getElementById('km-intro')?.remove();
}

/**
 * First load. The intro overlay is static markup in index.html animated by CSS
 * (see global.css), so it covers the prerendered page from the first paint and still
 * plays out without JavaScript. Here we only resolve whenApertureOpen() when its
 * opening animation starts, and remove it once it has faded.
 */
export function startIntro() {
  const intro = document.getElementById('km-intro');
  if (!intro || prefersReducedMotion() || !intro.getAnimations) {
    intro?.remove();
    markOpen();
    return;
  }
  markClosed();
  const anims = intro.getAnimations({ subtree: true }) as CSSAnimation[];
  const opening = anims.find((a) => a.animationName === 'km-intro-open');
  const fading = anims.find((a) => a.animationName === 'km-intro-fade');
  if (!opening || !fading) {
    intro.remove();
    markOpen();
    return;
  }
  const delay = Number(opening.effect?.getComputedTiming().delay ?? 0);
  const elapsed = Number(opening.currentTime ?? 0);
  timers.push(window.setTimeout(markOpen, Math.max(0, delay - elapsed)));
  fading.finished.then(() => intro.remove()).catch(() => intro.remove());
}

/**
 * Route-change aperture: fade in, swap the route at 300ms, open at 1050ms. Uses the Web
 * Animations API so it runs off React entirely. (The first load uses startIntro above.)
 */
export function playAperture(onSwap: () => void) {
  if (prefersReducedMotion()) {
    clear();
    onSwap();
    markOpen();
    return;
  }
  clear();
  markClosed();

  const ov = document.createElement('div');
  ov.setAttribute('aria-hidden', 'true');
  ov.style.cssText = 'position:fixed;inset:0;z-index:300;display:grid;place-items:center;background:var(--bg-deep);pointer-events:auto;opacity:0';
  const box = document.createElement('div');
  box.style.cssText = 'width:clamp(120px,16vmin,200px);aspect-ratio:1;will-change:transform';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-1045 -1045 2090 2090');
  svg.style.cssText = 'display:block;width:100%;height:100%;overflow:visible';

  const blades: SVGPathElement[] = [];
  for (let i = 0; i < 6; i++) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', BLADE_PATH);
    p.setAttribute('fill', '#5331FE');
    p.style.transformBox = 'view-box';
    p.style.transformOrigin = '0 0';
    p.style.transform = `rotate(${i * 60}deg)`;
    svg.appendChild(p);
    blades.push(p);
  }
  box.appendChild(svg);
  ov.appendChild(box);
  document.body.appendChild(ov);
  current = ov;

  ov.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out', fill: 'forwards' });

  blades.forEach((p, i) => {
    const r = i * 60;
    p.animate(
      [
        { transform: `rotate(${r - 60}deg) translate(-22%,0) scale(.55)`, opacity: 0 },
        { transform: `rotate(${r}deg)`, opacity: 1 },
      ],
      { duration: 900, delay: 80 + i * 60, easing: EASE_BRAND, fill: 'both' },
    );
    p.animate([{ fill: BLADE_COLORS[i] }, { fill: '#5331FE' }], { duration: 300, delay: 700, easing: 'ease-in-out', fill: 'both' });
  });

  timers.push(window.setTimeout(onSwap, 300));

  timers.push(
    window.setTimeout(
      () => {
        ov.style.pointerEvents = 'none';
        markOpen();
        box.animate([{ transform: 'rotate(0deg) scale(1)' }, { transform: 'rotate(180deg) scale(14)' }], {
          duration: 900,
          easing: EASE_IO,
          fill: 'forwards',
        });
        const out = ov.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: 200, easing: 'ease-in', fill: 'forwards' });
        out.onfinish = () => {
          ov.remove();
          if (current === ov) current = null;
        };
      },
      1050,
    ),
  );
}
