import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { expect, test } from '@playwright/test';
import editorDev from '../scripts/editor-dev.mjs';
import { createVideoUpload } from '../scripts/editor-video.mjs';

const installed = ['ffmpeg', 'ffprobe'].every(tool => spawnSync(tool, ['-version']).status === 0);
const validHeaders = { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'video/mp4' };

async function send(handler: ReturnType<typeof createVideoUpload>, data: Buffer, headers = {}, address = '127.0.0.1', method = 'POST') {
  const req = Object.assign(Readable.from([data.subarray(0, 23), data.subarray(23)]), {
    method, headers: { ...validHeaders, ...headers }, socket: { remoteAddress: address },
  });
  let body = '';
  const responseHeaders: Record<string, string> = {};
  const res = {
    statusCode: 0, setHeader(k: string, v: string) { responseHeaders[k] = v; },
    removeHeader(k: string) { delete responseHeaders[k]; }, end(s: string) { body = s; },
  };
  await handler(req, res);
  expect(responseHeaders['Content-Type']).toContain('application/json');
  expect(responseHeaders['Cache-Control']).toBe('no-store');
  return { status: res.statusCode, ...JSON.parse(body) };
}

test('video uploads are mounted only in local development and reject foreign or invalid writes', async () => {
  const use = () => { throw new Error('Mounted outside development'); };
  editorDev().configureServer({ config: { mode: 'production' }, middlewares: { use } });
  const root = await mkdtemp(join(tmpdir(), 'keiken-video-test-'));
  try {
    const upload = createVideoUpload(root);
    const empty = Buffer.alloc(0);
    expect((await send(upload, empty, {}, '::1', 'GET')).status).toBe(405);
    expect((await send(upload, empty, { origin: '' })).status).toBe(403);
    expect((await send(upload, empty, { origin: 'http://localhost:9999' })).status).toBe(403);
    expect((await send(upload, empty, { host: 'example.org', origin: 'http://example.org' })).status).toBe(403);
    expect((await send(upload, empty, { 'x-forwarded-host': 'localhost:5173' })).status).toBe(403);
    expect((await send(upload, empty, {}, '192.0.2.11')).status).toBe(403);
    expect((await send(upload, empty, { 'content-type': 'application/json' })).status).toBe(415);
    expect((await send(upload, empty, { 'content-length': '300000001' })).status).toBe(413);
    expect((await send(upload, empty)).status).toBe(422);
    if (installed) expect((await send(upload, Buffer.from('plain text'))).status).toBe(422);
    expect(await readdir(root)).toEqual([]);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('MP4 uploads optimize panoramic and vertical footage, strip metadata, preserve audio and deduplicate', async () => {
  test.skip(!installed, 'This development-only conversion needs FFmpeg and ffprobe.');
  const root = await mkdtemp(join(tmpdir(), 'keiken-video-test-'));
  try {
    const upload = createVideoUpload(root);
    const fixture = join(root, 'test.mp4');
    for (const [size, w, h, ratio, sound] of [
      ['2048x640', 1920, 600, '16 / 5', true],
      ['900x1600', 720, 1280, '9 / 16', false],
    ] as const) {
      execFileSync('ffmpeg', [
        '-nostdin', '-v', 'error', '-y', '-f', 'lavfi', '-i', `color=c=blue:s=${size}:r=12:d=1`,
        ...(sound ? ['-f', 'lavfi', '-i', 'sine=d=1', '-c:a', 'aac'] : []),
        '-c:v', 'libx264', '-preset', 'ultrafast', '-metadata', 'title=Test original', fixture,
      ]);
      const source = await readFile(fixture);
      const result = await send(upload, source, { 'content-disposition': 'attachment; filename="external.mp4"' });
      expect(result.status, result.error).toBe(200);
      expect(result.ratio).toBe(ratio);
      expect(result.url).toMatch(/^\/video\/uploads\/[a-f0-9]{64}\.mp4$/);
      const path = join(root, 'public', result.url);
      const optimized = await readFile(path);
      expect(result.url).toContain(createHash('sha256').update(optimized).digest('hex'));
      expect(optimized.equals(source)).toBe(false);
      expect(optimized.byteLength).toBeLessThanOrEqual(35_000_000);
      expect(optimized.indexOf('moov')).toBeGreaterThan(0);
      expect(optimized.indexOf('moov')).toBeLessThan(optimized.indexOf('mdat'));
      const info = JSON.parse(execFileSync('ffprobe', [
        '-v', 'error', '-protocol_whitelist', 'file', '-f', 'mov', '-show_streams', '-show_format', '-of', 'json', path,
      ], { encoding: 'utf8' }));
      expect(info.streams[0]).toMatchObject({ codec_name: 'h264', pix_fmt: 'yuv420p', width: w, height: h });
      expect(Number(info.format.duration)).toBeCloseTo(1, 1);
      expect(info.format.tags.title).toBeUndefined();
      expect(info.streams).toHaveLength(sound ? 2 : 1);
      if (sound) expect(info.streams[1].codec_name).toBe('aac');
      expect((await send(upload, source)).url).toBe(result.url);
    }
    expect(await readdir(join(root, 'public/video/uploads'))).toHaveLength(2);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
