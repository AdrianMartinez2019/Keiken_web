import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { published, SITE, sitemapPaths, sitemapUrls } from './helpers';

const paths = sitemapPaths();
const isEnglish = (path: string) => path === '/en' || path.startsWith('/en/');
const english = (path: string) => path === '/' ? '/en' : '/en' + path;
const polish = (path: string) => path.replace(/^\/en(?=\/|$)/, '') || '/';
const posts = paths.filter((path) => path.startsWith('/blog/'));

test('sitemap lists every public route and nothing else', () => {
  expect(sitemapUrls()).toEqual(paths.map((path) => SITE + path));
  for (const p of ['/', '/work', '/team', '/contact', '/privacy']) expect(paths).toContain(p);
  const projects = paths.filter((p) => p.startsWith('/work/'));
  expect(projects.sort()).toEqual(published.projects.map((p) => '/work/' + p.slug).sort());
  expect(paths.includes('/blog')).toBe(posts.length > 0);
  const base = paths.filter((path) => !isEnglish(path));
  expect(base).toHaveLength(5 + projects.length + (posts.length ? 1 + posts.length : 0));
  expect(paths.filter(isEnglish).sort()).toEqual(base.map(english).sort());
  expect(new Set(paths).size).toBe(paths.length);
  const xml = readFileSync('dist/sitemap.xml', 'utf8');
  expect(xml).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
  for (const [, url, links] of xml.matchAll(/<url><loc>([^<]+)<\/loc>(.*?)<\/url>/g)) {
    const path = polish(new URL(url).pathname);
    for (const [code, target] of [['pl', path], ['en', english(path)], ['x-default', path]]) {
      expect(links).toContain(`<xhtml:link rel="alternate" hreflang="${code}" href="${SITE}${target}" />`);
    }
  }
});

test('blog is absent and noindex until there is a published post', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#mobile-menu')).toBeAttached();
  const links = page.locator('a[href="/blog"]');
  if (!posts.length) {
    await expect(links).toHaveCount(0);
    for (const path of ['/blog', '/blog/one-day-shoot']) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(404);
      const html = await res!.text();
      expect(html).toContain('<meta name="robots" content="noindex, follow" />');
      expect(html).not.toContain('rel="canonical"');
      await expect(page.locator('#mobile-menu')).toBeAttached();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(published.copy.PL.notFound.title);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
      await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
    }
    return;
  }
  await links.first().click();
  await expect(page).toHaveURL('/blog');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Blog');
  for (const post of posts) await expect(page.locator('main a[href="' + post + '"]')).toBeAttached();
});

test('public pages contain no prototype copy or missing media placeholders', async ({ page }) => {
  test.slow();
  const sample = /Body copy comes from the CMS|The client needed recurring content for recruitment|A hero film, nine vertical cutdowns|Wide on-set still|Vimeo \/ YouTube embed|Gallery photo|Post cover image/i;
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('#mobile-menu')).toBeAttached();
    await expect(page.locator('main'), path).not.toContainText(sample);
    await expect(page.locator('main [class*="_placeholder_"]'), path).toHaveCount(0);
  }
});

test('robots.txt allows crawling and points at the sitemap', async ({ request }) => {
  const body = await (await request.get('/robots.txt')).text();
  expect(body).toContain('Allow: /');
  expect(body).not.toMatch(/Disallow:\s*\/\s*$/m);
  expect(body).toContain(`Sitemap: ${SITE}/sitemap.xml`);
});

