// Per-route SEO metadata. Used at build time (scripts/prerender.mjs writes it into each
// route's HTML) and at runtime (RouteHead keeps <head> in sync on client navigation).
import type { Dict } from '../i18n/en';
import type { Lang } from '../i18n/I18nProvider';
import { localizedPath, stripLanguage } from '../i18n/paths';
import { getProject, projects } from '../content/projects';
import { localizedProject } from '../content/projects.pl';
import { getPost, hasBlog, posts } from '../content/posts';
import { site } from '../content/site';
import { DEFAULT_OG_IMAGE, SITE_URL } from './config';

export interface RouteMeta {
  path: string;
  language: string;
  locale: string;
  alternates: Record<'pl' | 'en' | 'x-default', string>;
  title: string;
  description: string;
  type: 'website' | 'article';
  /** Absolute share image URL. */
  image: string;
  noindex: boolean;
  /** Page colour theme: light by default; some pages are dark end to end (set on <html>). */
  theme: 'light' | 'dark';
  jsonLd: Record<string, unknown>;
  /** ISO date for the sitemap, when known. */
  lastmod?: string;
}

const abs = (path: string) => `${SITE_URL}${path === '/' ? '/' : path}`;
const ORG_ID = `${SITE_URL}/#organization`;

function organization(t: Dict) {
  const sameAs = site.social.map((s) => s.href).filter(Boolean);
  return {
    '@type': 'Organization',
    '@id': ORG_ID,
    name: t.meta.siteName,
    url: abs('/'),
    logo: abs('/favicon.svg'),
    email: site.email,
    telephone: site.phone.replace(/\s+/g, ''),
    description: t.footer.claim,
    address: { '@type': 'PostalAddress', addressCountry: 'PL' },
    areaServed: 'Europe',
    ...(sameAs.length ? { sameAs } : {}),
  };
}

// Structured data describes only what is visible on the page. No BreadcrumbList: the design
// has no visible breadcrumb trail. Add it back together with a visible breadcrumb if one is designed.
const graph = (...nodes: Record<string, unknown>[]) => ({ '@context': 'https://schema.org', '@graph': nodes });

const webPage = (path: string, name: string, description: string, inLanguage: string) => ({
  '@type': 'WebPage',
  '@id': `${abs(path)}#webpage`,
  url: abs(path),
  name,
  description,
  inLanguage,
  isPartOf: { '@id': `${SITE_URL}/#website` },
  publisher: { '@id': ORG_ID },
});

const imageUrl = (src?: string) => (src ? (src.startsWith('http') ? src : abs(src)) : abs(DEFAULT_OG_IMAGE));

/** Every public, indexable path — the sitemap and the prerenderer both use this. */
export function indexablePaths(): string[] {
  const routes = [
    '/',
    '/work',
    '/team',
    ...(hasBlog ? ['/blog'] : []),
    '/contact',
    '/privacy',
    ...projects.map((p) => `/work/${p.slug}`),
    ...posts.map((p) => `/blog/${p.slug}`),
  ];
  return routes.flatMap((route) => [route, localizedPath(route, 'EN')]);
}

/** Pages rendered fully dark (client feedback: e.g. the contact page). */
const DARK_PAGES = new Set(['/contact']);

export function getRouteMeta(pathname: string, t: Dict, lang: Lang): RouteMeta {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const route = stripLanguage(clean);
  const path = localizedPath(clean, lang);
  const inLanguage = lang.toLowerCase();
  const name = t.meta.siteName;
  const titled = (page: string) => `${page} — ${name}`;
  const theme: RouteMeta['theme'] = DARK_PAGES.has(route) ? 'dark' : 'light';
  const base = {
    path,
    language: inLanguage,
    locale: lang === 'PL' ? 'pl_PL' : 'en_GB',
    alternates: { pl: abs(route), en: abs(localizedPath(clean, 'EN')), 'x-default': abs(route) },
    type: 'website' as const,
    image: abs(DEFAULT_OG_IMAGE),
    noindex: false,
    theme,
  };

  if (route === '/') {
    const description = t.services.lead;
    return {
      ...base,
      title: t.meta.home,
      description,
      jsonLd: graph(
        organization(t),
        { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: abs('/'), name, publisher: { '@id': ORG_ID }, inLanguage },
        webPage(path, t.meta.home, description, inLanguage),
      ),
    };
  }

  const simple: Record<string, [string, string]> = {
    '/work': [t.meta.work, t.seo.work],
    '/team': [t.meta.team, t.seo.team],
    '/contact': [t.meta.contact, t.seo.contact],
    '/privacy': [t.meta.privacy, t.seo.privacy],
  };
  if (hasBlog) simple['/blog'] = [t.meta.blog, t.seo.blog];
  if (simple[route]) {
    const [page, description] = simple[route];
    return {
      ...base,
      title: titled(page),
      description,
      jsonLd: graph(organization(t), webPage(path, titled(page), description, inLanguage)),
    };
  }

  const work = route.match(/^\/work\/([^/]+)$/);
  const source = work && getProject(work[1]);
  if (source) {
    const project = localizedProject(source, lang);
    const category = t.categories[project.category];
    const title = titled(`${project.client}: ${project.title}`); // client first (brand is the draw)
    const description = lang === 'PL'
      ? `${project.context} ${category} — ${name}.`
      : `${project.context} ${category} by ${name}.`;
    return {
      ...base,
      title,
      description,
      image: imageUrl(project.cover.poster ?? project.cover.src),
      jsonLd: graph(
        organization(t),
        webPage(path, title, description, inLanguage),
        {
          '@type': 'CreativeWork',
          name: project.title,
          description: project.context,
          genre: category,
          inLanguage: project === source ? 'en' : inLanguage,
          url: abs(path),
          creator: { '@id': ORG_ID },
          ...(project.cover.src ? { image: imageUrl(project.cover.src) } : {}),
        },
      ),
    };
  }

  const blog = route.match(/^\/blog\/([^/]+)$/);
  const post = blog && getPost(blog[1]);
  if (post) {
    return {
      ...base,
      type: 'article',
      title: titled(post.title),
      description: post.excerpt,
      image: imageUrl(post.cover.src),
      lastmod: post.date,
      jsonLd: graph(
        organization(t),
        {
          '@type': 'BlogPosting',
          '@id': `${abs(path)}#article`,
          headline: post.title,
          description: post.excerpt,
          datePublished: post.date,
          dateModified: post.date,
          articleSection: post.category,
          // Only a real cover; the generic share image doesn't represent the article.
          ...(post.cover.src ? { image: imageUrl(post.cover.src) } : {}),
          url: abs(path),
          mainEntityOfPage: abs(path),
          author: { '@id': ORG_ID },
          publisher: { '@id': ORG_ID },
          inLanguage: 'en',
        },
      ),
    };
  }

  return { ...base, title: titled(t.meta.notFound), description: t.seo.notFound, noindex: true, jsonLd: graph(organization(t)) };
}

export const canonicalUrl = abs;
