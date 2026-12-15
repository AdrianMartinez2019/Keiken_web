import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Website } from '../src/editorial';

// Exercise a long gallery via Studio's tab-local draft, without editing any files.
test('a collapsed gallery opens the entire collection and returns focus on close', async ({ page }) => {
  const draft: Website = JSON.parse(readFileSync('content/website.json', 'utf8'));
  const project = draft.projects[0];
  const photos = draft.projects.flatMap(item => item.gallery).slice(0, 14);
  project.gallery = photos;
  await page.addInitScript(data => sessionStorage.setItem('keiken.editor.preview', JSON.stringify(data)), draft);
  await page.goto(`/work/${project.slug}?keikenPreview=1&lang=en`);

  const thumbnails = page.locator('main button[aria-haspopup="dialog"]');
  const showAll = page.getByRole('button', { name: 'Show all 14 photos' });
  await expect(showAll).toBeVisible();
  await expect(thumbnails).toHaveCount(9);
  const first = thumbnails.first();
  await first.focus();
  await page.keyboard.press('Enter');
  const viewer = page.getByRole('dialog');
  await expect(viewer.getByRole('button', { name: 'Close' })).toBeFocused();
  await expect(page.locator('html')).toHaveCSS('overflow', 'hidden');
  await page.keyboard.press('ArrowLeft');
  await expect(viewer.getByRole('status')).toContainText('14 / 14');
  await expect(viewer.locator('img')).toHaveAttribute('src', photos[13].src!);
  await viewer.getByRole('button', { name: 'Next photo' }).click();
  await expect(viewer.getByRole('status')).toContainText('1 / 14');
  await page.keyboard.press('ArrowRight');
  await expect(viewer.locator('img')).toHaveAttribute('src', photos[1].src!);
  await viewer.getByRole('button', { name: 'Previous photo' }).click();
  await expect(viewer.getByRole('status')).toContainText(photos[0].alt);
  await page.keyboard.press('Escape');
  await expect(viewer).toHaveCount(0);
  await expect(first).toBeFocused();
  await expect(page.locator('html')).not.toHaveCSS('overflow', 'hidden');

  await showAll.click();
  await expect(thumbnails).toHaveCount(14);
  await expect(thumbnails.nth(9)).toBeFocused();
  await expect(thumbnails.last().locator('img')).toHaveAttribute('loading', 'lazy');
  await thumbnails.last().click();
  await expect(viewer.getByRole('status')).toContainText('14 / 14');
  await viewer.getByRole('button', { name: 'Close' }).click();
  await expect(thumbnails.last()).toBeFocused();
});

test.describe('mobile gallery', () => {
  test.use({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true });

  test('Polish captions follow the photo on swipe and controls fit the screen', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('keiken.lang', 'PL'));
    await page.goto('/work/stock-spirits-portraits');
    const photos = page.getByRole('button', { name: /^Powiększ zdjęcie/ });
    const secondCaption = await photos.nth(1).locator('img').getAttribute('alt');
    await photos.first().tap();
    const viewer = page.getByRole('dialog');
    const image = viewer.locator('img');
    await expect(image).toBeVisible();
    await image.evaluate(target => {
      const point = (clientX: number) => new Touch({ identifier: 1, target, clientX, clientY: 300 });
      const start = [point(300)];
      target.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, touches: start, targetTouches: start, changedTouches: start }));
      target.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [point(60)] }));
    });
    await expect(viewer.getByRole('status')).toContainText('2 /');
    await expect(viewer.getByRole('status')).toContainText(secondCaption!);
    await expect(image).toHaveAttribute('alt', secondCaption!);
    await expect(viewer.getByRole('button', { name: 'Następne zdjęcie' })).toBeInViewport({ ratio: 1 });
    expect(await viewer.evaluate(el => el.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await viewer.getByRole('button', { name: 'Zamknij' }).tap();
    await expect(photos.first()).toBeFocused();
  });
});
