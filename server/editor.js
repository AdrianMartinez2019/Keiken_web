// /api/editor is same-origin JSON. GET returns {mode, content, revision}.
// POST login {password} and logout manage a host-only session. POST save
// {revision, content} returns {revision}. A stale revision always returns 409.
// POST upload {name, data} takes base64 WebP bytes and returns its public {url}.
// GET ?asset=/uploads/...webp lets editors preview committed uploads before a rebuild.
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { accounts, owner, privateUsers, temporaryUsers, EditorError } from './users.js';
export { EditorError };
import filmStore from '../src/film-store.json' with { type: 'json' };

const FILE = 'content/website.json';
const CONTENTS = 'https://api.github.com/repos/AdrianMartinez2019/Keiken_web/contents/';
const MAX_JSON = 900_000; // Contents API base64 responses are available below 1 MB.
const MAX_WEBP = 2_800_000;
const MAX_BODY = 3_800_000; // Includes base64 transport overhead.
const SESSION = '__Host-keiken-editor';
const LIFETIME = 8 * 60 * 60;
const digest = value => createHash('sha256').update(value).digest();
const matches = (a, b) => timingSafeEqual(digest(a), digest(b));

export const conflict = () => new EditorError(409, 'The website changed in another session. Reload the latest version before saving.');
const invalid = detail => new EditorError(400, detail);
const unavailable = () => new EditorError(502, 'Could not access the website repository. Check the editor connection and try again.');

// Images are local. Video may also come from the project's public Blob store.
const storagePath = /^films\/(desktop|mobile|project)\/[a-z0-9-]{1,48}-[a-f0-9]{32}\.mp4$/;
const isStudioFilm = url => url.startsWith(filmStore.origin + '/') && storagePath.test(url.slice(filmStore.origin.length + 1));
const text = z.string().max(20_000).refine(v => !/<\/?[a-z!][^>]*>/i.test(v) && !v.includes('\0'), 'Use plain text without HTML.');
const required = text.refine(v => !!v.trim(), 'This field cannot be empty.');
const slug = z.string().max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens.');
const mediaPath = /^(?:\/[a-z0-9_-]+)+[a-z0-9_.-]*\.(?:webp|svg|jpe?g|png|avif)$/i;
const image = z.string().max(400).regex(mediaPath, 'Choose a website image.');
const film = z.string().max(400).refine(value =>
  /^\/video\/(?:[a-z0-9_-]+\/)*[a-z0-9][a-z0-9_.-]*\.mp4$/i.test(value) || isStudioFilm(value),
  'Choose a website film or upload an MP4 through Studio.');
