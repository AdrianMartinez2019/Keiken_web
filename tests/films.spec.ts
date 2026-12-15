import { expect, test } from '@playwright/test';
import { sitemapPaths } from './helpers';

test('all project films use streamable web copies and the portrait series stays a photo gallery', async ({ request }) => {
  const projects = sitemapPaths().filter(path => path.startsWith('/work/'));
  expect(projects).toHaveLength(15);
  for (const path of projects) {
    const html = await (await request.get(path)).text();
    expect(html).not.toMatch(/<iframe|drive\.google\.com|vimeo\.com/);
    if (path === '/work/stock-spirits-portraits') {
      expect(html).not.toContain('<video');
      continue;
    }
    const file = '/video/projects/' + path.split('/').pop() + '.mp4';
    expect(html).toContain('src="' + file + '"');
    expect(html).toContain('preload="none"');
    const response = await request.get(file, { headers: { Range: 'bytes=0-31' } });
    expect(response.status(), file).toBe(206);
    expect(response.headers()['content-type']).toBe('video/mp4');
    expect((await response.body()).subarray(4, 8).toString()).toBe('ftyp');
  }
});

test('native player starts on request and changes films with project navigation', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/work/kfc-crew-reels');
  const film = page.locator('main video');
  await expect(film).toHaveAttribute('controls');
  await film.evaluate(async (element: HTMLVideoElement) => { element.muted = true; await element.play(); });
  await expect.poll(() => film.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.1);
  await page.locator('a[rel=next]').click();
  await expect(film).toHaveAttribute('src', '/video/projects/grupa-zywiec-careers.mp4');
  await expect(film).toHaveJSProperty('paused', true);
});
