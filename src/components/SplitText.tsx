import { useEffect, useRef, type CSSProperties, type ElementType } from 'react';
import { whenApertureOpen } from '../motion/aperture';
import s from './SplitText.module.css';

interface Props {
  as?: ElementType;
  /** One entry per visual line. */
  lines: string[];
  className?: string;
  style?: CSSProperties;
}

/**
 * Word mask reveal: each word slides up from 110% inside an overflow-hidden box,
 * 70ms stagger, once 20% of the element is visible. Each word carries a trailing space
 * inside its inline-block (collapsed, so it doesn't render) so the DOM text reads
 * naturally for search engines and screen readers.
 */
export function SplitText({ as: Tag = 'h2', lines, className, style }: Props) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let alive = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        whenApertureOpen().then(() => {
          if (alive) el.dataset.in = 'true';
        });
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => {
      alive = false;
      io.disconnect();
    };
  }, []);

  let n = 0;
  return (
    <Tag ref={ref} className={`${s.split} ${className ?? ''}`} style={style}>
      <span>
        {lines.map((line, li) => (
          <span key={li}>
            {li > 0 && <br />}
            {line
              .split(/\s+/)
              .filter(Boolean)
              .map((w, wi) => (
                <span key={wi} className={s.word}>
                  <span className={s.inner} style={{ transitionDelay: `${n++ * 70}ms` }}>
                    {w}
                  </span>{' '}
                </span>
              ))}
          </span>
        ))}
      </span>
    </Tag>
  );
}