const ratio = z.string().regex(/^[1-9]\d{0,4} *\/ *[1-9]\d{0,4}$/, 'Choose a valid aspect ratio.');
const maybe = field => field.or(z.literal('')).optional();
const href = z.union([z.literal(''), z.literal('#'), z.url({ protocol: /^https$/, hostname: z.regexes.domain })])
  .refine(value => !value || value === '#' || (!/[<>"\\\s]/.test(value) && /^https:\/\/[^/?#@]+(?:[/?#]|$)/.test(value)), 'Use a public HTTPS link.');
const mediaQuery = z.string().regex(/^\((?:min|max)-width: ?\d{1,5}px\)$/).optional();
const srcSet = z.string().max(3000).refine(value => value.split(',').every(entry => {
  const [src, size, ...rest] = entry.trim().split(/\s+/);
  return !rest.length && mediaPath.test(src) && (!size || /^\d+(?:\.\d+)?[wx]$/.test(size));
}), 'Use local image paths for every resolution.');
const source = z.strictObject({ srcSet, type: z.enum(['image/webp', 'image/avif', 'image/jpeg', 'image/png', 'image/svg+xml']), media: mediaQuery });
const caption = z.strictObject({ label: text, alt: text, ratio: ratio.optional() });
const picture = caption.extend({
  src: image, srcSet: maybe(srcSet), kind: z.literal('image').optional(), sources: z.array(source).optional(),
});
const optionalPicture = picture.extend({ src: maybe(image) });
const hero = z.strictObject({
  kind: z.literal('video'), label: text, alt: text, src: film, poster: maybe(image),
  posterSources: z.array(source).optional(),
  videoSources: z.array(z.strictObject({
    src: film, type: z.string().regex(/^video\/mp4(?:; codecs="[\w.-]+")?$/), media: mediaQuery,
  })).optional(),
});
const results = z.array(z.strictObject({ label: text, value: text })).optional();
const project = z.strictObject({
  slug, client: required, category: z.enum(['Video', 'Marketing', 'Employer branding', 'Event coverage']),
  title: required, context: required, meta: text.optional(), challenge: required, made: required,
  cover: picture, gallery: z.array(picture.extend({ ratio })), results,
  film: maybe(film), filmRatio: maybe(ratio), filmPoster: maybe(image),
  pl: z.strictObject({
    title: text, context: text, meta: text, challenge: text, made: text, results,
    cover: caption, gallery: z.array(caption),
  }).partial(),
});
const client = z.strictObject({
  name: required, logo: image, color: image, aspect: z.number().positive(), scale: z.number().positive().optional(),
});
const member = z.strictObject({
  id: slug, name: required, role: text, bio: text, portrait: optionalPicture,
  photo: z.strictObject({ inner: z.string().regex(/^\/team\/[\w-]+$/), cut: z.string().regex(/^\/team\/[\w-]+$/) }).optional(),
  backdrop: z.string().regex(/^(?:var\(--[a-z0-9-]+\)|#[\da-f]{6})$/i), backdropTone: z.enum(['light', 'dark']),
});
const service = z.strictObject({ index: text, title: required, body: text });
const section = z.strictObject({ id: slug, title: required, blocks: z.array(z.union([text, z.array(text)])) });
const block = z.union([
  z.strictObject({ type: z.enum(['p', 'h2', 'quote']), text, cite: text.optional() }),
  z.strictObject({ type: z.literal('image'), media: picture, caption: text.optional() }),
]);
const post = z.strictObject({
  slug, category: text, date: z.iso.date(), title: required, excerpt: text, cover: optionalPicture, body: z.array(block).min(1),
});
const testimonial = z.strictObject({ quote: required, name: required, role: text, company: text, project: maybe(slug) });
const bilingual = field => z.strictObject({ EN: z.array(field), PL: z.array(field) });
const website = z.strictObject({
  copy: z.unknown(), projects: z.array(project), featured: z.array(slug).length(6), hero, band: optionalPicture,
  site: z.strictObject({
    email: z.email(), phone: required, phoneHref: z.string().regex(/^tel:\+?[\d ()-]+$/),
    social: z.array(z.strictObject({ name: required, href })), bookingHref: href,
    legal: z.strictObject({ name: text, address: text, registration: text }), statsConfirmed: z.boolean(),
  }),
  clients: z.array(client), team: bilingual(member), services: bilingual(service),
  privacy: bilingual(section), privacyUpdated: z.iso.date(), posts: z.array(post), testimonials: z.array(testimonial),
});

// Derive the full bilingual interface dictionary from the current trusted
// document, so adding a translation key doesn't require another schema edit.
function copyShape(template) {
  if (Array.isArray(template)) return z.array(copyShape(template[0])).min(1);
  if (typeof template === 'string') return text;
  if (typeof template === 'number') return z.number().nonnegative();
  return z.strictObject(Object.fromEntries(Object.entries(template).map(([k, v]) => [k, copyShape(v)])));
}

function explainField(issue) {
  const { path } = issue;
  const fields = {
    projects: 'Projects', posts: 'Articles', testimonials: 'Testimonials', clients: 'Client logos',
    site: 'Contact details', hero: 'Homepage film', copy: 'Website text', pl: 'Polish',
    team: 'Team', privacy: 'Privacy', services: 'Services', src: 'file', filmPoster: 'film poster',
    made: 'what we made', phoneHref: 'telephone', bookingHref: 'booking link', href: 'profile link',
  };
  const field = path.map(key => typeof key === 'number' ? '#' + (key + 1) : fields[key] || key).join(' › ');
  const key = path.at(-1);
  let hint = issue.message;
  if (key === 'src' && path.includes('cover')) hint = 'Choose a cover image.';
  else if (key === 'bookingHref' || key === 'href') hint = 'Use a public HTTPS link.';
  else if (key === 'email') hint = 'Enter a valid email address.';
  else if (hint.startsWith('Invalid input') || hint.startsWith('Unrecognized key')) hint = 'The field is missing or invalid.';
  return invalid(`Check ${field || 'website content'}. ${hint}`);
}

function serialize(content, current) {
  let body;
  try {
    body = JSON.stringify(content, null, 2);
  } catch {
    throw invalid('Invalid website content.');
  }
  if (!body || /"(?:__proto__|constructor|prototype)"\s*:/.test(body)) throw invalid('Invalid website content.');
  if (Buffer.byteLength(body) >= MAX_JSON) throw new EditorError(413, 'Website content is too large. Upload images separately.');
  const result = website.extend({ copy: copyShape(current.copy) }).safeParse(content);
  if (!result.success) throw explainField(result.error.issues[0]);
  const { projects, featured, posts, copy, team, services, testimonials } = content;
  if (team.EN.length !== team.PL.length || team.EN.some((member, i) => member.id !== team.PL[i].id))
    throw invalid('Use the same team members in both languages.');
  if (services.EN.length !== services.PL.length)
    throw invalid('Use the same number of services in both languages.');
  const slugs = new Set(projects.map(p => p.slug));
  if (slugs.size !== projects.length || new Set(posts.map(p => p.slug)).size !== posts.length)
    throw invalid('Each project and article needs its own URL.');
  if (new Set(featured).size !== 6 || featured.some(id => !slugs.has(id)))
    throw invalid('Choose six different projects for the homepage.');
  if (testimonials.some(t => t.project && !slugs.has(t.project)))
    throw invalid('Choose an existing project for each linked testimonial.');
  const titles = [
    ...['work', 'team', 'contact', 'privacy', ...(posts.length ? ['blog'] : [])].map(k => copy.EN.meta[k]),
    ...projects.map(p => `${p.client}: ${p.title}`), ...posts.map(p => p.title),
  ].map(title => `${title} — ${copy.EN.meta.siteName}`);
  titles.push(copy.EN.meta.home);
  if (new Set(titles).size !== titles.length) throw invalid('Each page needs a unique title.');
  return Buffer.from(body + '\n');
}

// Accept only static WebP containers with a complete VP8 or VP8L frame header.
// No original photo metadata, animation, unrecognized chunks or trailing bytes.
function webp(data) {
  const badImage = () => new EditorError(415, 'Upload an optimized, still WebP image.');
  if (typeof data !== 'string' || !data) throw badImage();
  const bytes = Buffer.from(data, 'base64');
  if (bytes.length > MAX_WEBP) throw new EditorError(413, 'Choose a WebP smaller than 2.8 MB.');
  if (bytes.toString('base64') !== data || bytes.length < 26 || bytes.toString('latin1', 0, 4) !== 'RIFF'
    || bytes.toString('latin1', 8, 12) !== 'WEBP' || bytes.readUInt32LE(4) !== bytes.length - 8) throw badImage();
  for (let i = 12; i + 8 <= bytes.length;) {
    const chunk = bytes.toString('latin1', i, i + 4);
    const length = bytes.readUInt32LE(i + 4);
    const frame = i + 8;
    i = frame + length + (length % 2);
    if (i > bytes.length || !length) throw badImage();
    if (chunk === 'VP8X' && frame === 20 && length === 10 && !(bytes[frame] & 0x0e)) continue;
    if (chunk === 'ALPH' || chunk === 'ICCP') continue;
    if (i !== bytes.length) throw badImage();
    if (chunk === 'VP8 ' && length > 10 && bytes.readUIntBE(frame + 3, 3) === 0x9d012a
      && (bytes.readUInt16LE(frame + 6) & 0x3fff) && (bytes.readUInt16LE(frame + 8) & 0x3fff)) return bytes;
    if (chunk === 'VP8L' && length > 5 && bytes[frame] === 0x2f) return bytes;
    throw badImage();
  }
  throw badImage();
}

const assetPattern = /^\/uploads\/[a-z0-9-]{1,60}-[a-f0-9]{24}\.webp$/;
function uploadPath(name, bytes) {
  const stem = String(name ?? '').split(/[\\/]/).pop().replace(/\.[^.]+$/, '').normalize('NFKD')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '');
  return `/uploads/${stem || 'keiken'}-${digest(bytes).toString('hex').slice(0, 24)}.webp`;
}

// Paths, repository and branch are controlled here, never by the request.
// GitHub checks the file SHA on PUT even if another editor saved after our GET.
function githubStore(token, request) {
  async function call(path, update, raw = false) {
    const res = await request(CONTENTS + path + (update ? '' : '?ref=main'), {
      method: update ? 'PUT' : 'GET', signal: AbortSignal.timeout(8500), redirect: 'error',
      headers: {
        Authorization: 'Bearer ' + token, Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
        'Content-Type': 'application/json', 'User-Agent': 'Keiken-Editor',
      },
      body: update && JSON.stringify({ ...update, branch: 'main' }),
    });
    if (update && [409, 422].includes(res.status)) throw conflict();
    if (raw && res.status === 404) throw new EditorError(404, 'Image not found.');
    if (!res.ok) throw unavailable();
    return raw ? Buffer.from(await res.arrayBuffer()) : res.json();
  }
  return {
    async read() {
      const { sha, content } = await call(FILE);
      return { revision: sha, content: JSON.parse(Buffer.from(content, 'base64').toString('utf8')) };
    },
    async save(bytes, sha) {
      const updated = await call(FILE, { sha, message: 'Update Keiken website content', content: bytes.toString('base64') });
      return updated.content.sha;
    },
    async upload(url, bytes) {
      try {
        await call('public' + url, { message: 'Add optimized Keiken image', content: bytes.toString('base64') });
      } catch (err) {
        // A retried upload with the exact same bytes is already in the repository.
        if (err.status !== 409 || !bytes.equals(await this.asset(url))) throw err;
      }
    },
    asset: url => call('public' + url, undefined, true),
  };
}

export function requireSameOrigin(req, local) {
  const { host, origin } = req.headers;
  const denied = () => new EditorError(403, 'Open the editor on this website to continue.');
  if (!host || !/^(?:[a-z0-9.-]+|\[::1\])(?::\d{1,5})?$/i.test(host)) throw denied();
  if (local) {
    const loopback = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
    const forwarded = Object.keys(req.headers).some(h => /^(?:forwarded|x-real-ip|x-forwarded-.+)$/i.test(h));
    if (forwarded || !loopback.includes(req.socket?.remoteAddress)
      || !/^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host)) throw denied();
  }
  const scheme = local && !req.socket.encrypted ? 'http' : 'https';
  if ((req.method === 'POST' || origin) && origin !== `${scheme}://${host}`) throw denied();
  if (req.headers['sec-fetch-site'] && !['same-origin', 'none'].includes(req.headers['sec-fetch-site'])) throw denied();
}

async function bodyOf(req) {
  const tooLarge = () => new EditorError(413, 'File too large. Choose a smaller image.');
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) throw new EditorError(415, 'Send JSON.');
  if (Number(req.headers['content-length']) > MAX_BODY) throw tooLarge();
  try {
    // Vercel may supply a pre-parsed body, whereas Vite provides the raw stream.
    const parsed = req.body;
    let raw;
    if (parsed !== undefined) {
      raw = typeof parsed === 'string' || Buffer.isBuffer(parsed) ? parsed : JSON.stringify(parsed);
      if (Buffer.byteLength(raw) > MAX_BODY) throw tooLarge();
    } else {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > MAX_BODY) throw tooLarge();
        chunks.push(chunk);
      }
      raw = Buffer.concat(chunks);
    }
    const body = JSON.parse(String(raw));
    if (body?.type === 'blob.generate-presigned-url') return { action: 'signFilm', payload: body.payload };
    if (body && typeof body.action === 'string') return body;
  } catch (err) {
    if (err instanceof EditorError) throw err;
  }
  throw invalid('Invalid editor request.');
}

