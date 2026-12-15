import { useState, createContext, useContext, useRef, useLayoutEffect, useEffect, type ReactNode } from 'react';
import type { Website } from '../editorial';

export type Language = 'EN' | 'PL';
export interface EditorProps {
  data: Website;
  lang: Language;
  change: (next: Website) => void;
  preview: (path: string) => void;
}
export const Library = createContext<string[]>([]);
export const Source = createContext<'local' | 'github'>('local');

export async function api<T>(body?: object): Promise<T> {
  const response = await fetch('/api/editor', {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  if (!response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Start the editor with npm run dev or open it on the configured Vercel site.');
  const result = await response.json();
  if (!response.ok)
    throw Object.assign(new Error(result.error || 'The editor could not connect. Please try again.'), {
      status: response.status,
    });
  return result;
}

export function Text({
  label,
  value,
  onChange,
  long = false,
  type = 'text',
  hint,
  placeholder,
}: {
  label: string;
  value?: string;
  onChange: (value: string) => void;
  long?: boolean;
  type?: string;
  hint?: string;
  placeholder?: string;
}) {
  const props = {
    value: value ?? '',
    placeholder,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(event.target.value),
  };
  return (
    <label className="ed-field">
      <span>{label}</span>
      {long ? (
        <textarea rows={Math.min(9, Math.max(3, Math.ceil((value?.length ?? 0) / 68)))} {...props} />
      ) : (
        <input type={type} {...props} />
      )}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog ref={ref} className="ed-dialog" aria-label={title} onCancel={close}>
      <div className="ed-row">
        <h2>{title}</h2>
        <button aria-label="Close" className="ed-btn" onClick={close}>
          ×
        </button>
      </div>
      {children}
    </dialog>
  );
}

async function asWebp(file: File) {
  if (!/^image\/(png|jpeg|webp|avif)$/.test(file.type) || file.size > 25_000_000)
    throw new Error('Choose a JPEG, PNG, WebP or AVIF under 25 MB.');
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 2400 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  for (const quality of [0.87, 0.8, 0.72]) {
    const url = canvas.toDataURL('image/webp', quality);
    if (url.startsWith('data:image/webp;base64,') && url.length < 3_700_000) return url.split(',')[1];
  }
  throw new Error('The file could not be converted. Try a smaller image in a browser with WebP support.');
}

export function assetUrl(url: string, mode: string) {
  return mode === 'github' && url.startsWith('/uploads/') ? '/api/editor?asset=' + encodeURIComponent(url) : url;
}

export function ImageField({
  label,
  value,
  srcSet,
  onChange,
  optional = false,
}: {
  label: string;
  value: string;
  srcSet?: string;
  onChange: (url: string) => void;
  optional?: boolean;
}) {
  const library = useContext(Library);
  const mode = useContext(Source);
  const [choose, setChoose] = useState(false);
  const [query, setQuery] = useState('');
  const [upload, setUpload] = useState(false);
  const [error, setError] = useState('');
  const latest = useRef(onChange);
  useLayoutEffect(() => {
    latest.current = onChange;
    return () => {
      latest.current = () => {};
    };
  }, [onChange]);
  const picker = useRef<HTMLInputElement>(null);
  const clean = (url: string) =>
    url
      .split('/')
      .pop()!
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]/g, ' ');
  async function send(file: File) {
    setUpload(true);
    setError('');
    try {
      const data = await asWebp(file);
      const answer = await api<{ url: string }>({
        action: 'upload',
        name: file.name.replace(/\.[^.]+$/, '.webp'),
        data,
      });
      latest.current(answer.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not upload image.');
    } finally {
      setUpload(false);
    }
  }
  return (
    <div className="ed-image">
      <div className="ed-field">
        <span>{label}</span>
      </div>
      <div className="ed-image-row">
        {value && (
          <img
            loading="lazy"
            decoding="async"
            alt={clean(value)}
            src={assetUrl(value, mode)}
            srcSet={srcSet}
            sizes={srcSet ? '64px' : undefined}
          />
        )}
        <div className="ed-actions">
          <button
            className="ed-btn"
            disabled={upload}
            onClick={() => {
              setChoose(true);
              setQuery('');
            }}
          >
            Choose image
          </button>
          <button className="ed-btn" disabled={upload} onClick={() => picker.current?.click()}>
            {upload ? 'Optimizing…' : 'Upload'}
          </button>
          <input
            ref={picker}
            type="file"
            hidden
            aria-label={'Upload ' + label}
            accept="image/png,image/jpeg,image/webp,image/avif"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (file) void send(file);
            }}
          />
          {optional && value && (
            <button className="ed-btn danger" disabled={upload} onClick={() => onChange('')}>
              Remove
            </button>
          )}
        </div>
      </div>
      {mode === 'github' && <small>Uploads are saved to the public repository immediately.</small>}
      {error && <p role="alert">{error}</p>}
      {choose && (
        <Dialog title="Choose an image" close={() => setChoose(false)}>
          <Text label="Find an image" placeholder="Search by name" value={query} onChange={setQuery} />
          <div className="ed-library">
            {library
              .filter((url) => clean(url).toLowerCase().includes(query.trim().toLowerCase()))
              .map((url) => (
                <button
                  key={url}
                  title={clean(url)}
                  onClick={() => {
                    onChange(url);
                    setChoose(false);
                    setError('');
                  }}
                >
                  <img loading="lazy" src={assetUrl(url, mode)} alt={clean(url)} />
                </button>
              ))}
          </div>
        </Dialog>
      )}
    </div>
  );
}

