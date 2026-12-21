import { expect, test, type Page } from '@playwright/test';
import { SITE, offlineFilms, published, sitemapPaths } from './helpers';

const workLinks = (page: Page) => page.locator('main ul[class*=workGrid] > li > a');

// Derive the expected projects from the full index before applying a filter.
async function readWorkIndex(page: Page) {
  await page.goto('/en/work');
  const links = workLinks(page);
  await expect(links).toHaveCount(published.projects.length);
  return links.evaluateAll((items) =>
    items.map((a) => ({
      href: a.getAttribute('href'),
      category: a.querySelector('[class*="_cat_"]')?.textContent?.trim(),
    })),
  );
}

// Catches CSP violations and hydration mismatches (React #418/#421/#423…) in both motion modes.
for (const motion of ['reduce', 'no-preference'] as const) {
  test(`direct load of every route hydrates without errors (${motion} motion)`, async ({ browser }) => {
    test.setTimeout(90_000); // Exercise both languages in the sitemap.
    const page = await browser.newPage({ reducedMotion: motion });
    await offlineFilms(page);
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    for (const path of [...sitemapPaths(), '/work?type=video', '/en/work?type=video']) {
      // 'load', not 'networkidle': with motion on, the looping hero reel streams continuously.
      await page.goto(path, { waitUntil: 'load' });
      await page.waitForTimeout(300); // let hydration (and any error) happen
      await expect(page.locator('main h1')).toBeAttached();
    }
    expect(errors).toEqual([]);
    await page.close();
  });
}

