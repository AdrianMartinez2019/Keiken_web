import { expect, test } from '@playwright/test';
import { SITE, sitemapPaths, sitemapUrls } from './helpers';

const paths = sitemapPaths();
const posts = paths.filter((path) => path.startsWith('/blog/'));

test('sitemap lists every public route and nothing else', () => {
  expect(sitemapUrls()).toEqual(paths.map((path) => SITE + path));
  for (const p of ['/', '/work', '/team', '/contact', '/privacy']) expect(paths).toContain(p);
  const projects = paths.filter((p) => p.startsWith('/work/'));
  expect(projects).toHaveLength(15);
  expect(paths.includes('/blog')).toBe(posts.length > 0);
  expect(paths).toHaveLength(5 + projects.length + (posts.length ? 1 + posts.length : 0));
  expect(new Set(paths).size).toBe(paths.length);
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
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not found');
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
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    expect(title, path).toBeTruthy();
    expect(description, path).toBeTruthy();
    titles.add(title!);
    descriptions.add(description!);
    expect(html).toContain(`<link rel="canonical" href="${SITE}${path}" />`);
    expect(html).toContain(`<meta property="og:url" content="${SITE}${path}" />`);
    expect(html).toContain(`"@id":"${SITE}/#organization"`);
    expect(html).toContain('<meta name="robots" content="index, follow" />');
    expect(html).toMatch(/<meta property="og:image" content="https:\/\//);
    const ld = html.match(/<script type="application\/ld\+json"[^>]*>([^<]+)<\/script>/)?.[1];
    const graph = JSON.parse(ld!)['@graph'] as { '@type': string }[];
    expect(graph.some((n) => n['@type'] === 'Organization'), path).toBe(true);
  }
  expect(titles.size).toBe(paths.length);
  expect(descriptions.size).toBe(paths.length);
});

test('page content is in the initial HTML, readable without JavaScript', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  const cases: [string, string, string][] = [
    ['/', 'Video and photo production', 'Delivered in days, not weeks.'],
    ['/work', 'Work', 'Real Fame'],
    ['/work/porsche-creative-talks', 'Porsche Creative Talks', 'Creative Talks'],
    ['/team', 'Team', 'Every set needs a Maciek.'],
    ['/contact', "Let's talk", 'hello@keiken.pl'],
  ];
  for (const [path, h1, text] of cases) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }), path).toHaveText(h1);
    await expect(page.locator('main'), path).toContainText(text);
    if (path.startsWith('/work/')) await expect(page.locator('main h1 + p')).toContainText(text);
  }
  for (const path of posts) {
    await page.goto(path);
    await expect(page.locator('article h1')).toHaveText(/\S/);
    await expect(page.locator('article [class*="_rich_"] > *').first()).toBeAttached();
  }
  // Internal links are real <a href> elements, crawlable without JS.
  await page.goto('/');
  for (const href of ['/work', '/team', '/contact', '/work/burger-king-real-fame', ...(posts.length ? ['/blog'] : [])]) {
    await expect(page.locator(`a[href="${href}"]`).first(), href).toBeAttached();
  }
  await page.close();
});

test('structured data matches visible content', async ({ request }) => {
  for (const path of paths) {
    const html = await (await request.get(path)).text();
    if (path.startsWith('/work/')) expect(html, path).toContain('"@type":"CreativeWork"');
    if (posts.includes(path)) {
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

test('internal links: everything is reachable from / and nothing is broken', async ({ page, request }) => {
  const seen = new Set<string>();
  const queue = ['/'];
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
  for (const path of paths) {
    await page.goto(path);
    const levels = await page.locator('main :is(h1,h2,h3,h4,h5,h6)').evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
    expect(levels[0], path).toBe(1);
    levels.forEach((l, i) => i && expect(l, `${path} heading ${i}`).toBeLessThanOrEqual(levels[i - 1] + 1));
  }
});

test('alternate hostname redirects to the canonical host (generated .htaccess)', async () => {
  const { readFileSync } = await import('node:fs');
  const htaccess = readFileSync('dist/.htaccess', 'utf8');
  expect(htaccess).not.toContain('@@CANONICAL_HOST@@');
  const host = new URL(SITE).hostname;
  const alternate = host.startsWith('www.') ? host.slice(4) : 'www.' + host;
  const condition = `RewriteCond %{HTTP_HOST} ^${alternate.replaceAll('.', '\\.')}$ [NC]`;
  expect(htaccess).toContain(condition + '\n  RewriteRule ^(.*?)/*$ https://' + host + '/$1 [R=301,L]');
  expect(htaccess.indexOf(condition)).toBeLessThan(htaccess.indexOf('RewriteCond %{HTTPS} !=on'));
});

test('unknown URLs return a real 404, noindex, with no canonical', async ({ request, page }) => {
  for (const path of ['/nope', '/work/nope', '/blog/nope/deeper']) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    const html = await res.text();
    expect(html).toContain('<meta name="robots" content="noindex, follow" />');
    expect(html).not.toContain('rel="canonical"');
  }
  await page.goto('/work/nope');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Not found');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, follow');
});

test('trailing slashes and .html addresses redirect to the clean URL', async ({ request }) => {
  const inner = posts[0] ?? '/work/porsche-creative-talks';
  for (const [from, to] of [['/work/', '/work'], ['/work.html', '/work'], ['/index.html', '/'], [inner + '/', inner]]) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status(), from).toBe(301);
    expect(new URL(res.headers().location, 'http://x').pathname).toBe(to);
  }
});

test('every page has exactly one h1', async ({ page }) => {
  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('h1'), path).toHaveCount(1);
  }
});
