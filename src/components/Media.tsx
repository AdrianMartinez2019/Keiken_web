import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MediaAsset, Ratio } from '../content/types';
import { whenApertureOpen } from '../motion/aperture';
import { useReducedMotion } from '../motion/reducedMotion';
import s from './Media.module.css';

/**
 * Muted, looping background video (e.g. the hero showreel).
 * - The poster is a real <picture> (art-directed, eager, high priority) so it is the page's
 *   fast LCP image; the video sits on top, transparent, and fades in once it is playing.
 * - preload="none": nothing is downloaded until we decide to play.
 * - Plays only while on screen, and never under reduced motion or Save-Data (poster only).
 * No autoplay attribute, so playback is always this decision.
 */
function AmbientVideo({
  src,
  videoSources,
  poster,
  posterSources,
  alt,
  reduced,
  priority,
}: Pick<MediaAsset, 'videoSources' | 'poster' | 'posterSources'> & { src: string; alt: string; reduced: boolean; priority?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (reduced || saveData) {
      video.pause();
      return;
    }
    const onPlaying = () => setPlaying(true);
    video.addEventListener('playing', onPlaying);
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) video.play().catch(() => {}); // autoplay can still be refused
        else video.pause();
      },
      { threshold: 0.15 },
    );
    // Don't start fetching video while the page aperture still covers everything: the first
    // second of bandwidth belongs to the page itself. Resolves at once when no aperture runs.
    let alive = true;
    whenApertureOpen().then(() => alive && io.observe(video));
    return () => {
      alive = false;
      io.disconnect();
      video.removeEventListener('playing', onPlaying);
    };
  }, [reduced]);

  return (
    <>
      {poster && (
        <picture>
          {posterSources?.map((p) => <source key={p.srcSet} srcSet={p.srcSet} type={p.type} media={p.media} />)}
          <img
            className={s.el}
            src={poster}
            alt=""
            decoding="async"
            loading={priority ? 'eager' : 'lazy'}
            {...(priority ? { fetchpriority: 'high' } : {})}
          />
        </picture>
      )}
      <video
        ref={ref}
        className={`${s.el} ${s.video}`}
        data-playing={playing}
        aria-label={alt}
        muted
        loop
        playsInline
        preload="none"
      >
        {videoSources?.map((v) => <source key={v.src} src={v.src} type={v.type} media={v.media} />)}
        <source src={src} type="video/mp4" />
      </video>
    </>
  );
}

export interface MediaProps extends MediaAsset {
  /** Intrinsic ratio, e.g. "4/3". Omit to fill the positioned parent. */
  ratio?: Ratio;
  /** Eager-load (above the fold). */
  priority?: boolean;
  sizes?: string;
  className?: string;
  style?: CSSProperties;
  /** Scroll-linked clip reveal (see useReveals). */
  clip?: boolean;
}

/**
 * Image or video slot. With no `src` it renders a neutral #141414 box carrying
 * the placeholder label, so layout is final before real content lands.
 */
export function Media({
  src,
  srcSet,
  sources,
  poster,
  posterSources,
  videoSources,
  alt,
  label,
  kind = 'image',
  ratio,
  priority,
  sizes = '100vw',
  className,
  style,
  clip,
}: MediaProps) {
  const reduced = useReducedMotion();
  const cls = [s.media, ratio ? s.ratio : s.fill, className].filter(Boolean).join(' ');
  const box: CSSProperties = ratio ? { aspectRatio: ratio, ...style } : { ...style };
  const data = clip ? { 'data-clip': '' } : {};

  if (!src) {
    return (
      <div className={cls} style={box} role="img" aria-label={alt} data-cursor="media" {...data}>
        <span className={s.placeholder} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.4">
            <rect x="3" y="4" width="18" height="16" />
            <circle cx="9" cy="10" r="1.8" />
            <path d="M21 16l-5.5-5.5L6 20" />
          </svg>
          {label}
        </span>
      </div>
    );
  }

  if (kind === 'video') {
    return (
      <div className={cls} style={box} data-cursor="media" {...data}>
        <AmbientVideo
          src={src}
          videoSources={videoSources}
          poster={poster}
          posterSources={posterSources}
          alt={alt}
          reduced={reduced}
          priority={priority}
        />
      </div>
    );
  }

  return (
    <div className={cls} style={box} data-cursor="media" {...data}>
      <picture>
        {sources?.map((so) => <source key={so.type} type={so.type} srcSet={so.srcSet} sizes={sizes} />)}
        <img
          className={s.el}
          src={src}
          srcSet={srcSet}
          sizes={srcSet ? sizes : undefined}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          {...(priority ? { fetchpriority: 'high' } : {})}
          decoding="async"
        />
      </picture>
    </div>
  );
}