test('every route ships its own head in the initial HTML (no JS needed)', async ({ request }) => {
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  for (const path of paths) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    const html = await res.text();
    expect(html.includes('\0') || html.includes('\uFFFD'), path + ' contains damaged text').toBe(false);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    expect(title, path).toBeTruthy();
    expect(description, path).toBeTruthy();
    const en = isEnglish(path);
    const lang = en ? 'en' : 'pl';
    // Project names can be the same in both languages, so check uniqueness within each.
    titles.add(lang + title);
    descriptions.add(lang + description);
    expect(html).toContain(`<html lang="${lang}"`);
    expect(html).toContain(`<meta property="og:locale" content="${en ? 'en_GB' : 'pl_PL'}" />`);
    const plPath = polish(path);
    if (plPath === '/') expect(title).toBe(published.copy[en ? 'EN' : 'PL'].meta.home.replaceAll('&', '&amp;'));
    for (const [code, target] of [['pl', plPath], ['en', english(plPath)], ['x-default', plPath]]) {
      expect(html).toContain(`<link rel="alternate" hreflang="${code}" href="${SITE}${target}" />`);
    }
    expect(html).toContain(`<link rel="canonical" href="${SITE}${path}" />`);
    expect(html).toContain(`<meta property="og:url" content="${SITE}${path}" />`);
    expect(html).toContain(`"@id":"${SITE}/#organization"`);
    expect(html).toContain('<meta name="robots" content="index, follow" />');
    expect(html).toMatch(/<meta property="og:image" content="https:\/\//);
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([^<]+)<\/script>/)?.[1];
    const graph = JSON.parse(ld!)['@graph'] as { '@type': string }[];
    expect(graph.some((n) => n['@type'] === 'Organization'), path).toBe(true);
    const article = plPath.startsWith('/blog/');
    const node = graph.find((n) => n['@type'] === (article ? 'BlogPosting' : 'WebPage'));
    expect(node, path).toMatchObject({ url: SITE + path, ...(article ? {} : { inLanguage: lang }) });
  }
  expect(titles.size).toBe(paths.length);
  expect(descriptions.size).toBe(paths.length);
});

test('page content is in the initial HTML, readable without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  const project = published.projects.find((p) => p.pl?.context) ?? published.projects[0];
  for (const lang of ['PL', 'EN'] as const) {
    const local = (path: string) => lang === 'EN' ? english(path) : path;
    const t = published.copy[lang];
    const translation = lang === 'PL' && project.pl ? project.pl : project;
    const cases: [string, string, string][] = [
      ['/', t.hero.title.join(' '), t.hero.sub],
      ['/work', t.work.title, translation.title || project.title],
      ['/work/' + project.slug, project.client + ' ' + (translation.title || project.title), translation.context || project.context],
      ['/team', t.team.title, published.team[lang][0].bio],
      ['/contact', t.contact.title, published.site.email],
      ['/privacy', t.privacy.title, t.privacy.updated],
    ];
    for (const [path, h1, text] of cases) {
      await page.goto(local(path));
      await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(h1);
      await expect(page.locator('main'), path).toContainText(text);
      if (path.startsWith('/work/')) await expect(page.locator('main h1 + p')).toContainText(text);
    }
    for (const path of posts) {
      await page.goto(local(path));
      await expect(page.locator('article h1')).toHaveText(/\S/);
      await expect(page.locator('article [class*="_rich_"] > *').first()).toBeAttached();
    }
    await page.goto(local('/'));
    for (const href of ['/work', '/team', '/contact', '/work/' + published.featured[0], ...(posts.length ? ['/blog'] : [])]) {
      await expect(page.locator(`a[href="${local(href)}"]`).first(), href).toBeAttached();
    }
  }
  await page.close();
});

test('client navigation updates localized metadata and keeps Studio previews out of search', async ({ page }) => {
  await page.goto('/work');
  await expect(page.locator('#mobile-menu')).toBeAttached();
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page).toHaveURL('/en/work');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', SITE + '/en/work');
  await expect(page.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_GB');
  await expect(page.locator('link[hreflang="pl"]')).toHaveAttribute('href', SITE + '/work');
  await page.goto('/en/work?keikenPreview=1');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('link[rel="canonical"],link[hreflang]')).toHaveCount(0);
});

