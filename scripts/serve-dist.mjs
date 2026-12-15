// Production-like static server for dist/ — mirrors public/.htaccess and deploy/nginx.conf:
// clean URLs → .html, trailing slash and *.html → 301, unknown → 404.html with status 404,
// security + cache headers. Used by `npm run serve` and the Playwright tests. Not for production.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const ROOT = normalize(join(import.meta.dirname, '..', 'dist'));
const PORT = Number(process.env.PORT ?? 4174);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.mp4': 'video/mp4', '.webm': 'video/webm', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json',
};
// Same CSP as the deployed .htaccess (including any contact endpoint added at build time).
const csp = readFileSync(join(ROOT, '.htaccess'), 'utf8').match(/Content-Security-Policy "([^"]+)"/)[1];
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': csp,
};

const isFile = (p) => p.startsWith(ROOT) && existsSync(p) && statSync(p).isFile();

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const path = decodeURIComponent(url.pathname);
  const redirect = (to) => res.writeHead(301, { Location: to + url.search, ...SECURITY }).end();

  if (/\/\.|\.map$/.test(path)) return res.writeHead(403, SECURITY).end();
  if (path === '/index.html') return redirect('/');
  if (path.endsWith('.html') && path !== '/404.html') return redirect(path.slice(0, -5));
  if (path.length > 1 && path.endsWith('/')) return redirect(path.replace(/\/+$/, ''));

  let file = normalize(join(ROOT, path === '/' ? 'index.html' : path));
  if (!isFile(file) && isFile(file + '.html')) file += '.html';
  let status = 200;
  if (!isFile(file)) {
    status = 404;
    file = join(ROOT, '404.html');
  }
  const ext = extname(file);
  const cache = path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : ext === '.html' || /\/(sitemap\.xml|robots\.txt)$/.test(path) ? 'no-cache' : 'public, max-age=604800';
  const headers = { 'Content-Type': TYPES[ext] ?? 'application/octet-stream', 'Cache-Control': cache, 'Accept-Ranges': 'bytes', ...SECURITY };
  // Byte ranges (video streaming/seeking), as Apache and Vercel serve them.
  const range = status === 200 && /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (range) {
    const size = statSync(file).size;
    const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
    if (start > end || start >= size) return res.writeHead(416, { 'Content-Range': `bytes */${size}`, ...SECURITY }).end();
    res.writeHead(206, { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(status, headers);
  createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`dist/ on http://localhost:${PORT}`));