const labels: Record<string, string> = {
  ctaWork: 'Work button',
  ctaTalk: 'Contact button',
  sub: 'Supporting line',
  reel: 'Reel label',
  strip: 'Location line',
  title: 'Heading',
  body: 'Description',
  meta: 'Page titles',
  intro: 'Introduction',
  eyebrow: 'Section label',
  index: 'Number',
  day: 'Timing',
  kicker: 'Closing line',
  galleryPlaceholder: 'Gallery label',
  hero: 'Opening film',
  alt: 'Image description',
  cta: 'Call to action',
  href: 'Link',
  src: 'File',
  how: 'How it works',
  diffs: 'Benefits',
  nav: 'Navigation',
  seo: 'Search descriptions',
  talk: 'Contact banner',
  rail: 'More projects',
  notFound: 'Page not found',
  band: 'Photo banner',
  statsLabel: 'Statistics label',
  about: 'About Keiken',
  subheading: 'Supporting text',
};
export function caption(key: string) {
  return (
    labels[key] ??
    key.replace(/([a-z])([A-Z])/g, (_, a, b) => a + ' ' + b.toLowerCase()).replace(/^./, (c) => c.toUpperCase())
  );
}

// Structured editing for the two language dictionaries. No raw JSON editing is needed.
export function CopyFields({
  label,
  value,
  onChange,
}: {
  label: string;
  value: unknown;
  onChange: (v: unknown) => void;
}) {
  if (typeof value === 'string')
    return (
      <Text
        label={label}
        value={value}
        long={value.length > 90 || ['Description', 'Introduction', 'Statement', 'Lead', 'Paragraph'].includes(label)}
        onChange={onChange}
      />
    );
  if (typeof value === 'number')
    return <Text label={label} type="number" value={String(value)} onChange={(v) => onChange(Number(v))} />;
  if (!value || typeof value !== 'object') return null;
  if (Array.isArray(value))
    return (
      <div className="ed-stack">
        {value.map((v, i) => (
          <div className={typeof v === 'object' ? 'ed-nested' : ''} key={i}>
            {typeof v === 'object' && (
              <h3>
                {label} {i + 1}
              </h3>
            )}
            <CopyFields
              label={label + ' ' + (i + 1)}
              value={v}
              onChange={(item) => onChange(value.map((x, j) => (i === j ? item : x)))}
            />
          </div>
        ))}
      </div>
    );
  return (
    <div className="ed-stack">
      {Object.entries(value).map(([k, v]) => (
        <CopyFields key={k} value={v} label={caption(k)} onChange={(item) => onChange({ ...value, [k]: item })} />
      ))}
    </div>
  );
}

export function FilmUpload({
  onSelect,
  label = 'Upload MP4',
}: {
  onSelect: (url: string, ratio: string) => void;
  label?: string;
}) {
  const mode = useContext(Source);
  const input = useRef<HTMLInputElement>(null);
  const latest = useRef(onSelect);
  useLayoutEffect(() => {
    latest.current = onSelect;
    return () => {
      latest.current = () => {};
    };
  }, [onSelect]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (mode !== 'local') return null;
  async function send(file: File) {
    setError('');
    if (file.size > 300_000_000 || !file.name.toLowerCase().endsWith('.mp4')) {
      setError('Choose an MP4 up to 300 MB.');
      return;
    }
    setBusy(true);
    try {
      const response = await fetch('/api/editor-video', {
        method: 'POST',
        headers: { 'Content-Type': 'video/mp4' },
        body: file,
      });
      const result = await response.json();
      if (!response.ok || !result.url)
        throw new Error(result.error || 'Could not process this film. Please try another MP4.');
      latest.current(result.url, result.ratio);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not process this film.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="ed-stack">
      <input
        type="file"
        accept="video/mp4"
        ref={input}
        hidden
        aria-label={label + ' file'}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) void send(file);
        }}
      />
      <div className="ed-actions">
        <button className="ed-btn" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Optimizing film…' : label}
        </button>
        <span className="ed-hint">
          {busy
            ? 'Keep this section open until processing finishes.'
            : 'Up to 300 MB. A web copy is created locally.'}
        </span>
      </div>
      {error && <div role="alert">{error}</div>}
    </div>
  );
}
