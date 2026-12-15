// Local dev only. POST one raw video/mp4 body. No filenames, URLs or shell
// commands are accepted. Only the verified, compressed MP4 enters public/.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtemp, mkdir, open, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { EditorError, requireSameOrigin } from '../server/editor.js';

const run = promisify(execFile);
const MAX_IN = 300_000_000;
const MAX_OUT = 35_000_000;
const tooLarge = () => new EditorError(413, 'Choose a video under 300 MB.');
const invalid = () => new EditorError(422, 'Choose a playable MP4 with a video track and a known duration.');
const gcd = (x, y) => y ? gcd(y, x % y) : x;

async function receive(req, dir) {
  const file = await open(join(dir, 'source.mp4'), 'wx', 0o600);
  try {
    let size = 0;
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
      size += chunk.length;
      if (size > MAX_IN) throw tooLarge();
      await file.writeFile(chunk);
    }
    if (!size) throw invalid();
  } finally {
    await file.close();
  }
}

// Force the MOV demuxer for both tools. Disable external media references and
// network protocols, and keep all paths relative to the private conversion folder.
const input = ['-protocol_whitelist', 'file', '-f', 'mov', '-enable_drefs', '0', '-use_absolute_path', '0'];
async function probe(cwd, file) {
  const { stdout } = await run('ffprobe', [
    '-v', 'error', ...input, '-select_streams', 'V:0', '-show_entries',
    'stream=width,height,duration,sample_aspect_ratio:stream_side_data=rotation:format=duration',
    '-of', 'json', file,
  ], { cwd, timeout: 20_000 });
  const info = JSON.parse(stdout);
  const video = info.streams?.[0];
  const seconds = Number(video?.duration ?? info.format?.duration);
  if (!video?.width || !video.height || !Number.isFinite(seconds) || seconds <= 0) throw invalid();
  return { ...video, seconds };
}

async function optimize(cwd, root) {
  const source = await probe(cwd, 'source.mp4');
  const [x, y] = (source.sample_aspect_ratio || '').split(':').map(Number);
  let width = source.width * (x && y ? x / y : 1);
  let height = source.height;
  // FFmpeg applies phone rotation automatically before scaling.
  if (source.side_data_list?.some(d => Math.abs(d.rotation) % 180 === 90)) [width, height] = [height, width];
  const edge = width / height >= 2 ? 1920 : 1280;
  const factor = Math.min(1, edge / Math.max(width, height));
  const w = 2 * Math.round(width * factor / 2);
  const h = 2 * Math.round(height * factor / 2);
  if (!w || !h) throw invalid();

  // Reserve space for AAC and the container, then check actual output size
  // and duration so a file cut short by the safety limit never goes live.
  const rate = Math.min(4800, Math.max(128, Math.floor(240000 / source.seconds - 132)));
  await run('ffmpeg', [
    '-nostdin', '-v', 'error', '-xerror', '-threads', '3', ...input, '-i', 'source.mp4',
    '-map', '0:V:0', '-map', '0:a:0?', '-map_metadata', '-1', '-map_metadata:s', '-1',
    '-map_chapters', '-1', '-sn', '-dn', '-vf', `scale=${w}:${h}:flags=lanczos,setsar=1`,
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-threads:v', '4', '-preset', 'fast',
    '-fpsmax', '30', '-crf', '24', '-maxrate', rate + 'k', '-bufsize', rate * 2 + 'k',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '2', '-ar', '48000', '-fflags', '+bitexact',
    '-movflags', '+faststart', '-write_tmcd', '0', '-fs', String(MAX_OUT), 'web.mp4',
  ], { cwd, timeout: 600_000, killSignal: 'SIGKILL' });

  const output = join(cwd, 'web.mp4');
  const video = await probe(cwd, 'web.mp4');
  if ((await stat(output)).size > MAX_OUT || Math.abs(video.seconds - source.seconds) > 0.5)
    throw new EditorError(413, 'This film could not fit in 35 MB without cutting it short. Choose a shorter edit.');
  const bytes = await readFile(output);
  const hash = createHash('sha256').update(bytes).digest('hex');
  const folder = join(root, 'public/video/uploads');
  await mkdir(folder, { recursive: true });
  const target = join(folder, hash + '.mp4');
  try {
    await writeFile(target, bytes, { flag: 'wx' });
  } catch (err) {
    if (err.code !== 'EEXIST' || !bytes.equals(await readFile(target))) throw err;
  }
  const divisor = gcd(video.width, video.height);
  return { url: '/video/uploads/' + hash + '.mp4', ratio: `${video.width / divisor} / ${video.height / divisor}` };
}

export function createVideoUpload(root) {
  let busy = false;
  return async (req, res) => {
    res.removeHeader('Access-Control-Allow-Origin');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    try {
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'POST');
        throw new EditorError(405, 'Use POST to upload a video.');
      }
      requireSameOrigin(req, true);
      if (req.headers['content-type'] !== 'video/mp4') throw new EditorError(415, 'Choose an MP4 video.');
      if (Number(req.headers['content-length']) > MAX_IN) throw tooLarge();
      if (busy) throw new EditorError(429, 'Wait for the current video to finish.');
      busy = true;
      let dir;
      let result;
      try {
        dir = await mkdtemp(join(tmpdir(), 'keiken-video-'));
        await receive(req, dir);
        result = await optimize(dir, root);
      } finally {
        busy = false;
        if (dir) await rm(dir, { recursive: true, force: true });
      }
      res.statusCode = 200;
      res.end(JSON.stringify(result));
    } catch (err) {
      let issue = err;
      if (!(issue instanceof EditorError)) {
        issue = err.code === 'ENOENT' ? new EditorError(503, 'Install FFmpeg and ffprobe to optimize videos locally.')
          : err.killed ? new EditorError(408, 'Video conversion took too long. Try a shorter clip.')
          : invalid();
      }
      res.statusCode = issue.status;
      res.end(JSON.stringify({ error: issue.message }));
    }
  };
}
