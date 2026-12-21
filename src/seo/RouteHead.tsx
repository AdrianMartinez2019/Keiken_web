import { useEffect } from 'react';
import { isPreview } from '../editorial';
import { useI18n } from '../i18n/I18nProvider';
import { canonicalUrl, getRouteMeta } from './meta';

function upsert(selector: string, create: () => HTMLElement, attr: string, value: string) {
  let el = document.head.querySelector<HTMLElement>(selector);
  if (!el) {
    el = create();
    document.head.appendChild(el);
  }
  el.setAttribute(attr, value);
}

const meta = (key: 'name' | 'property', id: string, content: string) =>
  upsert(
    `meta[${key}="${id}"]`,
    () => {
      const m = document.createElement('meta');
      m.setAttribute(key, id);
      return m;
    },
    'content',
    content,
  );

/**
 * Keeps <head> in sync with the displayed route after client-side navigation.
 * The same tags are written into each route's HTML at build time (scripts/prerender.mjs),
 * so crawlers and link unfurlers get them without running JavaScript.
 */
export function RouteHead({ pathname }: { pathname: string }) {
  const { lang, t } = useI18n();

  useEffect(() => {
    const m = getRouteMeta(pathname, t, lang);
    const url = canonicalUrl(m.path);
    document.title = m.title;
    if (m.theme === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    meta('name', 'description', m.description);
    meta('name', 'robots', isPreview ? 'noindex, nofollow' : m.noindex ? 'noindex, follow' : 'index, follow');
    if (m.noindex || isPreview) {
      document.head.querySelector('link[rel="canonical"]')?.remove();
      document.head.querySelectorAll('link[rel="alternate"][hreflang]').forEach((el) => el.remove());
      document.head.querySelector('meta[property="og:url"]')?.remove();
    } else {
      upsert('link[rel="canonical"]', () => Object.assign(document.createElement('link'), { rel: 'canonical' }), 'href', url);
      for (const [hreflang, href] of Object.entries(m.alternates)) {
        upsert(
          `link[rel="alternate"][hreflang="${hreflang}"]`,
          () => Object.assign(document.createElement('link'), { rel: 'alternate', hreflang }),
          'href',
          href,
        );
      }
      meta('property', 'og:url', url);
    }
    meta('property', 'og:locale', m.locale);
    meta('property', 'og:type', m.type);
    meta('property', 'og:title', m.title);
    meta('property', 'og:description', m.description);
    meta('property', 'og:image', m.image);
    meta('name', 'twitter:title', m.title);
    meta('name', 'twitter:description', m.description);
    meta('name', 'twitter:image', m.image);
    upsert(
      'script[type="application/ld+json"]',
      () => Object.assign(document.createElement('script'), { type: 'application/ld+json' }),
      'data-path',
      m.path,
    );
    document.head.querySelector('script[type="application/ld+json"]')!.textContent = JSON.stringify(m.jsonLd);
  }, [pathname, lang, t]);

  return null;
}
