import { expect, test } from '@playwright/test';
import { filmStore, offlineFilms, published, sitemapPaths } from './helpers';

test('project pages use the selected film and poster or show a photo cover', async ({ request }) => {
  const paths = sitemapPaths().filter(path => path.startsWith('/work/'));
  expect(paths.sort()).toEqual(published.projects.map(p => '/work/' + p.slug).sort());
  for (const project of published.projects) {
    const html = await (await request.get('/work/' + project.slug)).text();
    // A profile in the footer or organization metadata isn't a project player.
    expect(html).not.toMatch(/<iframe\b|drive\.google\.com|player\.vimeo\.com/i);
    const main = html.match(/<main\b[^>]*>[\s\S]*?<\/main>/i)?.[0];
    expect(main, project.slug).toBeTruthy();
    expect(main).not.toMatch(/vimeo\.com/i);
    const file = project.film;
    if (!file) {
      expect(html).not.toContain('<video');
      expect(html).toContain(`src="${project.cover.src}"`);
      continue;
    }
    const player = html.match(/<video\b[^>]*>/)?.[0] ?? '';
    expect(player).toContain(`src="${file}"`);
    expect(player).toContain(`poster="${project.filmPoster || project.cover.src}"`);
    expect(player).toContain('preload="none"');
    if (file.startsWith(filmStore)) {
      expect(file.slice(filmStore.length)).toMatch(/^(desktop|mobile|project)\/[a-z0-9-]{1,48}-[a-f0-9]{32}\.mp4$/);
      continue;
    }
    expect(file).toMatch(/^\/video\/[a-z0-9_./-]+\.mp4$/i);
    const response = await request.get(file, { headers: { Range: 'bytes=0-31' } });
    expect(response.status(), file).toBe(206);
    expect(response.headers()['content-type']).toBe('video/mp4');
    expect((await response.body()).subarray(4, 8).toString()).toBe('ftyp');
  }
});

test('native player starts on request and resets with project navigation', async ({ page }) => {
  const { projects } = published;
  const index = projects.findIndex(project => project.film);
  expect(index).toBeGreaterThanOrEqual(0);
  const next = projects[(index + 1) % projects.length];
  await offlineFilms(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/work/' + projects[index].slug);
  const film = page.locator('main video');
  await expect(film).toHaveAttribute('controls');
  await film.evaluate(async (element: HTMLVideoElement) => { element.muted = true; await element.play(); });
  await expect.poll(() => film.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0.1);
  await page.locator('a[rel=next]').click();
  await expect(page).toHaveURL('/work/' + next.slug);
  if (next.film) {
    await expect(film).toHaveAttribute('src', next.film);
    await expect(film).toHaveJSProperty('paused', true);
  } else {
    await expect(film).toHaveCount(0);
  }
});

test('a Polish phone preview plays the new desktop film until a mobile cut is selected', async ({ page }) => {
  const desktop = filmStore + 'desktop/reel-' + '1'.repeat(32) + '.mp4';
  const mobile = filmStore + 'mobile/reel-' + '2'.repeat(32) + '.mp4';
  const projectFilm = filmStore + 'project/spot-' + '3'.repeat(32) + '.mp4';
  const draft = structuredClone(published);
  draft.hero.src = desktop;
  draft.hero.videoSources = [];
  const campaign = draft.projects[0];
  campaign.film = projectFilm;
  campaign.filmPoster = draft.projects[1].cover.src;
  await offlineFilms(page, true);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(data => {
    if (!sessionStorage.getItem('keiken.editor.preview')) sessionStorage.setItem('keiken.editor.preview', JSON.stringify(data));
  }, draft);
  const player = page.locator('main video');
  const playing = async (src: string) => {
    await expect(player).toHaveJSProperty('currentSrc', src);
    await expect.poll(() => player.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0.1);
  };
  await page.goto('/?keikenPreview=1&lang=pl');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  await playing(desktop);
  await page.goto('/work/' + campaign.slug + '?keikenPreview=1&lang=pl');
  await expect(player).toHaveAttribute('poster', campaign.filmPoster!);
  await expect(player).toHaveJSProperty('paused', true);
  await player.evaluate(async (video: HTMLVideoElement) => { video.muted = true; await video.play(); });
  await playing(projectFilm);
  await page.evaluate(url => {
    const content = JSON.parse(sessionStorage.getItem('keiken.editor.preview')!);
    content.hero.videoSources = [{ src: url, media: '(max-width: 767px)', type: 'video/mp4' }];
    sessionStorage.setItem('keiken.editor.preview', JSON.stringify(content));
  }, mobile);
  await page.goto('/?keikenPreview=1&lang=pl');
  await playing(mobile);
});
