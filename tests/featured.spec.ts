import { expect, test } from '@playwright/test';

// The scrolling logo strip also links to case studies, independently of the card selection.
import { readFileSync } from 'node:fs';
import type { Website } from '../src/editorial';

const content: Website = JSON.parse(readFileSync('content/website.json', 'utf8'));
const cards = content.featured.map(slug => content.projects.find(p => p.slug === slug)!);

test('homepage features only the six selected projects and still links to the full portfolio', async ({ page }) => {
  await page.goto('/en');
  const featured = page.locator('main a[href*="/work/"]:has(h3)');
  await expect(featured.locator('h3')).toHaveText(cards.map(p => p.client));
  // Studio can put any project in the three tiles between the lead and the rail.
  const checkTiles = async (polish: boolean) => {
    const prefix = polish ? '' : '/en';
    for (const [index, { slug }] of cards.entries()) {
      await expect(featured.nth(index)).toHaveAttribute('href', prefix + '/work/' + slug);
    }
    for (const [i, project] of cards.slice(1, 4).entries()) {
      const title = (polish && project.pl.title) || project.title;
      const meta = polish ? project.pl.meta ?? project.meta : project.meta;
      await expect(featured.nth(i + 1)).toContainText(title + (meta?.trim() ? ' · ' + meta : ''));
    }
  };
  await checkTiles(false);
  await page.getByRole('button', { name: 'PL', exact: true }).click();
  await checkTiles(true);
  await page.getByRole('link', { name: `Wszystkie projekty (${content.projects.length}) →` }).click();
  await expect(page).toHaveURL('/work');
  await expect(page.locator('main ul[class*=workGrid] > li')).toHaveCount(content.projects.length);
  await expect(page.locator('main ul[class*=workGrid] > li h2')).toHaveText(content.projects.map(p => p.client));
});

test('the two rail cards fit on desktop and can be stepped through at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/en');
  await expect(page.locator('#mobile-menu')).toBeAttached();
  const rail = page.getByRole('region', { name: 'More projects' });
  await expect(rail.locator('[data-rail-card] h3')).toHaveText(cards.slice(4).map(p => p.client));
  await expect(rail.locator('button:visible')).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 812 });
  const next = rail.getByRole('button', { name: 'Next projects' });
  const prev = rail.getByRole('button', { name: 'Previous projects' });
  await expect(prev).toBeDisabled();
  await next.click();
  await expect(prev).toBeEnabled();
  await next.click();
  await expect(next).toBeDisabled();
  await prev.click();
  await expect(next).toBeEnabled();
  await rail.locator('[data-rail-card]').last().click();
  await expect(page).toHaveURL('/en/work/' + cards[5].slug);
  await expect(page.locator('main h1')).toContainText(cards[5].client);
});

test.describe('More projects on touchscreens', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('two quick taps advance two stops during smooth scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/en');
    const rail = page.getByRole('region', { name: 'More projects' });
    const next = rail.getByRole('button', { name: 'Next projects' });
    const prev = rail.getByRole('button', { name: 'Previous projects' });
    await expect(next).toBeEnabled();
    await next.tap();
    await next.tap();
    await expect(next).toBeDisabled();
    await prev.tap();
    await prev.tap();
    await expect(prev).toBeDisabled();
  });

  for (const [width, language] of [[375, 'EN'], [320, 'PL']] as const) {
    test(`arrows work in both directions and after rotation at ${width}px in ${language}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(language === 'EN' ? '/en' : '/');
      const labels = content.copy[language].rail;
      const rail = page.getByRole('region', { name: labels.title });
      const next = rail.getByRole('button', { name: labels.next });
      const prev = rail.getByRole('button', { name: labels.prev });
      await expect(next).toBeEnabled();
      await expect(prev).toBeDisabled();
      for (const arrow of [prev, next]) {
        await expect(arrow).toBeVisible();
        await expect(arrow).toHaveCSS('width', '44px');
        await expect(arrow).toHaveCSS('height', '44px');
      }
      await expect(rail.locator('h2').evaluate(title => {
        const text = title.getBoundingClientRect();
        const arrow = title.parentElement!.querySelector('button')!.getBoundingClientRect();
        return text.right <= arrow.left && text.top < arrow.bottom && text.bottom > arrow.top;
      })).resolves.toBe(true);
      await next.tap();
      await expect(prev).toBeEnabled();
      await next.tap();
      await expect(next).toBeDisabled();
      await prev.tap();
      await expect(next).toBeEnabled();
      await prev.tap();
      await expect(prev).toBeDisabled();

      await page.setViewportSize({ width: 812, height: width });
      await expect(rail.locator('button:visible')).toHaveCount(0);
      await page.setViewportSize({ width, height: 812 });
      await expect(next).toBeVisible();
      await next.tap();
      await expect(prev).toBeEnabled();
    });
  }
});
