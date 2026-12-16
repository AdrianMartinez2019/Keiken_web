import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { BlobSource, Input, MP4 } from 'mediabunny';
import { prepareFilm } from '../src/admin/prepareFilm';

function fixture() {
  const bytes = readFileSync('public/video/projects/westfield-rebrand.mp4');
  return new File([bytes], 'Demo.MP4', { type: 'video/mp4' });
}

test('Studio keeps full-length project sound and makes silent, fast-start hero copies', async () => {
  const file = fixture();
  for (const kind of ['desktop', 'mobile', 'project'] as const) {
    const progress: number[] = [];
    const result = await prepareFilm(file, kind, new AbortController().signal, value => progress.push(value));
    expect(progress.at(-1)).toBe(1);
    expect(progress.every((v, i) => i === 0 || v > progress[i - 1])).toBeTruthy();
    expect(result.ratio).toBe('16 / 9');
    expect(result.file.type).toBe('video/mp4');
    const bytes = Buffer.from(await result.file.arrayBuffer());
    expect(bytes.indexOf('moov')).toBeGreaterThan(0);
    expect(bytes.indexOf('moov')).toBeLessThan(bytes.indexOf('mdat'));
    const input = new Input({ formats: [MP4], source: new BlobSource(result.file) });
    try {
      const video = await input.getPrimaryVideoTrack();
      const audio = await input.getPrimaryAudioTrack();
      expect(await video?.getCodec()).toBe('avc');
      expect(await video?.computeDuration()).toBeCloseTo(10.04, 1);
      if (kind === 'project') expect(await audio?.getCodec()).toBe('aac');
      else expect(audio).toBeNull();
    } finally {
      input.dispose();
    }
  }
});

test('Studio rejects disguised files and cancels without returning a partial film', async () => {
  const controller = new AbortController();
  const bad = new File(['invalid'], 'fake.mp4', { type: 'video/mp4' });
  await expect(prepareFilm(bad, 'desktop', controller.signal, () => {})).rejects.toThrow(/H.264 MP4/);
  const canceled = prepareFilm(fixture(), 'project', controller.signal, fraction => {
    if (fraction > 0.1) controller.abort();
  });
  await expect(canceled).rejects.toMatchObject({ name: 'AbortError' });
});