// Sessions expire after eight hours and rotate whenever either secret changes.
// The password and repository token never leave the server in responses.
function sessions(password, token, now, users) {
  const key = createHmac('sha256', token).update(password).digest();
  const sign = value => createHmac('sha256', key).update(value).digest('base64url');
  const attempts = new Map(); // Best-effort per warm instance, in addition to host-level controls.
  function cookie(res, value, age) {
    res.setHeader('Set-Cookie', `${SESSION}=${value}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${age}`);
  }
  return {
    async login(req, res, input, address) {
      const ip = req.headers['x-real-ip'] || req.socket?.remoteAddress;
      const time = now();
      const recent = attempts.get(ip);
      const bucket = recent?.until > time ? recent : { count: 0, until: time + 600_000 };
      if (bucket.count >= 8) {
        res.setHeader('Retry-After', String(Math.ceil((bucket.until - time) / 1000)));
        throw new EditorError(429, 'Too many attempts. Wait ten minutes and try again.');
      }
      const user = address === undefined
        ? (typeof input === 'string' && matches(input, password) ? owner : null)
        : await users.authenticate(address, input);
      if (!user) {
        bucket.count++;
        attempts.set(ip, bucket);
        if (attempts.size > 4096) attempts.delete(attempts.keys().next().value);
        throw new EditorError(401, address === undefined ? 'Incorrect password.' : 'Incorrect email or password.');
      }
      attempts.delete(ip);
      const payload = [time + LIFETIME * 1000, randomBytes(18).toString('base64url'), user.id, user.version || 'owner'].join('.');
      cookie(res, payload + '.' + sign(req.headers.host + '.' + payload), LIFETIME);
    },
    async check(req) {
      const item = (req.headers.cookie || '').split(/;\s*/).find(v => v.startsWith(SESSION + '='));
      const parts = (item?.slice(SESSION.length + 1) ?? '').split('.');
      const [expiry, , id, version, signature] = parts;
      const payload = parts.slice(0, 4).join('.');
      if (parts.length !== 5 || !(Number(expiry) > now()) || !matches(signature, sign(req.headers.host + '.' + payload)))
        throw new EditorError(401, 'Sign in to edit the website.');
      return id === owner.id ? owner : users.resolve(id, version);
    },
    logout: res => cookie(res, '', 0),
  };
}

