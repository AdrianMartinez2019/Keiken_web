import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { Website } from '../src/editorial';
import storage from '../src/film-store.json' with { type: 'json' };

export const SITE = (process.env.SITE_URL?.trim() || 'https://www.keiken.pl').replace(/\/+$/, '');

/** Absolute URLs, to check the hostname as well as each route. */
export function sitemapUrls(): string[] {
  const xml = readFileSync('dist/sitemap.xml', 'utf8');
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}

/** Paths listed in the built sitemap. */
export function sitemapPaths(): string[] {
  return sitemapUrls().map((url) => new URL(url).pathname);
}

export const published: Website = JSON.parse(readFileSync('content/website.json', 'utf8'));
export const filmStore = storage.origin + '/films/';
const hasUploads = [
  published.hero.src,
  ...(published.hero.videoSources ?? []).map(source => source.src),
  ...published.projects.map(project => project.film),
].some(src => src?.startsWith('https://'));

// CI exercises the real player and page CSP without downloading client uploads.
// Existing website MP4s are always served directly, including range requests.
export async function offlineFilms(page: Page, preview = false) {
  if (!preview && !hasUploads) return;
  await page.route(filmStore + '**', route =>
    route.fulfill({ path: 'public/video/projects/westfield-rebrand.mp4', contentType: 'video/mp4' }),
  );
}
