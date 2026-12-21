// Server entry for build-time prerendering (scripts/prerender.mjs). Not shipped to browsers.
// Must build the same tree as src/main.tsx so hydration matches.
import { StrictMode } from 'react';
import { StaticRouter } from 'react-router-dom';
import { I18nProvider } from './i18n/I18nProvider';
import { App } from './App';

export { canonicalUrl, getRouteMeta, indexablePaths } from './seo/meta';
export { SITE_URL } from './seo/config';
export { en } from './i18n/en';
export { pl } from './i18n/pl';
export { languageFor, stripLanguage } from './i18n/paths';
export { heroReel } from './content/hero';

export function createApp(url: string) {
  return (
    <StrictMode>
      <StaticRouter location={url}>
        <I18nProvider>
          <App />
        </I18nProvider>
      </StaticRouter>
    </StrictMode>
  );
}
