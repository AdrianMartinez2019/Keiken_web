import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { Website } from '../src/editorial';
const store = JSON.parse(readFileSync('src/film-store.json', 'utf8'));

test('Studio uploads web copies for both hero sizes and projects before publishing', async ({ page }) => {
  const data: Website = JSON.parse(readFileSync('content/website.json', 'utf8'));
  const imports: string[] = [];
  const uploads: string[] = [];
  const documents: Website[] = [];
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const sample = 'public/video/projects/westfield-rebrand.mp4';
  page.on('request', r => { if (r.url().includes('prepareFilm')) imports.push(r.url()); });
  await page.route('**/api/editor', async route => {
    const req = route.request();
    if (req.method() === 'GET') return route.fulfill({ json: { mode: 'github', content: data, revision: 'one' } });
    const body = req.postDataJSON();
    if (body.action === 'save') {
      documents.push(body.content);
      return route.fulfill({ json: { revision: 'two' } });
    }
    expect(body.type).toBe('blob.generate-presigned-url');
    const { pathname, clientPayload } = body.payload;
    expect(Number(clientPayload)).toBeGreaterThan(0);
    expect(pathname).toMatch(/^films\/(desktop|mobile|project)\/westfield-rebrand-[a-f0-9]{32}\.mp4$/);
    const token = Buffer.from(JSON.stringify({ storeId: 'store_mock' })).toString('base64url') + '.signed';
    return route.fulfill({ json: { type: body.type, presignedUrlPayload: { delegationToken: token, params: {}, signature: 'demo' } } });
  });
  await page.route('https://vercel.com/api/blob/**', route => {
    const req = route.request();
    const pathname = new URL(req.url()).searchParams.get('pathname')!;
    const url = store.origin + '/' + pathname;
    uploads.push(url);
    return route.fulfill({ json: { pathname, url, downloadUrl: url, contentType: 'video/mp4', contentDisposition: 'inline' } });
  });
  await page.route(store.origin + '/**', route => route.fulfill({ path: sample, contentType: 'video/mp4' }));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/admin');
  await button('Edit film').click();
  const desktop = page.getByLabel('Upload desktop film file');
  expect(imports).toEqual([]);
  await desktop.setInputFiles({ name: 'bad.mp4', mimeType: 'video/mp4', buffer: Buffer.from('broken') });
  await expect(page.getByRole('alert')).toContainText('MP4');
  expect(uploads).toHaveLength(0);
  await expect(button('Save changes')).toBeDisabled();
  await desktop.setInputFiles(sample);
  await expect(page.getByText(/Ready to preview/)).toHaveCount(1, { timeout: 15000 });
  await expect(page.getByLabel('Mobile library')).toHaveValue('');
  await expect(page.getByLabel('Main film preview')).toHaveAttribute('src', uploads[0]);
  expect(uploads[0]).toContain('/desktop/');
  await page.getByLabel('Upload mobile film file').setInputFiles(sample);
  await expect(page.getByText(/Ready to preview/)).toHaveCount(2);
  // The storage SDK throttles progress events. A trailing event after a fast
  // upload must not replace the success state with an active progress bar.
  await page.waitForTimeout(220);
  await expect(page.getByRole('progressbar')).toHaveCount(0, { timeout: 500 });
  await expect(page.getByText(/Ready to preview/)).toHaveCount(2);
  await expect(page.getByLabel('Mobile film preview')).toHaveAttribute('src', uploads[1]);
  expect(uploads[1]).toContain('/mobile/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  await button('Editor menu').click();
  await page.getByRole('link', { name: /Projects 15/ }).click();
  await page.getByRole('button', { name: /^Edit Burger King/ }).click();
  await button('Film').click();
  await page.getByLabel('Upload MP4 file').setInputFiles(sample);
  await expect(page.getByText(/Ready to preview/)).toBeVisible();
  expect(uploads[2]).toContain('/project/');
  await expect(page.getByLabel('Burger King film preview')).toHaveAttribute('src', uploads[2]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  expect(documents).toEqual([]);
  await button('Save changes').click();
  await button('Save to GitHub').click();
  await expect(button('Save changes')).toBeDisabled();
  expect(documents).toHaveLength(1);
  expect(documents[0].hero.src).toBe(uploads[0]);
  expect(documents[0].hero.videoSources).toEqual([{ src: uploads[1], type: 'video/mp4', media: '(max-width: 767px)' }]);
  expect(documents[0].projects.find(p => p.client === 'Burger King')).toMatchObject({ film: uploads[2], filmRatio: '16 / 9' });
});
