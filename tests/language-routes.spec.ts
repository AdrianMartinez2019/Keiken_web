import { test, expect } from '@playwright/test';
import { published, SITE } from './helpers';

for (const [path, lang, prior] of [['/', 'PL', 'EN'], ['/en', 'EN', 'PL']] as const) {
  test(path + ' overrides stale browser preferences on fresh visits and after reload', async ({ page }) => {
    await page.addInitScript(value => localStorage.setItem('keiken.lang', value), prior);
    await page.goto(path);
    await expect(page.locator('#mobile-menu')).toBeAttached();
    const copy = published.copy[lang];
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(copy.hero.title.join(' '));
    await expect(page.locator('html')).toHaveAttribute('lang', lang.toLowerCase());
    await expect(page.locator('header a').first()).toHaveAttribute('href', path);
    await page.reload();
    await expect(page.locator('#mobile-menu')).toBeAttached();
    await expect(page.locator('html')).toHaveAttribute('lang', lang.toLowerCase());
  });
}

test('language navigation preserves the current URL details and supports browser history', async ({ page }) => {
  const suffix = '/work?type=employer-branding&utm_source=ig#main';
  const url = page.locator('link[rel="canonical"]');
  const toggle = (name: string) => page.getByRole('button', { name, exact: true }).click();
  await page.goto(suffix);
  await toggle('EN');
  await expect(page).toHaveURL('/en' + suffix);
  await expect(url).toHaveAttribute('href', SITE + '/en/work');
  await expect(page.locator('link[hreflang="pl"]')).toHaveAttribute('href', SITE + '/work');
  await expect(page.locator('main h1')).toHaveText(published.copy.EN.work.title);
  await expect(page.locator('main a[href^="/en/work/"]').first()).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(suffix);
  await expect(page.locator('main h1')).toHaveText(published.copy.PL.work.title);
  await page.goForward();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await toggle('PL');
  await expect(page).toHaveURL(suffix);
  await expect(url).toHaveAttribute('href', SITE + '/work');
});

test('Studio can still preview an English draft from a pre-existing preview link', async ({ page }) => {
  await page.goto('/?keikenPreview=1&lang=en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await page.getByRole('navigation', { name: 'Main' }).getByText('Work', { exact: true }).click();
  await expect(page).toHaveURL('/en/work?keikenPreview=1&lang=en');
  await page.getByRole('button', { name: 'PL', exact: true }).click();
  await expect(page).toHaveURL('/work?keikenPreview=1&lang=pl');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  await expect(page.locator('link[rel=canonical]')).toHaveCount(0);
});
