import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { offlineFilms, published, sitemapPaths } from './helpers';

// The big project numbers (02, 03…) use mix-blend-mode: difference with white, so they invert
// whatever is beneath (≈13:1 on the light placeholder, light on dark images). axe can't evaluate
// blend modes and reads them as white-on-light, so they're excluded from its scan.
const axe = (page: Page) =>
  new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).exclude('[class*="_num_"]');

const firstPost = sitemapPaths().find((path) => path.startsWith('/blog/'));
const PUBLIC_PAGES = [
  '/', '/work', '/work/porsche-creative-talks', '/work/burger-king-real-fame', '/team', '/privacy',
  ...(firstPost ? ['/blog', firstPost] : []), '/contact',
];
const KEY_PAGES = [...PUBLIC_PAGES, ...PUBLIC_PAGES.map(path => path === '/' ? '/en' : '/en' + path), '/nope'];

test('axe: no WCAG 2.2 AA violations', async ({ page }) => {
  test.setTimeout(120_000); // loops over many pages
  for (const path of [...new Set([...KEY_PAGES, ...sitemapPaths()])]) {
    await page.goto(path);
    await expect(page.locator('main h1')).toBeVisible();
    const { violations } = await axe(page).analyze();
    expect(violations.map((v) => `${path} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  }
});

test('axe on phones (touch targets, reflow) finds no violations', async ({ browser }) => {
  test.setTimeout(120_000); // loops over many pages
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const path of KEY_PAGES) {
    await page.goto(path);
    const { violations } = await axe(page).analyze();
    expect(violations.map((v) => `${path} ${v.id}`)).toEqual([]);
  }
  await ctx.close();
});

test('landscape phone: hero headline and CTAs fit above the fold', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/');
  const cta = await page.locator('main a[href="/contact"]').first().boundingBox();
  const h1 = await page.locator('h1').boundingBox();
  expect(cta!.y + cta!.height, 'CTA bottom above the 46px dock').toBeLessThanOrEqual(390 - 46);
  expect(h1!.y).toBeGreaterThan(0);
});

const WIDTHS = [320, 360, 375, 390, 414, 480, 540, 640, 768, 820, 912, 1024, 1280, 1366, 1440, 1536, 1600, 1920, 2560, 3440];

test('no horizontal overflow from 320px to 3440px', async ({ page }) => {
  test.setTimeout(240_000); // Exercise each width with Polish and English text.
  const problems: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: width < 800 ? 812 : 900 });
    for (const path of KEY_PAGES) {
      await page.goto(path);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (over > 0) problems.push(`${width}px ${path}: +${over}px`);
    }
  }
  expect(problems).toEqual([]);
});

test('landscape phone gets the native-scroll rail, not the pinned one', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/en');
  const rail = page.getByRole('region', { name: 'More projects' });
  await expect(rail).toHaveCSS('height', /px/);
  const sticky = await rail.locator('> div').evaluate((el) => getComputedStyle(el).position);
  expect(sticky).toBe('static');
});

// Motion tests run with motion allowed (the suite default is reduced motion).
test.describe('motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => offlineFilms(page));

  test('every animation in use has a matching @keyframes (CSS Modules scope names)', async ({ page }) => {
    const missing: string[] = [];
    for (const path of ['/', '/work', '/contact']) {
      await page.goto(path, { waitUntil: 'load' });
      missing.push(
        ...(await page.evaluate(() => {
          const defined = new Set<string>();
          const walk = (rules: CSSRuleList) => {
            for (const r of Array.from(rules)) {
              if (r instanceof CSSKeyframesRule) defined.add(r.name);
              else if ('cssRules' in r) walk((r as CSSGroupingRule).cssRules);
            }
          };
          for (const sheet of Array.from(document.styleSheets)) walk(sheet.cssRules);
          const used = new Set<string>();
          for (const el of Array.from(document.querySelectorAll('*'))) {
            getComputedStyle(el)
              .animationName.split(',')
              .map((n) => n.trim())
              .filter((n) => n && n !== 'none')
              .forEach((n) => used.add(n));
          }
          return [...used].filter((n) => !defined.has(n));
        })).map((n) => `${path}: ${n}`),
      );
    }
    expect(missing).toEqual([]);
  });

  test('marquees actually move', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const read = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('ul[class*="marqueeTrack"], span[class*="talkTrack"]')].map(
          (el) => new DOMMatrix(getComputedStyle(el).transform).m41,
        ),
      );
    const a = await read();
    await page.waitForTimeout(600);
    const b = await read();
    expect(a.length).toBe(2);
    a.forEach((x, i) => expect(b[i], `marquee ${i}`).toBeLessThan(x));
  });

  test('smooth scroll: wheel input glides over many frames (Lenis)', async ({ page }) => {
    await page.goto('/en', { waitUntil: 'load' });
    await page.waitForTimeout(2800); // intro
    await expect(page.locator('html')).toHaveClass(/lenis/);
    await page.mouse.move(700, 400);
    // Sample scrollY every animation frame after a single wheel notch.
    const samples = await page.evaluate(async () => {
      const out: number[] = [];
      window.dispatchEvent(new WheelEvent('wheel', { deltaY: 500, bubbles: true, cancelable: true }));
      for (let i = 0; i < 40; i++) {
        await new Promise((r) => requestAnimationFrame(r));
        out.push(Math.round(window.scrollY));
      }
      return out;
    });
    const distinct = new Set(samples.filter((y) => y > 0 && y < samples[samples.length - 1]));
    expect(samples[samples.length - 1], 'it scrolled').toBeGreaterThan(300);
    expect(distinct.size, `eased through intermediate positions: ${samples.join(',')}`).toBeGreaterThan(8);
    // Monotonic: no jitter / back-and-forth.
    samples.forEach((y, i) => i && expect(y).toBeGreaterThanOrEqual(samples[i - 1]));
  });

  test('smooth scroll: timeline-dock jumps glide; open mobile menu locks the page', async ({ page }) => {
    await page.goto('/en', { waitUntil: 'load' });
    await page.waitForTimeout(2800);
    const lanes = page.getByRole('button', { name: /^Jump to:/ });
    await lanes.nth(4).click();
    const mid = await page.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 120));
      return window.scrollY;
    });
    await page.waitForTimeout(1800);
    const end = await page.evaluate(() => window.scrollY);
    expect(mid, 'still travelling shortly after the click').toBeGreaterThan(0);
    expect(mid).toBeLessThan(end);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.getByRole('button', { name: 'Menu' }).click();
    await page.mouse.move(180, 400);
    await page.mouse.wheel(0, 800);
    await page.waitForTimeout(800);
    expect(await page.evaluate(() => window.scrollY), 'background does not scroll under the menu').toBe(0);
  });

  test('mobile menu animates open and closed and stays accessible', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/', { waitUntil: 'load' });
    const menu = page.locator('#mobile-menu');
    await expect(menu).toBeHidden();
    await page.getByRole('button', { name: 'Menu' }).click();
    await expect(menu).toBeVisible();
    await expect(page.locator('#mobile-menu a').first()).toBeFocused();
    // Links finish their mask reveal (transform back to none).
    await expect(page.locator('#mobile-menu a span').last()).toHaveCSS('transform', 'none', { timeout: 3000 });
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
  });
});

test('cinematic hero: effects wait for the aperture; nothing animates under reduced motion', async ({ browser }) => {
  const motion = await browser.newPage({ reducedMotion: 'no-preference' });
  await offlineFilms(motion);
  await motion.goto('/');
  // Under the intro overlay: no filters or loops yet (keeps them out of the first paint).
  await expect(motion.locator('[class*="heroGrain"]')).toHaveCSS('display', 'none');
  await expect(motion.locator('section').first()).toHaveAttribute('data-fx', 'on', { timeout: 4000 });
  await expect(motion.locator('[class*="heroMarkSpin"]')).not.toHaveCSS('animation-name', 'none');
  // Grain must overscan the whole frame on both sides (no seam at the edges).
  const [grain, hero] = await Promise.all([
    motion.locator('[class*="heroGrain"]').boundingBox(),
    motion.locator('section').first().boundingBox(),
  ]);
  expect(grain!.x).toBeLessThan(hero!.x);
  expect(grain!.x + grain!.width).toBeGreaterThan(hero!.x + hero!.width);
  await motion.close();

  const still = await browser.newPage({ reducedMotion: 'reduce' });
  await still.goto('/');
  await expect(still.locator('section').first()).toHaveAttribute('data-fx', 'on');
  for (const sel of ['heroMarkSpin', 'heroPush', 'heroGrain']) {
    await expect(still.locator(`[class*="${sel}"]`), sel).toHaveCSS('animation-name', 'none');
  }
  await expect(still.locator('[class*="heroBarTop"]')).toHaveCSS('transform', 'matrix(1, 0, 0, 0, 0, 0)');
  // Reduced motion: native scrolling, no smoothing layer.
  await expect(still.locator('html')).not.toHaveClass(/lenis/);
  await still.close();
});

test('client logos: mono + colour versions all load; names for screen readers only once', async ({ page }) => {
  await page.goto('/en', { waitUntil: 'load' });
  const strip = page.getByRole('region', { name: 'Clients' });
  const read = (sel: string) =>
    strip.locator(sel).evaluateAll((imgs) =>
      imgs.map((i) => ({ alt: (i as HTMLImageElement).alt, ok: (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0 })),
    );
  const mono = await read('img[class*="clientMono"]');
  const color = await read('img[class*="clientColor"]');
  const names = published.clients.map(client => client.name);
  const sets = 6; // Repeated copies keep the loop seamless.
  expect(mono).toHaveLength(sets * names.length);
  expect(color).toHaveLength(sets * names.length);
  expect([...mono, ...color].every((l) => l.ok), 'every logo decoded').toBe(true);
  expect(mono.slice(0, names.length).map((l) => l.alt)).toEqual(names);
  expect(mono.slice(names.length).every((l) => l.alt === ''), 'loop duplicates are decorative').toBe(true);
  expect(color.every((l) => l.alt === ''), 'colour layers are decorative').toBe(true);
  await expect(strip.getByRole('img')).toHaveCount(names.length);

  // Studio can add and reorder logos without changing the list of case studies.
  let linked = 0;
  for (const [i, name] of names.entries()) {
    const matches = published.projects.filter(p => p.client === name);
    const link = strip.locator('li').nth(i).locator('a');
    if (!matches.length) {
      await expect(link).toHaveCount(0);
      continue;
    }
    linked++;
    await expect(link).toHaveAttribute('href', matches.length === 1 ? '/en/work/' + matches[0].slug : /^\/en\/work\?client=.+/);
    expect(await link.getAttribute('tabindex')).toBeNull();
  }
  const links = strip.locator('a');
  await expect(links).toHaveCount(sets * linked);
  expect(await links.evaluateAll((items, count) => items.slice(count).every(a => a.getAttribute('tabindex') === '-1'), linked)).toBe(true);
});

test('client logos: hover crossfades to the original colours', async ({ browser }) => {
  const page = await browser.newPage({ reducedMotion: 'no-preference' });
  await offlineFilms(page);
  await page.goto('/en', { waitUntil: 'load' });
  const strip = page.locator('section[aria-label="Clients"]');
  const item = strip.locator('li').nth(2);
  await expect(item.locator('img[class*="clientColor"]')).toHaveCSS('opacity', '0');
  // Like a user: pointer onto the strip first (which pauses the loop), then onto the logo.
  await strip.scrollIntoViewIfNeeded();
  const sb = (await strip.boundingBox())!;
  await page.mouse.move(sb.x + 5, sb.y + sb.height / 2);
  // Hover glides the loop to a stop (playback rate eased to 0), rather than freezing it.
  const rate = () => strip.locator('ul').evaluate((ul) => ul.getAnimations()[0]?.playbackRate ?? -1);
  await expect.poll(rate).toBe(0);
  await item.hover();
  await expect(item.locator('img[class*="clientColor"]')).toHaveCSS('opacity', '1');
  await expect(item.locator('img[class*="clientMono"]')).toHaveCSS('opacity', '0');
  await page.close();
});

test('a client with a single project links directly to its case study', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('region', { name: 'Clients' }).getByRole('link', { name: 'AmRest' }).click();
  await expect(page).toHaveURL('/en/work/amrest-house-of-iconic-brands');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('AmRest');
});

test('direct client filter shows only matching projects and can be cleared', async ({ page }) => {
  await page.goto('/en/work?client=amrest');
  await expect(page).toHaveURL('/en/work?client=amrest');
  await expect(page.locator('main ul[class*=workGrid] > li')).toHaveCount(1);
  await expect(page.locator('main ul[class*=workGrid] > li h2')).toHaveText(['AmRest']);
  const chip = page.getByRole('button', { name: /remove filter: AmRest/ });
  await expect(chip).toHaveAttribute('aria-pressed', 'true');
  await chip.click();
  await expect(page).toHaveURL('/en/work');
  await expect(page.locator('main ul[class*=workGrid] > li')).toHaveCount(published.projects.length);
});

test.describe('hero showreel', () => {
  const video = (page: Page) =>
    page.evaluate(() => {
      const v = document.querySelector('section video') as HTMLVideoElement;
      return { src: v.currentSrc, paused: v.paused, t: v.currentTime };
    });

  for (const [label, viewport] of [
    ['desktop', { width: 1440, height: 900 }],
    ['phone', { width: 390, height: 844 }],
  ] as const) {
    test(`plays the right cut on ${label} and pauses off-screen`, async ({ browser }) => {
      const page = await browser.newPage({ viewport, reducedMotion: 'no-preference' });
      await offlineFilms(page);
      await page.goto('/');
      const expected = await page.evaluate(({ src, videoSources }) => {
        const probe = document.createElement('video');
        const source = videoSources?.find(s => (!s.media || matchMedia(s.media).matches) && probe.canPlayType(s.type));
        return new URL(source?.src ?? src!, location.origin).href;
      }, published.hero);
      await expect.poll(async () => (await video(page)).t, { timeout: 8000 }).toBeGreaterThan(0.5);
      expect((await video(page)).src).toBe(expected);
      await page.evaluate(() => window.scrollTo(0, 3000));
      await expect.poll(async () => (await video(page)).paused).toBe(true);
      await page.close();
    });
  }

  test('poster is preloaded; reduced motion downloads no video at all', async ({ browser, request }) => {
    const html = await (await request.get('/')).text();
    const { poster, posterSources } = published.hero;
    for (const src of [poster, ...(posterSources ?? []).map(s => s.srcSet)]) {
      expect(html).toContain(`<link rel="preload" as="image" href="${src}"`);
    }
    const page = await browser.newPage({ reducedMotion: 'reduce' });
    const media: string[] = [];
    page.on('request', (r) => r.resourceType() === 'media' && media.push(r.url()));
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    expect(media).toEqual([]);
    expect((await video(page)).paused).toBe(true);
    await page.close();
  });
});

test('build output leaks nothing', async ({ request }) => {
  for (const path of ['/.htaccess', '/src/main.tsx', '/package.json', '/.env']) {
    expect([403, 404], path).toContain((await request.get(path)).status());
  }
  const res = await request.get('/work');
  expect(res.headers()['content-security-policy']).toContain("default-src 'self'");
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
});

test.describe('client logo loop', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => offlineFilms(page));

  for (const width of [1440, 2560, 3440]) {
    test(`has no gap at ${width}px: each half of the track is wider than the screen`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/en', { waitUntil: 'load' });
      const { half, vw } = await page.locator('section[aria-label="Clients"] ul').evaluate((ul) => ({
        half: ul.scrollWidth / 2,
        vw: window.innerWidth,
      }));
      expect(half).toBeGreaterThan(vw);
    });
  }

  test('speed eases back to full after the pointer leaves', async ({ page }) => {
    await page.goto('/en', { waitUntil: 'load' });
    const strip = page.locator('section[aria-label="Clients"]');
    await strip.scrollIntoViewIfNeeded();
    const box = (await strip.boundingBox())!;
    const rate = () => strip.locator('ul').evaluate((ul) => ul.getAnimations()[0]?.playbackRate ?? -1);
    await page.mouse.move(box.x + 10, box.y + box.height / 2);
    await expect.poll(rate).toBe(0);
    await page.mouse.move(box.x + 10, box.y + box.height + 200);
    const mid = await rate();
    expect(mid).toBeGreaterThanOrEqual(0);
    await expect.poll(rate).toBe(1);
  });
});

test.describe('team aperture portraits', () => {
  test('both layers load and the aperture clip has the six blades', async ({ page }) => {
    await page.goto('/en/team');
    const cards = page.locator('main li [data-cursor="media"]');
    await expect(cards).toHaveCount(4);
    for (const layer of ['[data-inner]', '[data-cut]']) {
      await expect.poll(() => cards.locator(layer).evaluateAll((imgs) => imgs.every((i) => (i as HTMLImageElement).naturalWidth > 0))).toBe(true);
    }
    const blades = await page.locator('clipPath[id^="km-aperture-"]').first().evaluate((c) => {
      const paths = [...c.querySelectorAll('path')];
      return { count: paths.length, onlyPaths: c.children.length === paths.length, area: paths[0].getBBox().width };
    });
    expect(blades).toEqual({ count: 6, onlyPaths: true, area: expect.any(Number) });
    expect(blades.area).toBeGreaterThan(0);
    await expect(page.getByRole('img', { name: 'Portrait of Adrian Martinez' })).toBeVisible();
  });
});

test.describe('shutter backdrop', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(({ page }) => offlineFilms(page));
  const shutter = 'svg[class*="shutter"]';

  test('inner pages only, and the blades move with scroll', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator(shutter)).toHaveCount(0);
    await page.goto('/work', { waitUntil: 'load' });
    const blade = page.locator(`${shutter} path`).first();
    const before = await blade.getAttribute('transform');
    await page.mouse.wheel(0, 500);
    await expect.poll(() => blade.getAttribute('transform')).not.toBe(before);
    // Visible: nothing paints a page background over it.
    await expect(page.locator(shutter)).toBeVisible();
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgba(0, 0, 0, 0)');
  });
});
