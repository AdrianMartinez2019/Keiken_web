// Post-build static site generation. For every public route it writes an HTML file with:
// - the fully rendered page body (React renders it at build time; the browser hydrates it),
// - its own <head>: title, description, canonical, robots, Open Graph, Twitter, JSON-LD,
// - preloads for that route's code.
// Plus 404.html, sitemap.xml and robots.txt.
//
// Output uses flat files (dist/work.html, dist/work/crew.html) so URLs have no trailing
// slash and never hit a directory — see public/.htaccess and deploy/nginx.conf.
// Requires the server bundle built by `vite build --ssr src/entry-server.tsx --outDir dist-ssr`.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';
import { renderToPipeableStream } from 'react-dom/server';

const DIST = 'dist';
const SSR = 'dist-ssr';
const { createApp, getRouteMeta, indexablePaths, canonicalUrl, languageFor, stripLanguage, en, pl, SITE_URL, heroReel } = await import(
  pathToFileURL(resolve(SSR, 'entry-server.js')).href
);

/** Render the app at `url` to HTML, waiting for every lazy route chunk to resolve. */
function renderApp(url) {
  return new Promise((done, fail) => {
    const chunks = [];
    let error;
    const stream = renderToPipeableStream(createApp(url), {
      onAllReady() {
        stream.pipe(
          new Writable({
            write(chunk, _enc, cb) {
              // React 18 can flush a zero-padded buffer when a multibyte
              // character won't fit. Drop only padding and decode once at EOF.
              let end = chunk.length;
              while (end > 0 && chunk[end - 1] === 0) end--;
              chunks.push(chunk.subarray(0, end));
              cb();
            },
            final(cb) {
              if (error) fail(error);
              else done(Buffer.concat(chunks).toString('utf8'));
              cb();
            },
          }),
        );
      },
      onShellError: fail,
      onError(e) {
        error = e;
      },
    });
  });
}

const verification = (process.env.GOOGLE_SITE_VERIFICATION ?? '').trim();
// Cookie-free analytics (Plausible, or a self-hosted Plausible/Umami-compatible script). Off unless set.
const analyticsDomain = (process.env.ANALYTICS_DOMAIN ?? '').trim();
const analyticsSrc = analyticsDomain ? (process.env.ANALYTICS_SCRIPT ?? '').trim() || 'https://plausible.io/js/script.js' : '';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

// CSS is inlined so first paint doesn't wait on stylesheet requests (the site's CSS is small).
const cssText = (file) => readFileSync(join(DIST, file), 'utf8').replace(/<\/style/gi, '<\\/style');
const ENTRY_CSS = /<link rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"[^>]*>/;
const template = readFileSync(join(DIST, 'index.html'), 'utf8').replace(ENTRY_CSS, (_, file) => `<style>${cssText(file)}</style>`);

