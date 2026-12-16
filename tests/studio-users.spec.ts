import { expect, test, type Page } from '@playwright/test';
import { published } from './helpers';

const owner = { id: 'owner', name: 'Studio owner', role: 'owner' };
const first = {
  id: 'a'.repeat(32),
  name: 'Anna Kowalska',
  email: 'anna.kowalska+production-team@example.com',
  createdAt: '2026-11-04T09:00:00.000Z',
};
const second = { ...first, id: 'b'.repeat(32), name: 'Ewa Nowak', email: 'ewa@example.com' };
const initialLogin = 'first-generated-fixture-only';
const replacement = 'second-generated-fixture-only';

// Always intercept the editor before navigation. All accounts here are fixtures.
async function mockStudio(page: Page) {
  const calls: Record<string, string>[] = [];
  let user: typeof owner | undefined;
  await page.route('**/api/editor**', route => {
    const request = route.request();
    const reply = (json: object, status = 200) => route.fulfill({ json, status });
    if (request.method() === 'POST') {
      const body = request.postDataJSON();
      calls.push(body);
      if (body.action === 'login') {
        const editor = [first, second].find(person => person.email === body.email);
        if (!body.email && body.password === 'owner-fixture') user = owner;
        else if (editor && body.password === 'editor-fixture') user = { ...editor, role: 'editor' };
        else return reply({ error: 'Incorrect password.' }, 401);
        return reply({ ok: true });
      }
      if (body.action === 'logout') {
        user = undefined;
        return reply({ ok: true });
      }
      if (user?.role !== 'owner') return reply({ error: 'Only the owner can manage editors.' }, 403);
      switch (body.action) {
        case 'users': return reply({ revision: 'users-1', users: [] });
        case 'createUser': return reply({ revision: 'users-2', users: [first], password: initialLogin });
        case 'resetUser': return reply({ revision: 'users-3', users: [first], password: replacement });
        case 'removeUser': return reply({ revision: 'users-4', users: [] });
        default: return reply({ error: 'Unexpected action' }, 400);
      }
    }
    if (!user) return reply({ error: 'Sign in to edit.' }, 401);
    if (new URL(request.url()).searchParams.has('asset'))
      return route.fulfill({ path: 'public/video/keiken-showreel-2026-poster.webp' });
    return reply({ mode: 'github', content: published, revision: 'website-1', user });
  });
  return calls;
}

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const popup = (page: Page, name: string) => page.getByRole('dialog', { name, exact: true });

async function signIn(page: Page, email?: string) {
  if (email) {
    await button(page, 'Sign in as editor').click();
    await page.getByLabel('Email address').fill(email);
  }
  await page.getByLabel('Editor password').fill(email ? 'editor-fixture' : 'owner-fixture');
  await button(page, 'Sign in').click();
  await expect(page.locator('main h1')).toHaveText('Homepage');
}

async function openNavigation(page: Page) {
  const toggle = button(page, 'Editor menu');
  if (await toggle.isVisible()) await toggle.click();
}

async function signOut(page: Page) {
  await openNavigation(page);
  await button(page, 'Sign out').click();
  await expect(button(page, 'Sign in')).toBeVisible();
  await expect(page.getByLabel('Editor password')).toHaveValue('');
}

async function checkWidth(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() =>
    [document.documentElement, ...document.querySelectorAll('dialog[open]')].every(el => el.scrollWidth <= el.clientWidth),
  )).toBe(true);
}