test('structured data matches visible content', async ({ request }) => {
  for (const path of paths) {
    const html = await (await request.get(path)).text();
    if (polish(path).startsWith('/work/')) expect(html, path).toContain('"@type":"CreativeWork"');
    if (posts.includes(polish(path))) {
      expect(html, path).toContain('"@type":"BlogPosting"');
      const date = html.match(/<time datetime="(\d{4}-\d{2}-\d{2})"/i)?.[1];
      expect(date, path).toBeTruthy();
      expect(html, path).toContain('"datePublished":"' + date + '"');
    }
    // No visible breadcrumb trail in the design, so no BreadcrumbList.
    expect(html, path).not.toContain('BreadcrumbList');
    // No placeholder image claimed as article/work imagery.
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json"[^>]*>([^<]+)<\/script>/)![1]);
    for (const node of ld['@graph']) {
      if (['BlogPosting', 'CreativeWork'].includes(node['@type'])) expect(String(node.image ?? ''), path).not.toContain('og.png');
    }
  }
});

test('internal links reach every page from its language homepage', async ({ page, request }) => {
  test.slow();
  const seen = new Set<string>();
  const queue = ['/', '/en'];
  while (queue.length) {
    const path = queue.shift()!;
    if (seen.has(path)) continue;
    seen.add(path);
    const res = await request.get(path);
    expect(res.status(), `link target ${path}`).toBe(200);
    await page.goto(path);
    const hrefs = await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    for (const href of hrefs) {
      const clean = new URL(href, 'http://x').pathname;
      if (!seen.has(clean) && !queue.includes(clean)) queue.push(clean);
    }
  }
  expect(paths.filter((p) => !seen.has(p)), 'orphans').toEqual([]);
});

test('headings never skip a level', async ({ page }) => {
  test.slow();
  for (const path of paths) {
    await page.goto(path);
    const levels = await page.locator('main :is(h1,h2,h3,h4,h5,h6)').evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
    expect(levels[0], path).toBe(1);
    levels.forEach((l, i) => i && expect(l, `${path} heading ${i}`).toBeLessThanOrEqual(levels[i - 1] + 1));
  }
});

test('alternate hostname redirects to the canonical host (generated .htaccess)', async () => {
  const htaccess = readFileSync('dist/.htaccess', 'utf8');
  expect(htaccess).not.toContain('@@CANONICAL_HOST@@');
  const host = new URL(SITE).hostname;
  const alternate = host.startsWith('www.') ? host.slice(4) : 'www.' + host;
  const condition = `RewriteCond %{HTTP_HOST} ^${alternate.replaceAll('.', '\\.')}$ [NC]`;
  expect(htaccess).toContain(condition + '\n  RewriteRule ^(.*?)/*$ https://' + host + '/$1 [R=301,L]');
  expect(htaccess.indexOf(condition)).toBeLessThan(htaccess.indexOf('RewriteCond %{HTTPS} !=on'));
});

test('unknown URLs return a real 404, noindex, with no canonical', async ({ request, page }) => {
  for (const path of ['/nope', '/work/nope', '/blog/nope/deeper', '/en/nope', '/en/work/nope']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    const html = await res.text();
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
    expect(html).not.toContain('rel="canonical"');
  }
  await page.goto('/work/nope');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(published.copy.PL.notFound.title);
  await page.goto('/en/work/nope');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(published.copy.EN.notFound.title);
  await expect(page.locator('link[hreflang]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
});

test('trailing slashes and .html addresses redirect to the clean URL', async ({ request }) => {
  const inner = posts[0] ?? '/work/porsche-creative-talks';
  for (const [from, to] of [['/work/', '/work'], ['/en/', '/en'], ['/en.html', '/en'], ['/en/work/', '/en/work'], ['/work.html', '/work'], ['/index.html', '/'], [inner + '/', inner]]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(301);
    expect(new URL(res.headers().location, 'http://x').pathname).toBe(to);
  }
});

test('every page has exactly one h1', async ({ page }) => {
  test.slow();
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('h1'), path).toHaveCount(1);
  }
});
