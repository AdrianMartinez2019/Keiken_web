import { useEffect, useRef } from 'react';
import { ScrollTrigger } from '../motion/gsap';

export function ScrollProgress() {
  const fill = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const set = (p: number) => {
      // Clip (not scale) so the palette gradient stays laid out across the full width.
      if (fill.current) fill.current.style.clipPath = `inset(0 ${(100 - p * 100).toFixed(2)}% 0 0)`;
    };
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => set(self.progress),
      onRefresh: (self) => set(self.progress),
    });
    set(st.progress);
    return () => st.kill();
  }, []);

  return (
    <div
      aria-hidden="true"
      style={{ position: 'fixed', left: 0, top: 0, right: 0, height: 2, zIndex: 80, background: 'var(--line)' }}
    >
      <div
        ref={fill}
        style={{
          height: '100%',
          // Brand palette sweep: violet → pink → orange → amber as you read down the page.
          background: 'linear-gradient(90deg, var(--keiken-violet), var(--lavender) 35%, var(--pink) 60%, var(--orange) 80%, var(--amber))',
          clipPath: 'inset(0 100% 0 0)',
        }}
      />
    </div>
  );
}