// Per route: inline its CSS and preload its lazy JS chunk, so the browser fetches the code in
// parallel with the main bundle instead of after it. Each inlined sheet also gets a marker
// <link rel="stylesheet"> with the same href, so Vite's runtime sees it and doesn't add the
// stylesheet a second time when the chunk loads. The marker's non-CSS `type` means browsers
// never fetch it (HTML spec; `disabled` alone is still fetched by Chrome).
const manifest = JSON.parse(readFileSync(join(DIST, '.vite', 'manifest.json'), 'utf8'));
const PAGE = { '/': 'Home', '/work': 'Work', '/team': 'Team', '/blog': 'Blog', '/contact': 'Contact', '/privacy': 'Privacy' };
const pageFor = (path) => PAGE[path] ?? (path.startsWith('/work/') ? 'Project' : path.startsWith('/blog/') ? 'Post' : 'NotFound');
function preloads(page) {
  const js = new Set();
  const css = new Set();
  const walk = (key) => {
    const entry = manifest[key];
    if (!entry || entry.isEntry || js.has(entry.file)) return;
    js.add(entry.file);
    entry.css?.forEach((c) => css.add(c));
    entry.imports?.forEach(walk);
  };
  const key = `src/pages/${page}.tsx`;
  if (!manifest[key]) throw new Error(`No manifest entry for ${key}`);
  walk(key);
  // Fetch the portfolio code before the homepage reel starts streaming.
  // Only route modules and styles are included here. Media stays on demand.
  if (page === 'Home') {
    walk('src/pages/Work.tsx');
    walk('src/pages/Project.tsx');
  }
  // Home: preload the showreel poster (the LCP image) — the right crop per viewport.
  const posters =
    page === 'Home' && heroReel.poster
      ? [
          ...(heroReel.posterSources ?? []).map(
            (p) => `<link rel="preload" as="image" href="${esc(p.srcSet)}" type="${esc(p.type)}" media="${esc(p.media)}" fetchpriority="high" />`,
          ),
          `<link rel="preload" as="image" href="${esc(heroReel.poster)}"${heroReel.posterSources?.length ? ' media="(min-width: 768px)"' : ''} fetchpriority="high" />`,
        ]
      : [];
  return [
    ...posters,
    ...[...css].map((f) => `<style data-href="/${f}">${cssText(f)}</style><link rel="stylesheet" type="text/x-inlined" href="/${f}" />`),
    ...[...js].map((f) => `<link rel="modulepreload" crossorigin fetchpriority="low" href="/${f}" />`),
  ];
}
if (ENTRY_CSS.test(template)) throw new Error('Entry stylesheet was not inlined');
for (const marker of ['<!--seo:start-->', '<!--app-->']) {
  if (!template.includes(marker)) throw new Error(`index.html is missing the ${marker} marker`);
}

function alternateTags(m, tag = 'link') {
  return Object.entries(m.alternates).map(([lang, href]) =>
    `<${tag} rel="alternate" hreflang="${lang}" href="${esc(href)}" />`,
  );
}

async function render(route, m, page) {
  const url = canonicalUrl(m.path);
  const tags = [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    `<meta name="robots" content="${m.noindex ? 'noindex, follow' : 'index, follow'}" />`,
    ...(m.noindex ? [] : [`<link rel="canonical" href="${esc(url)}" />`, ...alternateTags(m)]),
    `<meta property="og:locale" content="${m.locale}" />`,
    `<meta property="og:type" content="${m.type}" />`,
    ...(m.noindex ? [] : [`<meta property="og:url" content="${esc(url)}" />`]),
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:image" content="${esc(m.image)}" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
    `<meta name="twitter:image" content="${esc(m.image)}" />`,
    ...(verification ? [`<meta name="google-site-verification" content="${esc(verification)}" />`] : []),
    ...(analyticsSrc ? [`<script defer data-domain="${esc(analyticsDomain)}" src="${esc(analyticsSrc)}"></script>`] : []),
    `<script type="application/ld+json" data-path="${esc(m.path)}">${json(m.jsonLd)}</script>`,
  ];
  const body = await renderApp(route);
  // Route assets go last in <head>, after the main stylesheet, to keep runtime cascade order.
  // Function replacers so "$" sequences in content are never treated as patterns.
  return template
    // The page is fully prerendered, so JS only hydrates; it must not compete with the LCP
    // image and font for early bandwidth.
    .replace(/<script type="module" crossorigin src=/g, '<script type="module" crossorigin fetchpriority="low" src=')
    .replace(/<link rel="modulepreload" crossorigin href=/g, '<link rel="modulepreload" crossorigin fetchpriority="low" href=')
    .replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/, () => tags.join('\n    '))
    .replace('</head>', () => `  ${preloads(page).join('\n    ')}\n  </head>`)
    .replace('<!--app-->', () => body)
    .replace('<html lang="pl">', () => `<html lang="${m.language}"${m.theme === 'dark' ? ' data-theme="dark"' : ''}>`);
}

const fileFor = (path) => (path === '/' ? 'index.html' : `${path.slice(1)}.html`);
const write = (rel, html) => {
  const out = join(DIST, rel);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
};

