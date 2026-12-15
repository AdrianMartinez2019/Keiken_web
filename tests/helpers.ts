import { readFileSync } from 'node:fs';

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
