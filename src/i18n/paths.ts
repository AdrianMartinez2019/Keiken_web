import type { Lang } from './I18nProvider';

/** Only a complete /en segment selects English. Paths are independent of browser state. */
export function languageFor(pathname: string): Lang {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'EN' : 'PL';
}

export function stripLanguage(pathname: string): string {
  return languageFor(pathname) === 'EN' ? pathname.slice(3) || '/' : pathname;
}

export function localizedPath(pathname: string, lang: Lang): string {
  const route = stripLanguage(pathname);
  if (lang === 'PL') return route;
  return route === '/' ? '/en' : '/en' + route;
}