const dicts = { PL: pl, EN: en };
const paths = indexablePaths();
const seen = new Map();
const entries = [];
for (const path of paths) {
  const lang = languageFor(path);
  const m = getRouteMeta(path, dicts[lang], lang);
  if (m.noindex || m.path !== path) throw new Error(`Missing or mismatched metadata for ${path}`);
  // Campaign names may be identical in Polish and English.
  const key = `${lang}:${m.title}`;
  if (seen.has(key)) throw new Error(`Duplicate title "${m.title}" on ${path} and ${seen.get(key)}`);
  seen.set(key, path);
  write(fileFor(path), await render(path, m, pageFor(stripLanguage(path))));
  const lastmod = m.lastmod ? `<lastmod>${m.lastmod}</lastmod>` : '';
  entries.push(`  <url><loc>${esc(canonicalUrl(path))}</loc>${lastmod}${alternateTags(m, 'xhtml:link').join('')}</url>`);
}
const NOT_FOUND = '/__not-found__';
write('404.html', await render(NOT_FOUND, getRouteMeta(NOT_FOUND, pl, 'PL'), 'NotFound'));

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>
`;
write('sitemap.xml', sitemap);
write('robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);

// Server config derived from build settings, so it can never disagree with the HTML.
const htaccessFile = join(DIST, '.htaccess');
let htaccess = readFileSync(htaccessFile, 'utf8');

// 1. Canonical host: redirect the www / non-www twin of SITE_URL to it in one hop.
const host = new URL(SITE_URL).hostname;
const twin = host.startsWith('www.') ? host.slice(4) : `www.${host}`;
const reHost = (h) => h.replace(/\./g, '\\.');
if (!htaccess.includes('# @@CANONICAL_HOST@@')) throw new Error('.htaccess is missing the @@CANONICAL_HOST@@ placeholder');
htaccess = htaccess.replace(
  '# @@CANONICAL_HOST@@',
  // Also drops a trailing slash in the same hop (no www → https → no-slash chain).
  () => `RewriteCond %{HTTP_HOST} ^${reHost(twin)}$ [NC]\n  RewriteRule ^(.*?)/*$ https://${host}/$1 [R=301,L]`,
);

// 2. Allow third-party origins the build is configured with in the CSP: the contact form
//    endpoint (connect-src) and the analytics script (script-src + connect-src).
const allow = (directive, origin, setting) => {
  const re = new RegExp(`${directive} ([^;]*);`);
  if (!re.test(htaccess)) throw new Error(`.htaccess CSP has no ${directive} to extend`);
  htaccess = htaccess.replace(re, (all, list) => (list.split(' ').includes(origin) ? all : `${directive} ${list} ${origin};`));
  // On Vercel the CSP comes from vercel.json (static, can't be patched here). Fail loudly rather
  // than ship a site whose requests the browser silently blocks.
  if (process.env.VERCEL && !new RegExp(`${directive} [^;"]*${origin.replace(/[.]/g, '\\.')}`).test(readFileSync('vercel.json', 'utf8'))) {
    throw new Error(`${setting} origin ${origin} is missing from ${directive} in vercel.json — add it there, commit, and redeploy.`);
  }
};
const endpoint = (process.env.VITE_CONTACT_ENDPOINT ?? '').trim();
// A same-site path (e.g. /api/contact, the Vercel function) is already covered by 'self'.
if (/^https?:\/\//.test(endpoint)) allow('connect-src', new URL(endpoint).origin, 'VITE_CONTACT_ENDPOINT');
if (analyticsSrc) {
  const origin = new URL(analyticsSrc).origin;
  allow('script-src', origin, 'ANALYTICS_SCRIPT');
  allow('connect-src', origin, 'ANALYTICS_SCRIPT');
}
writeFileSync(htaccessFile, htaccess);

rmSync(join(DIST, '.vite'), { recursive: true, force: true }); // never deploy the manifest
rmSync(SSR, { recursive: true, force: true }); // server bundle is build-time only

console.log(`prerender: ${paths.length} rendered routes + 404.html, sitemap.xml, robots.txt for ${SITE_URL}${verification ? ' (with Search Console tag)' : ''}`);
