// Sanity query result → the site's content types (src/content/*.ts). Pure, so it's testable.

const CATEGORIES = ['Employer branding', 'Event coverage', 'Video', 'Marketing'];
const WIDTHS = [480, 800, 1200, 1600, 2400];

/**
 * Responsive URLs for a Sanity image: crop (editor's crop rect), optional fixed ratio around the
 * hotspot, and `auto=format` so the CDN serves AVIF/WebP to browsers that accept them.
 */
export function imageUrls(img, ratio) {
  const a = img?.asset;
  if (!a?.url) return null;
  const c = img.crop ?? { top: 0, bottom: 0, left: 0, right: 0 };
  const rect = [c.left * a.w, c.top * a.h, (1 - c.left - c.right) * a.w, (1 - c.top - c.bottom) * a.h].map(Math.round);
  const base = new URL(a.url);
  const p = base.searchParams;
  if (rect[2] < a.w || rect[3] < a.h) p.set('rect', rect.join(','));
  if (ratio) {
    const [rw, rh] = ratio.split('/').map(Number);
    p.set('fit', 'crop');
    p.set('crop', 'focalpoint');
    p.set('fp-x', String(img.hotspot?.x ?? 0.5));
    p.set('fp-y', String(img.hotspot?.y ?? 0.5));
    p.set('ar', `${rw}:${rh}`);
  }
  p.set('auto', 'format');
  p.set('q', '75');
  const at = (w) => {
    const u = new URL(base);
    u.searchParams.set('w', String(w));
    return u.href;
  };
  const max = rect[2];
  const widths = WIDTHS.filter((w) => w <= max).concat(max < WIDTHS[0] ? [max] : []);
  return {
    src: at(Math.min(1600, max)),
    srcSet: widths.map((w) => `${at(w)} ${w}w`).join(', '),
    ratio: `${rect[2]}/${rect[3]}`,
  };
}

/** A MediaAsset: the real image when there is one, otherwise the labelled placeholder. */
const media = (img, label, fallbackAlt, ratio) => {
  const urls = imageUrls(img, ratio);
  return urls
    ? { label, alt: img.alt || fallbackAlt, src: urls.src, srcSet: urls.srcSet }
    : { label, alt: fallbackAlt };
};

/** Normal Vimeo / YouTube page links → privacy-friendly player URLs (allowed by the CSP). */
export function embedUrl(url) {
  if (!url) return undefined;
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)(?:\/(\w+))?/);
  if (vimeo) {
    // Unlisted videos need their hash (…/123/abc or ?h=abc). dnt=1: no tracking cookies (see /privacy).
    const hash = vimeo[2] ?? url.match(/[?&]h=(\w+)/)?.[1];
    return `https://player.vimeo.com/video/${vimeo[1]}?${hash ? `h=${hash}&` : ''}dnt=1`;
  }
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  return undefined;
}

const text = (block) => (block.children ?? []).map((c) => c.text ?? '').join('');

/** Portable Text → the post body blocks the site renders (paragraph, subheading, pull quote, image). */
export function bodyBlocks(body = []) {
  return body.flatMap((b) => {
    if (b._type === 'image') {
      const urls = imageUrls(b);
      return urls ? [{ type: 'image', media: { label: 'Image', alt: b.alt ?? '', src: urls.src, srcSet: urls.srcSet }, caption: b.caption || undefined }] : [];
    }
    if (b._type !== 'block') return [];
    const t = text(b).trim();
    if (!t) return [];
    if (b.style === 'h2') return [{ type: 'h2', text: t }];
    if (b.style === 'blockquote') return [{ type: 'quote', text: t }];
    return [{ type: 'p', text: t }];
  });
}

export function mapContent(raw) {
  const problems = [];
  const projects = (raw.projects ?? []).flatMap((p) => {
    if (!p.title || !p.slug || !p.client || !CATEGORIES.includes(p.category)) {
      problems.push(`project "${p.title ?? p.slug}" is missing a title, client or valid category — skipped`);
      return [];
    }
    return [
      {
        slug: p.slug,
        title: p.title,
        client: p.client,
        category: p.category,
        context: p.context ?? '',
        ...(p.meta ? { meta: p.meta } : {}),
        cover: media(p.cover, 'Cover image', `${p.title} for ${p.client}`, '4/3'),
        ...(embedUrl(p.video) ? { video: embedUrl(p.video) } : {}),
        challenge: p.challenge ?? '',
        made: p.made ?? '',
        gallery: (p.gallery ?? []).flatMap((g, i) => {
          const urls = imageUrls(g);
          return urls ? [{ label: 'Gallery photo', alt: g.alt || `${p.title} — gallery image ${i + 1}`, src: urls.src, srcSet: urls.srcSet, ratio: urls.ratio }] : [];
        }),
        ...(p.results?.length ? { results: p.results.filter((r) => r.value && r.label) } : {}),
      },
    ];
  });

  const clients = (raw.clients ?? []).flatMap((c) => {
    if (c.showInLogos === false) return [];
    if (!c.name || !c.logo?.url || !c.color?.url) {
      problems.push(`client "${c.name}" has no logo pair — left out of the logo strip`);
      return [];
    }
    return [{ name: c.name, logo: c.logo.url, color: c.color.url, aspect: +(c.logo.w / c.logo.h).toFixed(3), ...(c.scale && c.scale !== 1 ? { scale: c.scale } : {}) }];
  });

  const testimonials = (raw.testimonials ?? []).flatMap((t) =>
    t.quote && t.name && t.role && t.company
      ? [{ quote: t.quote.trim().replace(/^["“”]+|["“”]+$/g, ''), name: t.name, role: t.role, company: t.company, ...(t.project ? { project: t.project } : {}) }]
      : [],
  );

  const posts = (raw.posts ?? []).flatMap((p) => {
    if (!p.title || !p.slug || !p.date) {
      problems.push(`post "${p.title ?? p.slug}" is missing a title or date — skipped`);
      return [];
    }
    return [
      {
        slug: p.slug,
        category: p.category ?? '',
        date: p.date,
        title: p.title,
        excerpt: p.excerpt ?? '',
        cover: media(p.cover, 'Post cover', p.title),
        body: bodyBlocks(p.body),
      },
    ];
  });

  return { content: { projects, clients, testimonials, posts }, problems };
}
