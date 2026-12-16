import { BlobSource, BufferSource, BufferTarget, Conversion, Input, MP4, Mp4OutputFormat, Output, Quality } from 'mediabunny';

type FilmKind = 'desktop' | 'mobile' | 'project';

const limits = {
  desktop: { bytes: 25_000_000, edge: 1920, bitrate: 4_800_000 },
  mobile: { bytes: 25_000_000, edge: 1280, bitrate: 2_500_000 },
  project: { bytes: 80_000_000, edge: 1920, bitrate: 6_000_000 },
};

const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : a;

class FilmError extends Error {}

// Loaded only when the hosted editor imports a film. Read the source in chunks
// and reserve the MP4 index up front so playback can start before the file ends.
export async function prepareFilm(
  file: File,
  kind: FilmKind,
  signal: AbortSignal,
  onProgress: (fraction: number) => void,
): Promise<{ file: Blob; ratio: string }> {
  signal.throwIfAborted();
  if (!file.size || file.size > 300_000_000 || !/\.mp4$/i.test(file.name)) {
    throw new FilmError('Choose an MP4 up to 300 MB.');
  }
  const { bytes, edge, bitrate } = limits[kind];
  const hint = `Export an H.264 MP4${kind === 'project' ? ' with AAC audio' : ''} under ${bytes / 1_000_000} MB, up to ${edge}px on the longest side.`;
  const tooLarge = () => new FilmError(`The web copy is too large. ${hint}`);
  const input = new Input({ formats: [MP4], source: new BlobSource(file) });
  try {
    const video = await input.getPrimaryVideoTrack();
    const audio = kind === 'project' ? await input.getPrimaryAudioTrack() : null;
    if (!video) throw new FilmError('Choose an MP4 with a video track.');
    const [width, height, duration, codec] = await Promise.all([
      video.getDisplayWidth(), video.getDisplayHeight(), video.computeDuration(), video.getCodecParameterString(),
    ]);
    if (!width || !height || !Number.isFinite(duration) || duration <= 0) {
      throw new FilmError('Choose a playable MP4 with a known duration.');
    }
    signal.throwIfAborted();

    // Preserve compatible AVC and AAC packets. WebCodecs is only needed if a
    // track needs conversion, scaling or a lower bitrate to fit the budget.
    const scale = Math.min(1, edge / Math.max(width, height));
    const highBitrate = file.size * 8 / duration > bitrate * 1.5;
    const transcode = scale < 1 || file.size > bytes || highBitrate || !/^avc[13]\.(42|4d|58|64)/i.test(codec || '');
    const encodeAudio = audio && await audio.getCodec() !== 'aac';
    const audioRate = audio ? (encodeAudio ? 128_000 : await audio.getAverageBitrate() || 192_000) : 0;
    const budget = Math.floor(bytes * 8 * 0.9 / duration - audioRate);
    if (transcode && budget < 150_000) throw new FilmError(`This film is too long to compress here. ${hint}`);
    const fps = transcode ? (await video.computePacketStats(120)).averagePacketRate : 0;
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'reserve' }), target });
    const conversion = await Conversion.init({
      input, output, tracks: 'primary', tags: {}, showWarnings: false,
      video: transcode ? {
        codec: 'avc', width: Math.max(2, Math.round(width * scale / 2) * 2),
        height: Math.max(2, Math.round(height * scale / 2) * 2), fit: 'contain',
        quality: new Quality({ bitrate: Math.min(bitrate, budget) }),
        frameRate: fps > 30.1 ? 30 : undefined,
      } : { codec: 'avc' },
      audio: !audio ? { discard: true } : {
        codec: 'aac', quality: encodeAudio ? new Quality({ bitrate: 128_000 }) : undefined,
      },
    });
    if (!conversion.isValid || !conversion.utilizedTracks.includes(video)
      || (audio && !conversion.utilizedTracks.includes(audio))) {
      throw new FilmError(`This browser could not convert the film. ${hint}`);
    }
    let previous = -1;
    conversion.onProgress = fraction => {
      const percent = Math.min(99, Math.floor(fraction * 100));
      if (percent > previous && !signal.aborted) {
        previous = percent;
        onProgress(percent / 100);
      }
    };
    const cancel = () => { void conversion.cancel().catch(() => {}); };
    // Stop a variable-bitrate encoder that overshoots the estimate before it
    // can consume the browser's remaining memory on a long clip.
    let overflow = false;
    target.on('write', ({ end }) => {
      if (end > bytes && !overflow) {
        overflow = true;
        cancel();
      }
    });
    signal.throwIfAborted();
    signal.addEventListener('abort', cancel, { once: true });
    try {
      await conversion.execute();
    } catch (error) {
      if (overflow) throw tooLarge();
      throw error;
    } finally {
      signal.removeEventListener('abort', cancel);
    }
    signal.throwIfAborted();
    const buffer = target.buffer;
    if (!buffer?.byteLength || buffer.byteLength > bytes) throw tooLarge();
    // Verify the final timeline and read the actual display size after phone
    // rotation and encoder rounding. Never publish a partial conversion.
    const result = new Input({ formats: [MP4], source: new BufferSource(buffer) });
    try {
      const track = await result.getPrimaryVideoTrack();
      const sound = await result.getPrimaryAudioTrack();
      if (!track || await track.getCodec() !== 'avc'
        || Math.abs(await track.computeDuration() - duration) > 0.5
        || (audio ? await sound?.getCodec() !== 'aac' : sound !== null)) {
        throw new FilmError(`The full film could not be prepared. ${hint}`);
      }
      const w = await track.getDisplayWidth();
      const h = await track.getDisplayHeight();
      const divisor = gcd(w, h);
      signal.throwIfAborted();
      onProgress(1);
      return { file: new Blob([buffer], { type: 'video/mp4' }), ratio: `${w / divisor} / ${h / divisor}` };
    } finally {
      result.dispose();
    }
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof FilmError) throw error;
    throw new FilmError(`This browser could not read or convert the film. ${hint}`);
  } finally {
    input.dispose();
  }
}
