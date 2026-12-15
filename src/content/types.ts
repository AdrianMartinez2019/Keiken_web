/** A single image or video. Leave `src` empty to render the labelled placeholder. */
export interface MediaAsset {
  /** Placeholder label shown while `src` is empty. */
  label: string;
  alt: string;
  src?: string;
  /** Responsive candidates for `src` (image only). */
  srcSet?: string;
  /** Modern formats, e.g. `{ type: 'image/avif', srcSet: '…' }` (image only). */
  sources?: { type: string; srcSet: string }[];
  /** Poster frame for video (shown until playback starts; the page's LCP image in the hero). */
  poster?: string;
  /** Art-directed poster candidates, e.g. a cropped frame for phones. */
  posterSources?: { srcSet: string; type: string; media?: string }[];
  /**
   * Video candidates in priority order; the browser plays the first it supports whose media
   * query matches (e.g. a cropped phone cut, then AV1, then H.264). `src` is the fallback.
   */
  videoSources?: { src: string; type: string; media?: string }[];
  kind?: 'image' | 'video';
}

export type Ratio = `${number}/${number}`;