test('?type= filter applies after hydration on a direct load', async ({ page }) => {
  const index = await readWorkIndex(page);
  const videos = index.filter((p) => p.category === 'Video');
  expect(videos.length).toBeGreaterThan(0);
  await page.goto('/en/work?type=video', { waitUntil: 'load' });
  await expect(page.getByRole('button', { name: 'Video', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(workLinks(page)).toHaveCount(videos.length);
  expect(await workLinks(page).evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual(videos.map((p) => p.href));
});

test('client navigation updates the URL, content and head', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Team' }).click();
  await expect(page).toHaveURL('/en/team');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Team');
  await expect(page).toHaveTitle('Team — Keiken');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `${SITE}/en/team`);
  await page.goBack();
  await expect(page).toHaveURL('/en');
  await expect(page).toHaveTitle('Keiken — Video & photo production');
});

test('work filters use ?type= and filter the grid', async ({ page }) => {
  const index = await readWorkIndex(page);
  const labels = ['Employer branding', 'Event coverage', 'Video', 'Marketing'];
  for (const project of index) expect(labels, project.href ?? 'project').toContain(project.category);
  for (const name of labels) {
    const button = page.getByRole('button', { name, exact: true });
    await button.click();
    await expect(page).toHaveURL('/en/work?type=' + name.toLowerCase().replaceAll(' ', '-'));
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const expected = index.filter((p) => p.category === name).map((p) => p.href);
    await expect(workLinks(page)).toHaveCount(expected.length);
    expect(await workLinks(page).evaluateAll((links) => links.map((a) => a.getAttribute('href')))).toEqual(expected);
  }
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await expect(page).toHaveURL('/en/work');
  await expect(workLinks(page)).toHaveCount(index.length);
});

test('project pager links wrap around', async ({ page }) => {
  const projects = await readWorkIndex(page);
  const first = projects[0].href!;
  const last = projects.at(-1)!.href!;
  await page.goto(first);
  await page.getByRole('link', { name: /^Previous project:/ }).click();
  await expect(page).toHaveURL(last);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.getByRole('link', { name: /^Next project:/ }).click();
  await expect(page).toHaveURL(first);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('contact form validates and submits', async ({ page }) => {
  await page.goto('/en/contact');
  const send = page.getByRole('button', { name: 'Send →' });
  await send.click();
  await expect(page.locator('#name-error')).toHaveText('Required');
  await expect(page.locator('#message-error')).toHaveText('Required');
  await expect(page.locator('input[name="name"]')).toBeFocused();
  await page.locator('input[name="name"]').fill('Ada');
  await page.locator('input[name="email"]').fill('not-an-email');
  await page.locator('textarea[name="message"]').fill('A launch film');
  await send.click();
  await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');
  await expect(page.locator('input[name="email"]')).toBeFocused();
  await page.locator('input[name="email"]').fill('ada@example.com');
  await send.click();
  // This build has no VITE_CONTACT_ENDPOINT, so the form hands off to the email app.
  await expect(page.getByRole('status')).toHaveText('Your email app should now open with your message ready. Just press send.');
});

test('contact honeypot silently swallows bot submissions', async ({ page }) => {
  await page.goto('/en/contact');
  await page.locator('input[name="name"]').fill('Bot');
  await page.locator('input[name="email"]').fill('bot@example.com');
  await page.locator('textarea[name="message"]').fill('spam');
  await page.locator('input[name="website"]').fill('http://spam.example', { force: true });
  await page.getByRole('button', { name: 'Send →' }).click();
  await expect(page.getByRole('status')).toHaveText("Thanks. We'll be in touch.");
});

test('mobile menu opens, traps focus and closes on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/en');
  const toggle = page.getByRole('button', { name: 'Menu' });
  await toggle.click();
  await expect(page.locator('#mobile-menu')).toBeVisible();
  await expect(page.locator('#mobile-menu a').first()).toBeFocused();
  await expect(page.locator('#mobile-menu a').first()).toHaveText('Home');
  await expect(page.locator('#mobile-menu').getByRole('button', { name: 'PL', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#mobile-menu')).toBeHidden();
  await expect(toggle).toBeFocused();
});

test('services expand to a description, one at a time', async ({ page }) => {
  await page.goto('/en');
  const photo = page.getByRole('button', { name: /Company photo shoots/ });
  const event = page.getByRole('button', { name: /Event photography/ });
  await expect(photo).toHaveAttribute('aria-expanded', 'false');
  await photo.click();
  await expect(photo).toHaveAttribute('aria-expanded', 'true');
  const panel = page.locator(`[id="${await photo.getAttribute('aria-controls')}"]`);
  await expect(panel.getByRole('link', { name: /Talk to us/ })).toBeVisible();
  await event.click();
  await expect(photo).toHaveAttribute('aria-expanded', 'false');
  await expect(panel.getByRole('link')).toBeHidden();
  await expect(event).toHaveAttribute('aria-expanded', 'true');
});

test('language choice persists on project, team, service and privacy pages', async ({ page }) => {
  await page.goto('/en');
  await page.getByRole('button', { name: 'PL', exact: true }).click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Filmy i zdjęcia dla marek');
  await expect(page.getByRole('button', { name: 'PL', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl');
  const nav = page.getByRole('navigation', { name: 'Menu główne' });
  await nav.getByRole('link', { name: 'Projekty' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Projekty');
  await page.getByRole('button', { name: 'Marka pracodawcy', exact: true }).click();
  await expect(page).toHaveURL('/work?type=employer-branding');
  await workLinks(page).filter({ hasText: 'Real Fame' }).click();
  await expect(page.locator('main')).toContainText('Film i sesja zdjęciowa do kampanii rekrutacyjnej dla pokolenia Z.');
  await expect(page.getByRole('heading', { name: 'Co zrobiliśmy' })).toBeVisible();
  await nav.getByRole('link', { name: 'Zespół' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Zespół');
  await expect(page.locator('main')).toContainText('Każdy plan potrzebuje Maćka.');
  await page.getByRole('button', { name: /Sesje firmowe/ }).click();
  await expect(page.getByText(/Robimy portrety/)).toBeVisible();
  await page.locator('footer').getByRole('link', { name: 'Polityka prywatności' }).click();
  await expect(page).toHaveURL('/privacy');
  const cookies = (lang: 'PL' | 'EN') => published.privacy[lang].find(section => section.id === 'cookies')!.blocks.flat();
  await expect(page.locator('#cookies p, #cookies li')).toHaveText(cookies('PL'));
  await expect(page.locator('#rights')).toContainText('Prezesa Urzędu Ochrony Danych Osobowych');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page).toHaveURL('/en/privacy');
  await expect(page.locator('#cookies p, #cookies li')).toHaveText(cookies('EN'));
  await page.reload();
  await expect(page.locator('#mobile-menu')).toBeAttached();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Privacy policy');
});

test('contact language updates errors and options without losing a draft', async ({ page }) => {
  await page.goto('/en/contact');
  await page.getByRole('button', { name: 'PL', exact: true }).click();
  await expect(page).toHaveURL('/contact');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Napisz do nas');
  await page.getByRole('button', { name: 'Wyślij →' }).click();
  await expect(page.locator('#name-error')).toHaveText('Pole wymagane');
  await page.getByPlaceholder('Twoje imię').fill('Małgorzata');
  await page.getByPlaceholder('ty@firma.pl').fill('adres');
  await expect(page.locator('#email-error')).toHaveText('Wpisz poprawny adres e-mail');
  await page.getByPlaceholder('Nazwa firmy').fill('A'.repeat(161));
  await expect(page.locator('#company-error')).toHaveText('Maksymalna liczba znaków to 160.');
  await page.getByRole('combobox').selectOption({ label: 'Relacje z wydarzeń' });
  await page.getByPlaceholder('Co chcesz z nami stworzyć?').fill('Film z wydarzenia');
  await page.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.locator('#email-error')).toHaveText('Enter a valid email address');
  await expect(page.locator('#company-error')).toHaveText('Use 160 characters or fewer.');
  await expect(page).toHaveURL('/en/contact');
  await expect(page.getByPlaceholder('Your name')).toHaveValue('Małgorzata');
  await expect(page.locator('select option:checked')).toHaveText('Event coverage');
  await expect(page.getByPlaceholder('What are we making?')).toHaveValue('Film z wydarzenia');
});

test('at 375px the mobile selector switches the menu and inner pages to Polish', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/en');
  const menu = page.locator('#mobile-menu');
  await page.getByRole('button', { name: 'Menu', exact: true }).click();
  await menu.getByRole('button', { name: 'PL', exact: true }).click();
  await expect(menu.getByRole('link', { name: 'Start' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Zamknij' })).toBeVisible();
  await menu.getByRole('link', { name: 'Kontakt' }).click();
  await expect(menu).toBeHidden();
  await expect(page).toHaveURL('/contact');
  await expect(page.getByRole('button', { name: 'Wyślij →' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Polityka prywatności' }).first()).toBeVisible();
  for (const path of sitemapPaths()) {
    await page.goto(path);
    const lang = path === '/en' || path.startsWith('/en/') ? 'en' : 'pl';
    await expect(page.locator('html'), path).toHaveAttribute('lang', lang);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
