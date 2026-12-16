import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

test('Studio keeps the mobile drawer accessible and restores editing after a resize', async ({ page }) => {
  const content = JSON.parse(readFileSync('content/website.json', 'utf8'));
  await page.route('**/api/editor', route => route.fulfill({ json: { mode: 'github', content, revision: 'layout' } }));
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const menu = button('Editor menu');
  const drawer = page.getByRole('dialog', { name: 'Website sections' });
  const headline = page.getByLabel('Headline · line 1');
  const fits = async () => {
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  };
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/admin#home');
  const original = await headline.inputValue();
  await headline.fill(original + ' draft');
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(drawer.locator('[aria-current]')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(drawer.getByRole('link', { name: 'Featured work' })).toBeFocused();
  await expect(page.locator('main')).toHaveJSProperty('inert', true);
  await fits();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();

  await button('Save changes').click();
  const confirm = page.getByRole('dialog', { name: 'Review changes' });
  await expect(confirm.getByRole('listitem')).toHaveText('Page text');
  await expect(button('Save to GitHub')).toBeInViewport({ ratio: 1 });
  await fits();
  await button('Keep editing').click();

  await page.setViewportSize({ width: 768, height: 1024 });
  await menu.click();
  await expect(button('Close menu')).toBeInViewport();
  await page.setViewportSize({ width: 1280, height: 820 });
  await expect(drawer).toBeHidden();
  await expect(page.locator('main')).toHaveJSProperty('inert', false);
  await expect(headline).toHaveValue(original + ' draft');
  await headline.fill(original);
  await expect(button('Save changes')).toBeDisabled();
  await fits();
});

test('Studio protects a draft during a film upload and restores controls after cancel', async ({ page }) => {
  const content = JSON.parse(readFileSync('content/website.json', 'utf8'));
  await page.route('**/api/editor', route => route.fulfill({ json: { mode: 'local', content, revision: 'upload' } }));
  // Hold the request in the browser so this never writes to the local media library.
  await page.route('**/api/editor-video', () => {});
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const canLeave = () => page.evaluate(() => window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/admin');
  await page.getByLabel('Headline · line 1').fill('Keep this draft');
  await button('Edit film').click();
  await page.getByLabel('Upload desktop film file').setInputFiles('public/video/projects/westfield-rebrand.mp4');
  await expect(button('Cancel upload')).toBeVisible();
  for (const name of ['Save changes', 'Undo', 'Discard draft', 'Preview', 'Upload mobile film']) {
    await expect(button(name)).toBeDisabled();
  }
  expect(await canLeave()).toBe(false);

  await button('Editor menu').click();
  const question = page.waitForEvent('dialog');
  const click = page.locator('nav a[href="#projects"]').click();
  const dialog = await question;
  expect(dialog.message()).toContain('cancel the video upload');
  await dialog.dismiss();
  await click;
  await button('Cancel upload').click();
  await expect(button('Cancel upload')).toBeHidden();
  await expect(page.getByLabel('Main film preview')).toHaveAttribute('src', content.hero.src);
  expect(await canLeave()).toBe(true);
  await expect(button('Preview')).toBeEnabled();
  await expect(button('Save changes')).toBeEnabled();
  await button('Back to message').click();
  await expect(page.getByLabel('Headline · line 1')).toHaveValue('Keep this draft');
});
