import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import editorDev from './scripts/editor-dev.mjs';

/**
 * `virtual:cms`: content fetched from Sanity by scripts/cms/fetch.mjs (.cms/content.json), or
 * null when the CMS isn't configured, in which case src/content/ supplies everything.
 */
function cms(): Plugin {
  const ID = 'virtual:cms';
  const FILE = '.cms/content.json';
  return {
    name: 'keiken-cms',
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return;
      if (!existsSync(FILE)) return 'export default null;';
      this.addWatchFile(FILE);
      return `export default ${readFileSync(FILE, 'utf8')};`;
    },
  };
}

// On Vercel the contact function ships with the site (api/contact.js): the form posts to it
// unless VITE_CONTACT_ENDPOINT says otherwise. (Vite reads VITE_* from process.env after this
// file runs.) Elsewhere (local builds, CI) the form opens the visitor's email app instead.
if (process.env.VERCEL && !process.env.VITE_CONTACT_ENDPOINT) process.env.VITE_CONTACT_ENDPOINT = '/api/contact';

export default defineConfig({
  plugins: [react(), cms(), editorDev()],
  // scripts/prerender.mjs reads the manifest to preload each route's chunk, then deletes it.
  build: { manifest: true, rollupOptions: { input: { main: 'index.html', editor: 'admin.html' } } },
  define: {
    // Canonical origin for SEO tags; see src/seo/config.ts and .env.example.
    __SITE_URL__: JSON.stringify(process.env.SITE_URL ?? ''),
    // Footer © year: fixed at build time so the server-rendered HTML and the browser agree.
    __BUILD_YEAR__: JSON.stringify(String(new Date().getFullYear())),
  },
});
