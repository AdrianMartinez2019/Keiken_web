import { expect, test } from '@playwright/test';

// The scrolling logo strip also links to case studies, independently of the card selection.
import { readFileSync } from 'node:fs';
import type { Website } from '../src/editorial';

const content: Website = JSON.parse(readFileSync('content/website.json', 'utf8'));
const cards = content.featured.map(slug => [content.projects.find(p => p.slug === slug)!.client, slug]);

test('homepage features only the six selected projects and still links to the full portfolio', async ({ page }) => {
  await page.goto('/');
  const featured = page.locator('main a[href^="/work/"]:has(h3)');
  await expect(featured.locator('h3')).toHaveText(cards.map(([client]) => client));
  for (const [index, [, slug]] of cards.entries()) {
    await expect(featured.nth(index)).toHaveAttribute('href', '/work/' + slug);
  }
  await expect(featured.nth(3)).toContainText('Product Films · Live action and AI');
  await page.getByRole('button', { name: 'PL', exact: true }).click();
  await expect(featured.nth(3)).toContainText('Filmy produktowe · Zdjęcia filmowe i AI');
  await page.getByRole('link', { name: 'Wszystkie projekty (15) →' }).click();
  await expect(page).toHaveURL('/work');
  await expect(page.locator('main ul[class*=workGrid] > li')).toHaveCount(15);
  await expect(page.locator('main ul[class*=workGrid] > li h2')).toHaveText(content.projects.map(p => p.client));
});

test('the two rail cards fit on desktop and can be stepped through at 375px', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page.locator('#mobile-menu')).toBeAttached();
  const rail = page.getByRole('region', { name: 'More projects' });
  await expect(rail.locator('[data-rail-card] h3')).toHaveText(cards.slice(4).map(([name]) => name));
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
  await expect(page).toHaveURL('/work/' + cards[5][1]);
  await expect(page.locator('main h1')).toContainText(cards[5][0]);
});
