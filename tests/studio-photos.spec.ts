import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Website } from '../src/editorial';

test.describe('Project order', () => {
  test.use({ hasTouch: true });

  for (const width of [375, 1440]) {
    test(`Studio keeps the active project arrow visible at ${width}px`, async ({ page }) => {
      const content: Website = JSON.parse(readFileSync('content/website.json', 'utf8'));
      await page.route('**/api/editor**', route =>
        route.fulfill({ json: { mode: 'local', revision: 'order', content } }),
      );
      await page.setViewportSize({ width, height: 730 });
      await page.goto('/admin#projects');
      const cards = page.getByRole('article');
      const first = content.projects[0].client;
      const down = page.getByRole('button', { name: `Move ${first} down`, exact: true });
      const up = page.getByRole('button', { name: `Move ${first} up`, exact: true });
      await expect(up).toBeDisabled();
      await expect(down).toHaveCSS('height', '44px');
      for (let i = 1; i < content.projects.length; i++) {
        if (width === 375) await down.tap();
        else await down.click();
        await expect(cards.nth(i).locator('strong')).toHaveText(first);
        const active = i === content.projects.length - 1 ? up : down;
        await expect(active).toBeFocused();
        await expect(active).toBeInViewport({ ratio: 1 });
      }
      await expect(down).toBeDisabled();
      await page.keyboard.press('Enter');
      await expect(cards.nth(content.projects.length - 2).locator('strong')).toHaveText(first);
      await expect(up).toBeFocused();
    });
  }
});

test('Studio pages large galleries without separating a photo from either caption', async ({ page }) => {
  const data: Website = JSON.parse(readFileSync('content/website.json', 'utf8'));
  const project = data.projects.find(p => p.gallery.length > 1)!;
  project.client = 'Gallery fixture';
  const originals = project.gallery;
  project.gallery = Array.from({ length: 240 }, (_, index) => ({
    ...originals[index % originals.length], alt: `Photo ${index + 1}`,
  }));
  project.pl.gallery = project.gallery.map(({ ratio }, index) => ({ ratio, label: 'Zdjęcie', alt: `Zdjęcie ${index + 1}` }));
  const saves: Website[] = [];
  await page.route('**/api/editor**', route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: { mode: 'local', revision: 'test', content: data } });
    if (req.postDataJSON().action === 'upload') return route.fulfill({ json: { url: '/uploads/test.webp' } });
    saves.push(req.postDataJSON().content);
    return route.fulfill({ json: { revision: 'test-save' } });
  });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const card = (index: number) => page.getByRole('region', { name: `Gallery photo ${index}`, exact: true });
  const range = page.getByLabel('Jump to photos');
  await page.goto('/admin#projects');
  await page.getByRole('button', { name: /^Edit Gallery fixture/ }).click();
  await button('Photos').click();
  await expect(page.getByRole('region', { name: /^Gallery photo/ })).toHaveCount(12);
  await expect(card(1).locator('img')).toHaveAttribute('loading', 'lazy');
  await expect(range.locator('option')).toHaveCount(20);
  await expect(button('Previous gallery page')).toBeDisabled();
  await button('Next gallery page').click();
  await expect(card(13).getByLabel('Photo description · English')).toHaveValue('Photo 13');
  await button('Previous gallery page').click();
  await expect(button('Save changes')).toBeDisabled();

  await page.setViewportSize({ width: 375, height: 812 });
  await button('PL').click();
  await card(12).getByLabel('Photo description · Polish').fill('Portret pracownika');
  await button('Move photo 12 down').click();
  await expect(button('Move photo 13 down')).toBeFocused();
  await expect(card(13).getByLabel('Photo description · Polish')).toHaveValue('Portret pracownika');
  await page.setViewportSize({ width: 812, height: 375 });
  await button('Move photo 13 up').click();
  await expect(button('Move photo 12 up')).toBeFocused();
  await expect(button('Move photo 12 up')).toBeInViewport({ ratio: 1 });
  await button('Move photo 12 down').click();
  const active = button('Move photo 13 down');
  await expect(active).toBeFocused();
  await expect(active).toBeInViewport({ ratio: 1 });
  await expect(active.evaluate(el => {
    const r = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).resolves.toBe(true);
  await page.setViewportSize({ width: 375, height: 812 });
  await button('EN').click();
  await expect(card(13).getByLabel('Photo description · English')).toHaveValue('Photo 12');
  await range.selectOption({ label: 'Photos 229–240 of 240' });
  await expect(button('Next gallery page')).toBeDisabled();
  await expect(card(240).getByLabel('Photo description · English')).toHaveValue('Photo 240');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

  await page.getByLabel('Upload Add gallery photo').setInputFiles('public/video/keiken-showreel-2026-poster.webp');
  await expect(card(241)).toBeFocused();
  await expect(card(241).locator('img')).toHaveAttribute('src', '/uploads/test.webp');
  page.once('dialog', dialog => dialog.accept());
  await card(241).getByRole('button', { name: 'Remove photo' }).click();
  await expect(card(240)).toBeFocused();
  await button('Save changes').click();
  await button('Save locally').click();
  await expect(button('Save changes')).toBeDisabled();
  const result = saves[0].projects.find(p => p.slug === project.slug)!;
  expect(result.gallery).toHaveLength(240);
  expect(result.gallery[12]).toEqual(project.gallery[11]);
  expect(result.pl.gallery?.[12].alt).toBe('Portret pracownika');
  expect(result.gallery[11]).toEqual(project.gallery[12]);
  expect(result.pl.gallery?.[11].alt).toBe('Zdjęcie 13');
  expect(result.gallery.slice(13)).toEqual(project.gallery.slice(13));
});