// Issue a short-lived permission for one MP4. The project identity and the
// signing key stay on the server. MP4 bytes go from the browser to storage.
async function authorizeFilm(req, payload, options) {
  const { issueSignedToken } = await import('@vercel/blob');
  const { handleUploadPresigned } = await import('@vercel/blob/client');
  return handleUploadPresigned({
    request: req,
    body: { type: 'blob.generate-presigned-url', payload },
    getSignedToken: async () => ({
      token: await issueSignedToken(options),
      urlOptions: { addRandomSuffix: false, allowOverwrite: false, cacheControlMaxAge: 31536000 },
    }),
  });
}

// localStore is injected only from the dev server. No request, host name or
// environment variable can switch the deployed function into local mode.
export function createEditor({ env = process.env, localStore, userStore, request = fetch, now = Date.now, signFilm = authorizeFilm } = {}) {
  const local = Boolean(localStore);
  const token = env.CMS_GITHUB_TOKEN?.trim();
  const password = env.CMS_PASSWORD;
  const users = accounts(userStore || (local ? temporaryUsers() : privateUsers(env.USERS_STORE_ID)), now);
  const auth = !local && token && password?.trim().length >= 16 ? sessions(password, token, now, users) : null;
  const store = localStore || githubStore(token, request);

  return async function editor(req, res) {
    // Vite's own middleware can set a localhost CORS header before this route.
    res.removeHeader?.('Access-Control-Allow-Origin');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('X-Robots-Tag', 'noindex');
    const send = (body, status = 200) => {
      res.statusCode = status;
      res.end(JSON.stringify(body));
    };
    try {
      if (!['GET', 'POST'].includes(req.method)) {
        res.setHeader('Allow', 'GET, POST');
        throw new EditorError(405, 'Method not allowed.');
      }
      requireSameOrigin(req, local);
      if (!local && !auth) throw new EditorError(503, 'The website editor is not connected yet.');
      const body = req.method === 'POST' ? await bodyOf(req) : null;
      if (body?.action === 'login' || body?.action === 'logout') {
        if (body.action === 'login') await auth?.login(req, res, body.password, body.email);
        else auth?.logout(res);
        return send({ ok: true });
      }
      const user = local ? owner : await auth.check(req);
      if (['users', 'createUser', 'removeUser', 'resetUser'].includes(body?.action))
        return send(await users.manage(user, body));
      if (!local && body?.action === 'signFilm') {
        const payload = body.payload;
        const match = typeof payload?.pathname === 'string' && storagePath.exec(payload.pathname);
        if (!match || typeof payload.multipart !== 'boolean' || !/^\d{1,8}$/.test(payload.clientPayload))
          throw invalid('Choose an MP4 in the film editor.');
        const size = Number(payload.clientPayload);
        if (size < 1 || size > (match[1] === 'project' ? 80_000_000 : 25_000_000))
          throw new EditorError(413, 'The processed film exceeds the web video limit.');
        if (!env.BLOB_STORE_ID || !env.BLOB_WEBHOOK_PUBLIC_KEY)
          throw new EditorError(503, 'Video storage is not connected.');
        try {
          return send(await signFilm(req, payload, {
            pathname: payload.pathname, operations: ['put'], allowedContentTypes: ['video/mp4'],
            maximumSizeInBytes: size, validUntil: now() + 30 * 60 * 1000,
          }));
        } catch {
          throw new EditorError(502, 'Could not start the upload. Check the video storage connection.');
        }
      }
      if (req.method === 'GET') {
        const url = new URL(req.url, 'https://editor.invalid').searchParams.get('asset');
        if (url !== null) {
          if (!assetPattern.test(url)) throw invalid('Select an uploaded WebP image.');
          const bytes = await store.asset(url);
          res.statusCode = 200;
          res.setHeader('Content-Type', 'image/webp');
          return res.end(bytes);
        }
        return send({ mode: local ? 'local' : 'github', user, ...await store.read() });
      }
      if (body.action === 'save') {
        const current = await store.read();
        if (!body.revision || current.revision !== body.revision) throw conflict();
        const bytes = serialize(body.content, current.content);
        return send({ revision: await store.save(bytes, current.revision) });
      }
      if (body.action === 'upload') {
        const bytes = webp(body.data);
        const url = uploadPath(body.name, bytes);
        await store.upload(url, bytes);
        return send({ url });
      }
      throw invalid('Choose a valid editor action.');
    } catch (err) {
      if (err instanceof EditorError) return send({ error: err.message }, err.status);
      const message = local ? 'Could not access local website files.' : unavailable().message;
      return send({ error: message }, local ? 500 : 502);
    }
  };
}
