import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
// Latin + Latin Extended only (covers EN and PL).
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-ext-400.css';
import '@fontsource/jetbrains-mono/latin-ext-500.css';
import './styles/tokens.css';
import './styles/global.css';
import { I18nProvider } from './i18n/I18nProvider';
import { languageFor } from './i18n/paths';
import { App } from './App';

if (import.meta.hot) {
  import.meta.hot.on('keiken:website-saved', () => {
    if (!new URLSearchParams(location.search).has('keikenPreview')) window.location.reload();
  });
}

const container = document.getElementById('root')!;
const app = (
  <StrictMode>
    <BrowserRouter>
      <I18nProvider>
        <App />
      </I18nProvider>
    </BrowserRouter>
  </StrictMode>
);

// Production pages are prerendered (scripts/prerender.mjs): hydrate them. The dev server
// serves an empty #root, so render from scratch there.
if (new URLSearchParams(location.search).get('keikenPreview') === '1') {
  document.querySelector('meta[name="robots"]')?.setAttribute('content', 'noindex, nofollow');
  createRoot(container).render(app);
} else if (container.firstElementChild && document.documentElement.lang === languageFor(location.pathname).toLowerCase()) {
  hydrateRoot(container, app);
} else {
  // A single Polish 404 document also serves unknown English routes.
  createRoot(container).render(app);
}
