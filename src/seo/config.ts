declare const __SITE_URL__: string | undefined;

/**
 * Canonical production origin (no trailing slash). Set SITE_URL at build time;
 * defaults to Keiken's primary host on Vercel.
 */
const configuredOrigin = typeof __SITE_URL__ === 'string' ? __SITE_URL__.trim() : '';
export const SITE_URL = (configuredOrigin || 'https://www.keiken.pl').replace(/\/+$/, '');

/** 1200×630 share image in /public. */
export const DEFAULT_OG_IMAGE = '/og.png';
