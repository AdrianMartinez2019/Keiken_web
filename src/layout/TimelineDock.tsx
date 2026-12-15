import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { accent } from '../styles/palette';
import { useT } from '../i18n/I18nProvider';
import { ScrollTrigger } from '../motion/gsap';
import { scrollToY } from '../motion/smoothScroll';
import blade from '../assets/brand/keiken-play-blade.svg';
import s from './TimelineDock.module.css';

interface Lane {
  label: string;
  top: number;
  height: number;
}

const FPS = 25;
const PX_PER_SECOND = 900;
const pad = (n: number) => String(n).padStart(2, '0');
/** Frames → HH:MM:SS:FF */
const timecode = (f: number) =>
  `${pad(Math.floor(f / (FPS * 3600)))}:${pad(Math.floor(f / (FPS * 60)) % 60)}:${pad(Math.floor(f / FPS) % 60)}:${pad(f % FPS)}`;
const frames = (px: number) => Math.round((px * FPS) / PX_PER_SECOND);

function measureLanes(): Lane[] {
  const els = document.querySelectorAll<HTMLElement>('main [data-section], footer[data-section]');
  return Array.from(els, (el) => {
    const r = el.getBoundingClientRect();
    return { label: el.dataset.section ?? '', top: r.top + window.scrollY, height: r.height };
  }).filter((l) => l.height > 0);
}

/** Fixed bottom scrubber: one lane per page section, playhead follows scroll. */
export function TimelineDock() {
  const t = useT();
  const [lanes, setLanes] = useState<Lane[]>([]);
  // Phones: too narrow for a 24px "jump to" target per section, so the lanes become a purely
  // visual progress bar there (and the dock leaves the accessibility tree).
  const [narrow, setNarrow] = useState(false);
  const lanesRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLSpanElement>(null);
  const tcRef = useRef<HTMLSpanElement>(null);
  const durRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Re-measure sections whenever ScrollTrigger refreshes (route swap, resize, content change).
  useEffect(() => {
    const update = () =>
      setLanes((prev) => {
        const next = measureLanes();
        const same =
          prev.length === next.length &&
          prev.every((l, i) => l.label === next[i].label && Math.abs(l.height - next[i].height) < 1 && Math.abs(l.top - next[i].top) < 1);
        return same ? prev : next;
      });
    update();
    ScrollTrigger.addEventListener('refresh', update);
    return () => ScrollTrigger.removeEventListener('refresh', update);
  }, [t]);

  useEffect(() => {
    const paint = (y: number, progress: number) => {
      const wrap = lanesRef.current;
      if (!wrap) return;
      const x = progress * (wrap.clientWidth - 2);
      if (headRef.current) headRef.current.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      if (tcRef.current) tcRef.current.textContent = timecode(frames(y));
      if (durRef.current) durRef.current.textContent = timecode(frames(document.documentElement.scrollHeight));
      const laneEls = wrap.querySelectorAll<HTMLElement>('[data-lane]');
      let on = -1;
      laneEls.forEach((el, i) => {
        if (x >= el.offsetLeft - 1) on = i;
      });
      laneEls.forEach((el, i) => {
        el.dataset.state = i === on ? 'active' : i < on ? 'passed' : '';
      });
    };
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => paint(self.scroll(), self.progress),
      onRefresh: (self) => paint(self.scroll(), self.progress),
    });
    paint(window.scrollY, st.progress);
    return () => st.kill();
  }, [lanes]);

  const jump = (lane: Lane) => {
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
    scrollToY(Math.max(0, lane.top - header));
  };

  return (
    <nav className={s.dock} aria-label={t.dock.label} aria-hidden={narrow || undefined} data-theme="dark">
      <span ref={tcRef} className={s.tc} aria-hidden="true">
        00:00:00:00
      </span>
      <div ref={lanesRef} className={s.lanes}>
        {lanes.map((l, i) => {
          const style = { flexGrow: l.height, '--lane-c': accent(i).color } as CSSProperties;
          return narrow ? (
            <span key={`${l.label}-${i}`} data-lane className={`${s.lane} ${s.laneStatic}`} style={style} />
          ) : (
            <button
              key={`${l.label}-${i}`}
              type="button"
              data-lane
              className={s.lane}
              style={style}
              aria-label={`${t.dock.jump}: ${l.label}`}
              onClick={() => jump(l)}
            />
          );
        })}
        <span ref={headRef} className={s.head} aria-hidden="true">
          <img src={blade} alt="" width={12} height={12} className={s.headIcon} />
        </span>
      </div>
      <span ref={durRef} className={s.dur} aria-hidden="true">
        00:00:00:00
      </span>
    </nav>
  );
}
