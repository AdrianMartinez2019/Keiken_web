import { expect, test } from '@playwright/test';
import { mkdtemp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { createEditor } from '../server/editor.js';
import { privateUsers, temporaryUsers } from '../server/users.js';
import { localStore } from '../scripts/editor-dev.mjs';
import type { Website } from '../src/editorial';

const documentPath = 'content/website.json';
const seedBytes = readFileSync(documentPath);
const seed = (): Website => JSON.parse(seedBytes.toString());
const site = 'https://www.keiken.pl';
const dev = 'http://localhost:5173';
const fakePassword = 'only a local test password';
const env = { CMS_PASSWORD: fakePassword, CMS_GITHUB_TOKEN: 'mock repository access' };

type Options = {
  local?: boolean;
  cookie?: string;
  headers?: Record<string, string>;
  address?: string;
  url?: string;
  method?: string;
  raw?: string;
};

// A request stream and minimal response adapter exercise both Vite and Vercel
// paths. Tests never contact GitHub or write into the working website.
async function send(handler: ReturnType<typeof createEditor>, body?: object, opts: Options = {}) {
  const base = opts.local ? dev : site;
  const req = Object.assign(Readable.from([Buffer.from(opts.raw ?? '')]), {
    method: opts.method || (body || opts.raw ? 'POST' : 'GET'),
    url: opts.url || '/api/editor',
    headers: { 'content-type': 'application/json', origin: base, host: new URL(base).host, cookie: opts.cookie, ...opts.headers },
    socket: { remoteAddress: opts.address ?? (opts.local ? '::1' : '192.0.2.1') },
    body,
  });
  const headers: Record<string, string> = {};
  let bytes = Buffer.alloc(0);
  const res = {
    statusCode: 0,
    setHeader(name: string, value: string) { headers[name.toLowerCase()] = value; },
    end(value: string | Buffer) { bytes = Buffer.from(value); },
  };
  await handler(req, res);
  expect(headers['cache-control']).toContain('no-store');
  expect(headers['access-control-allow-origin']).toBeUndefined();
  return { status: res.statusCode, headers, bytes, json: () => JSON.parse(bytes.toString()) };
}

test('a missing production secret disables editing, including on localhost', async () => {
  for (const settings of [{}, { CMS_PASSWORD: fakePassword }, { ...env, CMS_PASSWORD: 'short' }]) {
    const response = await send(createEditor({ env: settings }), undefined, { headers: { host: 'localhost', origin: 'https://localhost' } });
    expect(response.status).toBe(503);
    expect(response.json()).not.toHaveProperty('content');
  }
});

test('local editing only accepts loopback connections and same-origin JSON writes', async () => {
  const handler = createEditor({ localStore: { read: async () => ({ content: seed(), revision: 'v1' }) } });
  const post = (headers: Record<string, string>) => send(handler, { action: 'logout' }, { local: true, headers });
  for (const headers of [
    { origin: '' }, { origin: 'https://unrelated.example' }, { 'x-forwarded-for': '127.0.0.1' },
    { 'sec-fetch-site': 'cross-site' }, { origin: 'http://unrelated.example', host: 'unrelated.example' },
  ]) expect((await post(headers)).status).toBe(403);
  expect((await send(handler, undefined, { local: true, address: '192.0.2.5' })).status).toBe(403);
  expect((await send(handler, undefined, { local: true, method: 'OPTIONS' })).status).toBe(405);
  expect((await post({ 'content-type': 'text/plain' })).status).toBe(415);
  expect((await post({ 'content-length': '4000000' })).status).toBe(413);
  expect((await send(handler, undefined, { local: true, raw: '{bad' })).status).toBe(400);
});

test('save persists a complete bilingual edit atomically and concurrent saves cannot silently overwrite it', async () => {
  const root = await mkdtemp(join(tmpdir(), 'keiken-editor-'));
  try {
    await mkdir(join(root, 'content'));
    await writeFile(join(root, documentPath), seedBytes);
    const handler = createEditor({ localStore: localStore(root) });
    const start = await send(handler, undefined, { local: true });
    expect(start.json().mode).toBe('local');
    const { content, revision } = start.json();
    content.copy.PL.hero.sub = 'Zmieniony tekst';
    content.featured.reverse();
    content.projects[0].cover = { label: 'Cover', alt: 'New photo', src: '/uploads/new-photo.webp' };
    content.team.EN[0].portrait.src = '/uploads/new-portrait.webp';
    content.site.bookingHref = 'https://cal.com/keiken';
    content.posts = [{ slug: 'on-set', title: 'On set', date: '2026-11-01', excerpt: 'Crew', category: 'Studio',
      cover: { label: 'Cover', alt: 'On set' }, body: [{ type: 'p', text: 'From the team.' }] }];
    const raw = JSON.stringify({ action: 'save', content, revision });
    const results = await Promise.all([1, 2].map(() => send(handler, undefined, { raw, local: true })));
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    expect((await send(handler, undefined, { raw, local: true })).status).toBe(409);
    const saved = (await send(handler, undefined, { local: true })).json();
    expect(saved.content).toEqual(content);
    expect(saved.revision).toEqual(results.find(r => r.status === 200)?.json().revision);
    expect(saved.revision).not.toBe(revision);
    expect(await readdir(join(root, 'content'))).toEqual(['website.json']);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('malformed content, broken references and unsafe destinations never reach storage', async () => {
  let writes = 0;
  const handler = createEditor({ localStore: {
    read: async () => ({ content: seed(), revision: 'v1' }),
    save: async () => { writes++; },
  } });
  const changes: ((doc: Website) => void)[] = [
    d => { d.featured[0] = d.featured[1]; },
    d => { d.featured[0] = 'not-in-work'; },
    d => { d.projects[0].slug = '../invalid'; },
    d => { d.projects[0].slug = d.projects[1].slug; },
    d => { d.projects[0].film = 'https://vimeo.com/1234'; },
    d => { d.projects[0].cover.srcSet = '//invalid.example/image.webp 2x'; },
    d => { d.copy.PL.hero.title = []; },
    d => { d.copy.EN.hero.sub = '<b>Not a plain headline</b>'; },
    d => { d.site.bookingHref = 'javascript:void(0)'; },
    d => { d.site.social[0].href = 'http://insecure.example'; },
    d => { Object.assign(d.copy.EN, { prototype: 'invalid' }); },
    d => { Reflect.deleteProperty(d.copy.EN, 'contact'); },
  ];
  for (const change of changes) {
    const content = seed();
    change(content);
    const result = await send(handler, { action: 'save', content, revision: 'v1' }, { local: true });
    expect(result.status, String(change)).toBe(400);
    expect(result.json().error).toBeTruthy();
  }
  expect(writes).toBe(0);
});

test('local uploads use hashed WebP paths, deduplicate retries and cannot read arbitrary paths', async () => {
  const root = await mkdtemp(join(tmpdir(), 'keiken-uploads-'));
  try {
    const editor = createEditor({ localStore: localStore(root) });
    const bytes = readFileSync('public/video/keiken-showreel-2026-poster.webp');
    const upload = { action: 'upload', name: '../Keiken Studio.webp', data: bytes.toString('base64') };
    const result = await send(editor, upload, { local: true });
    expect(result.status).toBe(200);
    const { url } = result.json();
    expect(url).toMatch(/^\/uploads\/keiken-studio-[a-f0-9]{24}\.webp$/);
    expect((await send(editor, upload, { local: true })).json().url).toBe(url);
    expect(await readFile(join(root, 'public', url))).toEqual(bytes);
    const get = (path: string) => send(editor, undefined, { local: true, url: '/api/editor?asset=' + encodeURIComponent(path) });
    const preview = await get(url);
    expect(preview.headers['content-type']).toBe('image/webp');
    expect(preview.bytes).toEqual(bytes);
    expect((await get('/uploads/../.env')).status).toBe(400);
    for (const data of ['invalid', bytes.subarray(0, 32).toString('base64'), Buffer.from('not an image').toString('base64')])
      expect((await send(editor, { ...upload, data }, { local: true })).status).toBe(415);
    const large = Buffer.alloc(2_800_001).toString('base64');
    expect((await send(editor, { ...upload, data: large }, { local: true })).status).toBe(413);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

const login = (handler: ReturnType<typeof createEditor>) => send(handler, { action: 'login', password: fakePassword });

test('authenticated sessions are host-bound, signed, expiring and cleared on logout', async () => {
  let time = 0;
  let reads = 0;
  const handler = createEditor({ env, now: () => time, request: async () => {
    reads++;
    return Response.json({ sha: 'file-v1', content: seedBytes.toString('base64') });
  } });
  expect((await send(handler)).status).toBe(401);
  expect((await send(handler, { action: 'login', password: 'incorrect' })).status).toBe(401);
  expect((await send(handler, { action: 'upload' })).status).toBe(401);
  expect((await send(handler, { action: 'save' })).status).toBe(401);
  const auth = await login(handler);
  const header = auth.headers['set-cookie'];
  expect(header).toMatch(/__Host-keiken-editor=.+; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800$/);
  expect(header).not.toContain(fakePassword);
  const cookie = header.split(';')[0];
  expect((await send(handler, undefined, { cookie: cookie + 'changed' })).status).toBe(401);
  expect((await send(handler, undefined, { cookie, headers: { host: 'keiken.pl', origin: 'https://keiken.pl' } })).status).toBe(401);
  expect(reads).toBe(0);
  const result = await send(handler, undefined, { cookie });
  expect(result.json()).toMatchObject({ mode: 'github', revision: 'file-v1' });
  expect(result.bytes.toString()).not.toContain(env.CMS_GITHUB_TOKEN);
  const logout = await send(handler, { action: 'logout' }, { cookie });
  expect(logout.headers['set-cookie']).toContain('Max-Age=0');
  time += 8 * 3600 * 1000;
  expect((await send(handler, undefined, { cookie })).status).toBe(401);
  expect(reads).toBe(1);
});

test('failed production sign-ins are throttled per warm instance', async () => {
  let now = 1;
  const handler = createEditor({ env, now: () => now });
  for (let n = 0; n < 8; n++) expect((await send(handler, { action: 'login', password: '' })).status).toBe(401);
  expect((await login(handler)).status).toBe(429);
  now += 600_001;
  expect((await login(handler)).status).toBe(200);
});

test('GitHub saves target one file on main, check the file revision, and mask upstream errors', async () => {
  const calls: { url: string; options: RequestInit }[] = [];
  let outcome = 200;
  const handler = createEditor({ env, request: async (url: string, options: RequestInit) => {
    calls.push({ url, options });
    if (options.method === 'GET') return Response.json({ sha: 'file-v1', content: seedBytes.toString('base64') });
    if (outcome === 500) throw new Error(env.CMS_GITHUB_TOKEN);
    return Response.json({ content: { sha: 'file-v2' } }, { status: outcome });
  } });
  const cookie = (await login(handler)).headers['set-cookie'].split(';')[0];
  const content = seed();
  content.copy.EN.hero.sub = 'New introduction';
  const save = (revision: string) => send(handler, { action: 'save', content, revision }, { cookie });
  expect((await save('older')).status).toBe(409);
  expect(calls).toHaveLength(1);
  expect((await save('file-v1')).json()).toEqual({ revision: 'file-v2' });
  const write = calls[2];
  expect(write.url).toBe('https://api.github.com/repos/AdrianMartinez2019/Keiken_web/contents/content/website.json');
  expect(write.options.redirect).toBe('error');
  const payload = JSON.parse(String(write.options.body));
  expect(payload).toMatchObject({ branch: 'main', sha: 'file-v1' });
  expect(JSON.parse(Buffer.from(payload.content, 'base64').toString())).toEqual(content);
  outcome = 409;
  expect((await save('file-v1')).status).toBe(409);
  outcome = 500;
  const err = await save('file-v1');
  expect(err.status).toBe(502);
  expect(err.bytes.toString()).not.toContain(env.CMS_GITHUB_TOKEN);
});

test('hosted uploads, duplicate retries and authenticated previews use a fixed hash-named public file', async () => {
  const bytes = readFileSync('public/video/keiken-showreel-2026-poster.webp');
  let writes = 0;
  const calls: string[] = [];
  const handler = createEditor({ env, request: async (url: string, options: RequestInit) => {
    calls.push(url);
    if (options.method === 'GET') return new Response(bytes);
    writes++;
    const payload = JSON.parse(String(options.body));
    return Response.json({}, { status: payload.branch !== 'main' ? 400 : writes === 1 ? 201 : 422 });
  } });
  const cookie = (await login(handler)).headers['set-cookie'].split(';')[0];
  const upload = { action: 'upload', name: 'New background.webp', data: bytes.toString('base64') };
  expect((await send(handler, upload)).status).toBe(401);
  const saved = await send(handler, upload, { cookie });
  expect(saved.status).toBe(200);
  const { url } = saved.json();
  const previewUrl = '/api/editor?asset=' + encodeURIComponent(url);
  expect((await send(handler, undefined, { url: previewUrl })).status).toBe(401);
  expect((await send(handler, undefined, { url: previewUrl, cookie })).bytes).toEqual(bytes);
  expect((await send(handler, upload, { cookie })).json()).toEqual({ url });
  const file = 'https://api.github.com/repos/AdrianMartinez2019/Keiken_web/contents/public' + url;
  expect(calls).toEqual([file, file + '?ref=main', file, file + '?ref=main']);
});

test('only a signed-in editor may request a scoped film upload to Keiken storage', async () => {
  const storage = { ...env, BLOB_STORE_ID: 'store_example', BLOB_WEBHOOK_PUBLIC_KEY: 'test-key' };
  const granted: object[] = [];
  const now = Date.now();
  const handler = createEditor({
    env: storage, now: () => now,
    signFilm: async (_req: unknown, _payload: unknown, options: object) => {
      granted.push(options);
      return { type: 'blob.generate-presigned-url', presignedUrlPayload: { signature: 'test-upload' } };
    },
  });
  const pathname = 'films/desktop/keiken-' + 'a'.repeat(32) + '.mp4';
  const ticket = (overrides: object = {}) => ({
    type: 'blob.generate-presigned-url',
    payload: { pathname, clientPayload: '12500000', multipart: true, ...overrides },
  });
  expect((await send(handler, ticket())).status).toBe(401);
  const cookie = (await login(handler)).headers['set-cookie'].split(';')[0];
  expect((await send(handler, ticket(), { cookie, headers: { origin: 'https://other.example' } })).status).toBe(403);
  for (const bad of ['file.mp4', pathname + '.js', 'films/mobile/../' + pathname, pathname.replace('desktop', 'secret')]) {
    expect((await send(handler, ticket({ pathname: bad }), { cookie })).status).toBe(400);
  }
  expect((await send(handler, ticket({ clientPayload: '25000001' }), { cookie })).status).toBe(413);
  expect((await send(handler, ticket({ clientPayload: '80000001', pathname: pathname.replace('desktop','project') }), { cookie })).status).toBe(413);
  expect(granted).toHaveLength(0);
  const signed = await send(handler, ticket(), { cookie });
  expect(signed.status).toBe(200);
  expect(signed.json().presignedUrlPayload.signature).toBe('test-upload');
  expect(granted).toEqual([{ pathname, operations: ['put'], allowedContentTypes: ['video/mp4'],
    maximumSizeInBytes: 12500000, validUntil: now + 30 * 60 * 1000 }]);
  const unconfigured = createEditor({ env });
  expect((await send(unconfigured, ticket(), { cookie })).status).toBe(503);
});

test('Studio can save and reopen Keiken video URLs, while unrelated stores and query strings are rejected', async () => {
  let content = seed();
  const handler = createEditor({ localStore: {
    read: async () => ({ content, revision: 'v1' }),
    save: async (bytes: Buffer) => { content = JSON.parse(bytes.toString()); return 'v2'; },
  } });
  const edits = seed();
  const url = (kind: string) => 'https://rf2elumnijeswkbe.public.blob.vercel-storage.com/films/' + kind + '/keiken-' + 'a'.repeat(32) + '.mp4';
  edits.hero.src = url('desktop');
  edits.hero.videoSources = [{ src: url('mobile'), type: 'video/mp4', media: '(max-width: 767px)' }];
  edits.projects[0].film = url('project');
  const save = () => send(handler, { action: 'save', revision: 'v1', content: edits }, { local: true });
  expect((await save()).status).toBe(200);
  expect((await send(handler, undefined, { local: true })).json().content).toEqual(edits);
  for (const invalid of [url('desktop').replace('rf2elumnijeswkbe', 'other'), url('desktop')+'?query', url('project/..')]) {
    edits.hero.src = invalid;
    expect((await save()).status).toBe(400);
  }
});

test('editors can publish but only the owner can manage or revoke accounts', async () => {
  const store = temporaryUsers();
  const handler = createEditor({
    env, userStore: store,
    request: async (_url: string, options: RequestInit) => Response.json(
      options.method === 'GET' ? { sha: 'one', content: seedBytes.toString('base64') } : { content: { sha: 'two' } }
    ),
  });
  const ownerCookie = (await login(handler)).headers['set-cookie'].split(';')[0];
  const manage = async (action: string, extra = {}) => send(handler, { action, ...extra }, { cookie: ownerCookie });
  expect((await send(handler, { action: 'users' })).status).toBe(401);
  const blank = (await manage('users')).json();
  const email = 'editor@example.org';
  const name = 'Keiken Editor';
  const input = { revision: blank.revision, name, email: email.toUpperCase() };
  expect((await manage('createUser', { ...input, email: 'invalid' })).status).toBe(400);
  const created = (await manage('createUser', input)).json();
  expect(created.users).toHaveLength(1);
  const [{ id }] = created.users;
  expect(created.users[0]).toMatchObject({ name, email });
  expect(Object.keys(created.users[0]).sort()).toEqual(['createdAt', 'email', 'id', 'name']);
  expect(typeof created.password === 'string' && created.password.length >= 24).toBeTruthy();
  expect(JSON.stringify(await store.read()).includes(created.password)).toBe(false);
  expect((await manage('users')).json()).toEqual({ users: created.users, revision: created.revision });
  expect((await manage('createUser', input)).status).toBe(409);
  expect((await manage('createUser', { ...input, revision: created.revision })).status).toBe(409);
  expect((await manage('removeUser', { id: 'owner', revision: created.revision })).status).toBe(404);
  const signIn = (password: string) => send(handler, { action: 'login', email, password });
  const current = (await signIn(created.password)).headers['set-cookie'].split(';')[0];
  const read = (cookie: string) => send(handler, undefined, { cookie });
  expect((await read(current)).json().user).toMatchObject({ name, email, role: 'editor' });
  for (const action of ['users', 'createUser', 'resetUser', 'removeUser']) {
    expect((await send(handler, { action, id, revision: created.revision }, { cookie: current })).status).toBe(403);
  }
  expect((await send(handler, { action: 'save', content: seed(), revision: 'one' }, { cookie: current })).status).toBe(200);
  const reset = (await manage('resetUser', { id, revision: created.revision })).json();
  expect(reset.password !== created.password).toBeTruthy();
  expect((await read(current)).status).toBe(401);
  expect((await signIn(created.password)).status).toBe(401);
  const renewed = (await signIn(reset.password)).headers['set-cookie'].split(';')[0];
  expect((await read(renewed)).status).toBe(200);
  const removed = await manage('removeUser', { id, revision: reset.revision });
  expect(removed.json().users).toEqual([]);
  expect((await read(renewed)).status).toBe(401);
  expect((await signIn(reset.password)).status).toBe(401);
  expect((await read(ownerCookie)).json().user.role).toBe('owner');
});

test('private directory failures leave the owner in control and never write user data to the website', async () => {
  const handler = createEditor({ env, request: async () => Response.json({ sha: 'v1', content: seedBytes.toString('base64') }) });
  const cookie = (await login(handler)).headers['set-cookie'].split(';')[0];
  expect((await send(handler, { action: 'users' }, { cookie })).status).toBe(503);
  expect((await send(handler, undefined, { cookie })).json().user.role).toBe('owner');
});

test('the private directory supports create, reset and removal in one session without a refresh', async () => {
  let file = '';
  let writes = 0;
  const etag = () => '"private-' + writes + '"';
  const store = privateUsers('store_test', async () => ({
    get: async (_name: string, options: object) => {
      expect(options).toMatchObject({ storeId: 'store_test', access: 'private', useCache: false });
      return file ? { stream: new Response(file).body, blob: { etag: etag(), size: file.length } } : null;
    },
    put: async (_name: string, bytes: string, options: object) => {
      expect(options).toMatchObject({ storeId: 'store_test', access: 'private',
        ...(writes ? { ifMatch: etag() } : { allowOverwrite: false }) });
      file = bytes;
      writes++;
    },
    BlobPreconditionFailedError: class extends Error {},
  }));
  const handler = createEditor({ env, userStore: store });
  const cookie = (await login(handler)).headers['set-cookie'].split(';')[0];
  const manage = async (body: object) => {
    const result = await send(handler, body, { cookie });
    expect(result.status).toBe(200);
    return result.json();
  };
  const { revision } = await manage({ action: 'users' });
  const added = await manage({ action: 'createUser', name: 'Editor', email: 'web@example.org', revision });
  const id = added.users[0].id;
  const reset = await manage({ action: 'resetUser', id, revision: added.revision });
  expect(reset.revision).not.toBe(added.revision);
  const removed = await manage({ action: 'removeUser', id, revision: reset.revision });
  expect(removed.users).toEqual([]);
  expect(file).toBe('[]');
  expect(writes).toBe(3);
});