for (const width of [375, 1280]) {
  test(`owner manages editor logins independently of the website at ${width}px`, async ({ page }) => {
    const calls = await mockStudio(page);
    await page.setViewportSize({ width, height: 812 });
    await page.goto('/admin');
    await signIn(page);
    await openNavigation(page);
    await page.getByRole('link', { name: 'Users', exact: true }).click();
    await button(page, 'Add editor').click();
    const form = popup(page, 'Add editor');
    await form.getByLabel('Full name').fill(first.name);
    await form.getByLabel('Email address').fill(first.email);
    await checkWidth(page);
    await button(page, 'Create editor').click();

    const details = popup(page, 'Login details');
    const password = details.getByLabel('Generated password');
    await expect(password).toHaveValue(initialLogin);
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveJSProperty('readOnly', true);
    await button(page, 'Show password').click();
    await expect(password).toHaveAttribute('type', 'text');
    await button(page, 'Hide password').click();
    await expect(password).toHaveAttribute('type', 'password');
    await checkWidth(page);

    // Capture only the mock login and leave the system clipboard untouched.
    let copied = '';
    await page.exposeFunction('copyFixture', (text: string) => { copied = text; });
    await page.evaluate(() => {
      const { copyFixture } = window as Window & { copyFixture?: (text: string) => Promise<void> };
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: copyFixture } });
    });
    await button(page, 'Copy login details').click();
    await expect.poll(() => copied).toContain(first.email);
    expect(copied).toContain(initialLogin);
    expect(copied).toMatch(/https:\/\/(www\.)?keiken\.pl\/admin/);
    await button(page, 'Done').click();
    await expect(password).toHaveCount(0);
    const row = page.getByRole('listitem').filter({ hasText: first.email });
    await expect(row).toContainText(first.name);
    await checkWidth(page);

    await row.getByRole('button', { name: 'Reset password' }).click();
    await popup(page, 'Reset password?').getByRole('button', { name: 'Reset password' }).click();
    await expect(password).toHaveValue(replacement);
    await expect(password).toHaveAttribute('type', 'password');
    await button(page, 'Done').click();
    await row.getByRole('button', { name: 'Remove' }).click();
    await popup(page, 'Remove editor?').getByRole('button', { name: 'Cancel' }).click();
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Remove' }).click();
    await popup(page, 'Remove editor?').getByRole('button', { name: 'Remove editor' }).click();
    await expect(row).toHaveCount(0);
    await signOut(page);
    expect(calls).toEqual([
      { action: 'login', password: 'owner-fixture' },
      { action: 'users' },
      { action: 'createUser', name: first.name, email: first.email, revision: 'users-1' },
      { action: 'resetUser', id: first.id, revision: 'users-2' },
      { action: 'removeUser', id: first.id, revision: 'users-3' },
      { action: 'logout' },
    ]);
    const storage = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
    for (const value of [initialLogin, replacement, 'owner-fixture']) expect(storage).not.toContain(value);
  });
}

test('editor sign-in excludes Users and isolates drafts between accounts on a shared device', async ({ page }) => {
  const calls = await mockStudio(page);
  const headline = page.getByLabel('Headline · line 1');
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/admin#users');
  // Previous releases stored one shared draft. Only the owner may recover it.
  await page.evaluate(content => {
    content.copy.EN.hero.title[0] = 'Legacy owner draft';
    localStorage.setItem('keiken.studio.draft.v1', JSON.stringify({ content, revision: 'website-1' }));
    sessionStorage.setItem('keiken.editor.preview', 'prior preview');
  }, published);
  await signIn(page, first.email);
  await expect(page).toHaveURL(/#home$/);
  await expect(page.locator('a[href="#users"]')).toHaveCount(0);
  await expect(headline).toHaveValue(published.copy.EN.hero.title[0]);
  await headline.fill('Draft for Anna');
  await signOut(page);
  expect(await page.evaluate(() => sessionStorage.getItem('keiken.editor.preview'))).toBeNull();

  await page.setViewportSize({ width: 1280, height: 812 });
  await signIn(page, second.email);
  await expect(headline).toHaveValue(published.copy.EN.hero.title[0]);
  await headline.fill('Draft for Ewa');
  await page.goto('/admin#users');
  await expect(page).toHaveURL(/#home$/);
  await expect(page.locator('a[href="#users"]')).toHaveCount(0);
  await expect(button(page, 'Add editor')).toHaveCount(0);
  await expect(headline).toHaveValue('Draft for Ewa');
  await signOut(page);

  await signIn(page);
  await expect(headline).toHaveValue('Legacy owner draft');
  expect(await page.evaluate(() => localStorage.getItem('keiken.studio.draft.v1'))).toBeNull();
  await signOut(page);
  await signIn(page, first.email);
  await expect(headline).toHaveValue('Draft for Anna');
  await signOut(page);
  expect(calls.map(c => c.action)).toEqual(Array(4).fill(['login', 'logout']).flat());
  expect(calls.filter(c => c.action === 'login').map(c => c.email)).toEqual([first.email, second.email, undefined, first.email]);
});
