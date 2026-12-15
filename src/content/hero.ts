// Home hero showreel (loaded with the Home page only). Posters are the LCP image; both are
// preloaded per viewport by prerender.mjs. (Inlining the phone poster as a data URI was
// measured: the heavier HTML delayed first paint more than it saved.)
import type { MediaAsset } from './types';

export const heroReel: MediaAsset = {
  kind: 'video',
  label: 'Showreel frame / muted autoplay reel',
  alt: 'Keiken showreel 2026',
  // Encoded from media/Citymind_Reel_2026_1.mp4 (1920×600, 3:06; HEVC source, which many
  // browsers can't play). No audio — the hero is muted. Rename files if the reel changes
  // (they're cached for a week).
  // Phones get a centre crop (a portrait hero only shows the middle of the 3.2:1 frame).
  videoSources: [
    { src: '/video/reel-2026-mobile.mp4', type: 'video/mp4; codecs="avc1.4d401f"', media: '(max-width: 767px)' },
    { src: '/video/reel-2026.av1.mp4', type: 'video/mp4; codecs="av01.0.08M.08"' },
  ],
  src: '/video/reel-2026.h264.mp4',
  // Poster: the master's frame at 148.0 s (sharp, no burned-in title). It needn't match the
  // reel's first frame: the video cross-fades in over it. The phone crop (x 511–1191) keeps the
  // face left of the aperture mark.
  poster: '/video/keiken-showreel-2026-poster.webp',
  posterSources: [{ srcSet: '/video/keiken-showreel-2026-poster-mobile.webp', type: 'image/webp', media: '(max-width: 767px)' }],
};
