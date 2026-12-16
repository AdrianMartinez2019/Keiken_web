import { expect, test, type Page } from '@playwright/test';
import { createServer } from 'vite';
import { offlineFilms, published } from './helpers';
import type { Website } from '../src/editorial';

async function checkWidth(page: Page, section: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), section).toBeLessThanOrEqual(0);
}

test('Studio edits both languages, previews drafts and saves an ordered portfolio', async ({ page, context }, testInfo) => {
  test.setTimeout(90_000);
  const server = await createServer({
    mode: 'development',
    logLevel: 'error',
    cacheDir: testInfo.outputPath('studio-vite-cache'),
    server: { host: '127.0.0.1', port: 0, hmr: false, open: false },
  });
  try {
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('Missing local Studio test address.');
    const base = `http://127.0.0.1:${address.port}`;
    const button = (name: string) => page.getByRole('button', { name, exact: true });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));

    // Read the real content, but intercept every write, including those from preview tabs.
    const saves: { action: string; content: Website; revision: string }[] = [];
    await context.route('**/api/editor**', route => {
      const req = route.request();
      if (req.method() === 'GET') return route.continue();
      saves.push(req.postDataJSON());
      return route.fulfill({ json: { revision: 'saved-in-test' } });
    });
    await offlineFilms(page);
    await page.goto(base + '/admin');
    const headline = page.getByLabel('Headline · line 1');
    await expect(headline).toBeVisible({ timeout: 15_000 });
    await expect(button('Save changes')).toBeDisabled();
    await headline.fill('Studio draft');
    await button('PL').click();
    await headline.fill('Próba studia');
    const popup = page.waitForEvent('popup');
    await button('Preview').click();
    const preview = await popup;
    await expect(preview.locator('main h1')).toContainText('Próba studia', { timeout: 15_000 });
    await expect(preview.locator('html')).toHaveAttribute('lang', 'pl');
    await preview.close();
    expect(saves).toHaveLength(0);

    await page.reload();
    await expect(page.getByRole('status')).toContainText('Recovered your local draft');
    await expect(headline).toHaveValue('Studio draft');
    await button('PL').click();
    await expect(headline).toHaveValue('Próba studia');
    await page.setViewportSize({ width: 375, height: 812 });
    await checkWidth(page, 'Homepage');
    await button('Edit selection').click();
    const slots = page.getByRole('combobox');
    await expect(slots).toHaveCount(6);
    const lead = await slots.first().inputValue();
    const second = await slots.nth(1).inputValue();
    const client = published.projects.find(p => p.slug === lead)!.client;
    const up = button(`Move ${client} up`);
    const down = button(`Move ${client} down`);
    await expect(up).toBeDisabled();
    await down.click();
    await expect(slots.first()).toHaveValue(second);
    await expect(slots.nth(1)).toHaveValue(lead);
    await expect(down).toBeFocused();
    for (let i = 2; i < 6; i++) {
      await page.keyboard.press('Enter');
      await expect(slots.nth(i)).toHaveValue(lead);
      await expect(slots.nth(i)).toBeInViewport({ ratio: 1 });
    }
    await expect(down).toBeDisabled();
    await expect(up).toBeFocused();
    for (let i = 4; i >= 0; i--) {
      await page.keyboard.press('Space');
      await expect(slots.nth(i)).toHaveValue(lead);
      await expect(up).toBeInViewport({ ratio: 1 });
    }
    await expect(down).toBeFocused();
    await expect(slots.nth(1)).toHaveValue(second);
    await slots.first().selectOption(second);
    await expect(slots.nth(1)).toHaveValue(lead);
    await checkWidth(page, 'Featured work');

    const visit = async (section: string, title: string) => {
      await button('Editor menu').click();
      await page.locator(`nav a[href="#${section}"]`).click();
      await expect(page.locator('h1')).toHaveText(title);
      await checkWidth(page, title);
    };
    await visit('projects', 'Projects');
    await page.getByLabel('Search projects').fill('Burger King');
    await expect(page.locator('article')).toHaveCount(1);
    await page.getByRole('button', { name: /^Edit Burger King/ }).click();
    await page.getByLabel('Project title').fill('Polski projekt');
    await button('EN').click();
    await expect(page.getByLabel('Project title')).toHaveValue('Real Fame');
    await button('PL').click();
    await checkWidth(page, 'Project story');
    await button('Photos').click();
    const captions = page.getByLabel('Photo description · Polish');
    await captions.first().fill('Zdjęcie zespołu');
    await button('Move photo 1 down').click();
    await expect(captions.nth(1)).toHaveValue('Zdjęcie zespołu');
    await checkWidth(page, 'Gallery');
    await button('Film').click();
    const source = published.projects.find(p => p.slug === 'burger-king-real-fame')!;
    if (source.film) await expect(page.locator('video')).toHaveAttribute('src', source.film);
    else await expect(page.locator('video')).toHaveCount(0);
    await checkWidth(page, 'Film');
    await visit('team', 'Team');
    await visit('services', 'Services');
    await visit('contact', 'Contact');
    await visit('privacy', 'Privacy');
    await button('Save changes').click();
    const review = page.getByRole('dialog', { name: 'Review changes' });
    await expect(review.getByRole('listitem')).toHaveText(['Page text', 'Featured work', 'Projects']);
    expect(saves).toHaveLength(0);
    await review.getByRole('button', { name: 'Save locally' }).click();
    await expect(page.getByRole('status')).toContainText('Saved to the local website');
    await expect(button('Save changes')).toBeDisabled();
    expect(saves).toHaveLength(1);
    const { content, revision, action } = saves[0];
    expect(action).toBe('save');
    expect(revision).toBeTruthy();
    expect(content.copy.EN.hero.title[0]).toBe('Studio draft');
    expect(content.copy.PL.hero.title[0]).toBe('Próba studia');
    expect(new Set(content.featured).size).toBe(6);
    expect(content.featured.slice(0, 2)).toEqual([second, lead]);
    const campaign = content.projects.find(p => p.slug === 'burger-king-real-fame')!;
    expect(campaign.title).toBe('Real Fame');
    expect(campaign.pl.title).toBe('Polski projekt');
    expect(campaign.gallery[1].src).toContain('burger-king-playful-portrait');
    expect(campaign.pl.gallery?.[1].alt).toBe('Zdjęcie zespołu');
    expect(errors).toEqual([]);
  } finally {
    await server.close();
  }
});
