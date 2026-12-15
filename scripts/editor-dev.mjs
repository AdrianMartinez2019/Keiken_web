// Loopback-only content editing for npm run dev. The production Vercel function
// never imports this module or has access to the local-store adapter.
import { createHash, randomUUID } from 'node:crypto';
import { readFile, writeFile, mkdir, rename, unlink, open } from 'node:fs/promises';
import { join } from 'node:path';
import { conflict, createEditor, EditorError } from '../server/editor.js';
import { createVideoUpload } from './editor-video.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');

export function localStore(root) {
  const file = join(root, 'content/website.json');
  const uploads = join(root, 'public/uploads');
  const pathOf = url => join(root, 'public', url); // Only hash-named paths validated by the API.

  return {
    async read() {
      const bytes = await readFile(file);
      return { content: JSON.parse(bytes.toString('utf8')), revision: hash(bytes) };
    },
    async save(bytes, revision) {
      // Serialize even across multiple dev servers, then replace the entire JSON
      // file in one rename so readers never see a partial write.
      const temp = file + '.' + randomUUID() + '.tmp';
      const lock = await open(file + '.lock', 'wx').catch(err => {
        if (err.code === 'EEXIST') throw conflict();
        throw err;
      });
      try {
        if (hash(await readFile(file)) !== revision) throw conflict();
        await writeFile(temp, bytes, { flag: 'wx' });
        await rename(temp, file);
        return hash(bytes);
      } finally {
        await lock.close();
        await unlink(file + '.lock');
        await unlink(temp).catch(err => { if (err.code !== 'ENOENT') throw err; });
      }
    },
    async upload(url, bytes) {
      await mkdir(uploads, { recursive: true });
      try {
        await writeFile(pathOf(url), bytes, { flag: 'wx' });
      } catch (err) {
        if (err.code !== 'EEXIST' || !bytes.equals(await readFile(pathOf(url)))) throw err;
      }
    },
    async asset(url) {
      try {
        return await readFile(pathOf(url));
      } catch {
        throw new EditorError(404, 'Image not found.');
      }
    },
  };
}

export default function editorDev() {
  return {
    name: 'keiken-local-editor',
    apply: 'serve',
    // Uploads use content-addressed URLs. Hot-reloading on a new asset would
    // tear down an open form before it can attach the result of that upload.
    config() {
      return { server: { watch: { ignored: ['**/public/uploads/**', '**/public/video/uploads/**'] } } };
    },
    handleHotUpdate({ file, server, modules, timestamp }) {
      if (file !== join(server.config.root, 'content/website.json')) return;
      // The page text, navigation, React context and SEO all use the same
      // document. Refresh the public site together and keep the editor open.
      const seen = new Set();
      for (const mod of modules) server.moduleGraph.invalidateModule(mod, seen, timestamp, true);
      server.ws.send({ type: 'custom', event: 'keiken:website-saved' });
      return [];
    },
    configureServer(server) {
      if (server.config.mode !== 'development') return;
      const editor = createEditor({ localStore: localStore(server.config.root) });
      const videoUpload = createVideoUpload(server.config.root);
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0];
        if (path === '/api/editor') return editor(req, res);
        if (path === '/api/editor-video') return videoUpload(req, res);
        if (path === '/admin' || path === '/admin/') req.url = '/admin.html' + req.url.slice(path.length);
        next();
      });
    },
  };
}
