import { useContext, useState } from 'react';
import { type EditorProps, FilmActivity, filmName, FilmUpload, ImageField, Source, Text, assetUrl, caption, CopyFields } from './Fields';
import type { Dict, Website } from '../editorial';

export function Block({
  label,
  children,
  open = false,
}: {
  label: string;
  children: React.ReactNode;
  open?: boolean;
}) {
  return (
    <details className="ed-fold" open={open || undefined}>
      <summary>{label}</summary>
      <div className="ed-stack">{children}</div>
    </details>
  );
}

export function CopyPanel({
  model,
  groups,
  firstOpen = false,
}: {
  model: EditorProps;
  groups: (keyof Dict)[];
  firstOpen?: boolean;
}) {
  const { data, lang, change } = model;
  return (
    <>
      {groups.map((key, i) => (
        <Block key={key} label={caption(key)} open={firstOpen && i === 0}>
          <CopyFields
            value={data.copy[lang][key]}
            label={caption(key)}
            onChange={(v) => change({ ...data, copy: { ...data.copy, [lang]: { ...data.copy[lang], [key]: v } } })}
          />
        </Block>
      ))}
    </>
  );
}

function FilmPicker({
  label,
  value,
  data,
  onSelect,
}: {
  label: string;
  value: string;
  data: Website;
  onSelect: (src: string) => void;
}) {
  const { busy } = useContext(FilmActivity);
  const urls = new Map([
    ['/video/reel-2026.h264.mp4', '2026 showreel'],
    ['/video/reel-2026-mobile.mp4', '2026 showreel · mobile'],
  ]);
  if (data.hero.src && !urls.has(data.hero.src)) urls.set(data.hero.src, filmName(data.hero.src));
  data.projects.forEach((p) => {
    if (p.film) urls.set(p.film, p.client + ' · ' + p.title);
  });
  return (
    <label className="ed-field">
      <span>{label}</span>
      <select value={value} disabled={busy} onChange={(e) => onSelect(e.target.value)}>
        {label.startsWith('Mobile') && <option value="">Use desktop film</option>}
        {value && !urls.has(value) && <option value={value}>{filmName(value)}</option>}
        {[...urls.entries()].map(([url, title]) => (
          <option key={url} value={url}>
            {title}
          </option>
        ))}
      </select>
    </label>
  );
}

export function HomeEditor({ model, go }: { model: EditorProps; go: (section: string) => void }) {
  const { data, lang, change } = model;
  const [tab, setTab] = useState('Hero');
  const mode = useContext(Source);
  const { busy } = useContext(FilmActivity);
  const { hero, band } = data;
  const copy = data.copy[lang].hero;
  const text = (values: Partial<Dict['hero']>) =>
    change({ ...data, copy: { ...data.copy, [lang]: { ...data.copy[lang], hero: { ...copy, ...values } } } });
  const film = (values: Partial<Website['hero']>) => change({ ...data, hero: { ...hero, ...values } });
  const mobile = hero.videoSources?.find((s) => s.media)?.src ?? '';
  const setMobile = (src: string) =>
    film({
      videoSources: [
        ...(src ? [{ src, media: '(max-width: 767px)', type: 'video/mp4' }] : []),
        ...(hero.videoSources?.filter((s) => !s.media) ?? []),
      ],
    });
  const setMain = (src: string) => film({ src, videoSources: [] });
  const poster = (src: string) =>
    film({
      posterSources: src
        ? [
            {
              srcSet: src,
              type: src.endsWith('.webp')
                ? 'image/webp'
                : src.endsWith('.svg')
                  ? 'image/svg+xml'
                  : src.endsWith('.png')
                    ? 'image/png'
                    : 'image/jpeg',
              media: '(max-width: 767px)',
            },
          ]
        : [],
    });
  return (
    <>
      <div className="ed-tabs">
        {['Hero', 'Film & posters', 'About & benefits', 'Other sections'].map((t) => (
          <button key={t} disabled={busy} aria-pressed={tab === t} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === 'Hero' && (
        <div className="ed-home">
          <div className="ed-stack">
            <section className="ed-panel ed-stack">
              <h2>Opening message</h2>
              {copy.title.map((line, i) => (
                <Text
                  key={i}
                  label={'Headline · line ' + (i + 1)}
                  value={line}
                  onChange={(v) => text({ title: copy.title.map((x, j) => (i === j ? v : x)) })}
                />
              ))}
              <Text label="Supporting line" value={copy.sub} onChange={(sub) => text({ sub })} />
              <div className="ed-grid">
                <Text label="Work button" value={copy.ctaWork} onChange={(ctaWork) => text({ ctaWork })} />
                <Text label="Contact button" value={copy.ctaTalk} onChange={(ctaTalk) => text({ ctaTalk })} />
              </div>
              <Text label="Reel label" value={copy.reel} onChange={(reel) => text({ reel })} />
              <Text label="Location line" value={copy.strip} onChange={(strip) => text({ strip })} />
            </section>
          </div>
          <div className="ed-stack ed-aside">
            <section className="ed-panel ed-showreel">
              <div className="ed-cover">
                <img src={assetUrl(hero.poster ?? '', mode)} alt="" />
                <span className="ed-film-label">{copy.reel}</span>
                <img className="ed-brand" src="/favicon.svg" alt="" />
                <div>
                  <strong>{copy.title.join('\n')}</strong>
                  <span>{copy.sub}</span>
                </div>
              </div>
              <div className="ed-row">
                <h3>Hero film</h3>
                <button className="ed-btn" onClick={() => setTab('Film & posters')}>
                  Edit film
                </button>
              </div>
            </section>
            <section className="ed-panel ed-stack">
              <div className="ed-row">
                <h3>Featured work</h3>
                <button className="ed-link" onClick={() => go('featured')}>
                  Edit selection
                </button>
              </div>
              <div className="ed-strip">
                {data.featured
                  .map((slug) => data.projects.find((p) => p.slug === slug))
                  .map(
                    (p) =>
                      p && (
                        <img key={p.slug} src={assetUrl(p.cover.src ?? '', mode)} alt={p.client} title={p.client} />
                      ),
                  )}
              </div>
            </section>
          </div>
        </div>
      )}
      {tab === 'Film & posters' && (
        <section className="ed-panel ed-stack">
          <div className="ed-row">
            <h2>Film & posters</h2>
            <button className="ed-btn" disabled={busy} onClick={() => setTab('Hero')}>
              Back to message
            </button>
          </div>
          <p className="ed-hint">
            The homepage plays without sound in both languages. Upload the main film first.
            It replaces any previous mobile version and plays on every screen unless you add a mobile cut.
          </p>
          <div className="ed-grid">
            <div className="ed-stack">
              <h3>Main film</h3>
              <video
                aria-label="Main film preview" className="ed-film" key={hero.src}
                controls playsInline muted src={hero.src}
                preload={hero.src?.startsWith('https:') ? 'metadata' : 'none'}
                poster={hero.src?.startsWith('https:') ? undefined : assetUrl(hero.poster ?? '', mode)}
              />
              <FilmUpload kind="desktop" label="Upload desktop film" onSelect={setMain} selected={hero.src} />
              <FilmPicker label="Desktop library" data={data} value={hero.src ?? ''} onSelect={setMain} />
            </div>
            <div className="ed-stack">
              <h3>Mobile film · optional</h3>
              {mobile ? (
                <video
                  aria-label="Mobile film preview" className="ed-film" key={mobile}
                  controls playsInline muted src={mobile}
                  preload={mobile.startsWith('https:') ? 'metadata' : 'none'}
                  poster={mobile.startsWith('https:') ? undefined : assetUrl(hero.posterSources?.[0]?.srcSet ?? hero.poster ?? '', mode)}
                />
              ) : <p className="ed-hint">Phones are using the main film. Add a separate cut for a different crop.</p>}
              <FilmUpload kind="mobile" label="Upload mobile film" onSelect={setMobile} selected={mobile} />
              <FilmPicker label="Mobile library" data={data} value={mobile} onSelect={setMobile} />
            </div>
          </div>
          {mode === 'local' && (
            <Block label="Advanced · website file paths">
              <Text label="Desktop MP4 path" value={hero.src} onChange={setMain} />
              <Text label="Mobile MP4 path" value={mobile} onChange={setMobile} />
            </Block>
          )}
          <h3>Poster images</h3>
          <p className="ed-hint">
            Choose a matching still for each new film. Visitors see the poster while the film loads
            or when they prefer reduced motion.
          </p>
          <Text label="Film description" value={hero.alt} onChange={(alt) => film({ alt })} />
          <ImageField
            label="Poster"
            value={hero.poster ?? ''}
            onChange={(value) => film({ poster: value, posterSources: [] })}
          />
          <ImageField
            label="Mobile poster"
            optional
            value={hero.posterSources?.[0]?.srcSet ?? ''}
            onChange={poster}
          />
        </section>
      )}
      {tab === 'About & benefits' && (
        <CopyPanel model={model} groups={['about', 'diffs', 'featured', 'rail', 'talk']} firstOpen />
      )}
      {tab === 'Other sections' && (
        <>
          <Block label="Statistics">
            <label className="ed-check">
              <input
                type="checkbox"
                checked={data.site.statsConfirmed}
                onChange={(e) => change({ ...data, site: { ...data.site, statsConfirmed: e.target.checked } })}
              />
              Show verified figures on the homepage
            </label>
            <CopyFields
              label="Statistic"
              value={data.copy[lang].stats}
              onChange={(v) =>
                change({ ...data, copy: { ...data.copy, [lang]: { ...data.copy[lang], stats: v as Dict['stats'] } } })
              }
            />
          </Block>
          <Block label="Wide photo">
            <ImageField
              label="Banner photograph"
              value={band.src ?? ''}
              optional
              onChange={(src) => change({ ...data, band: { ...band, src, srcSet: undefined } })}
            />
            <Text
              label="Image description"
              value={band.alt}
              onChange={(alt) => change({ ...data, band: { ...band, alt } })}
            />
          </Block>
          <CopyPanel model={model} groups={['band', 'statsLabel', 'how']} />
        </>
      )}
    </>
  );
}

export function ServicesEditor({ model }: { model: EditorProps }) {
  const { data, lang, change } = model;
  const rows = data.services[lang];
  const update = (from: number, to: number | null) => {
    const move = (items: typeof rows) => {
      const list = items.slice();
      const removed = list.splice(from, 1);
      if (to !== null) list.splice(to, 0, removed[0]);
      return list.map((item, i) => ({ ...item, index: String(i + 1).padStart(2, '0') }));
    };
    change({ ...data, services: { EN: move(data.services.EN), PL: move(data.services.PL) } });
  };
  const add = () => {
    const next = (l: 'EN' | 'PL') => [
      ...data.services[l],
      {
        index: String(rows.length + 1).padStart(2, '0'),
        title: l === 'PL' ? 'Nowa usługa' : 'New service',
        body: '',
      },
    ];
    change({ ...data, services: { EN: next('EN'), PL: next('PL') } });
  };
  return (
    <>
      <CopyPanel model={model} groups={['services']} />
      {rows.map((entry, i) => (
        <section key={i} className="ed-panel ed-stack">
          <div className="ed-row">
            <h3>Service {i + 1}</h3>
            <div className="ed-actions">
              <button className="ed-btn" disabled={i === 0} onClick={() => update(i, i - 1)}>
                Move up
              </button>
              <button className="ed-btn" disabled={i === rows.length - 1} onClick={() => update(i, i + 1)}>
                Move down
              </button>
              <button
                className="ed-btn danger"
                disabled={rows.length < 2}
                onClick={() => {
                  if (confirm('Remove this service in both languages?')) update(i, null);
                }}
              >
                Remove
              </button>
            </div>
          </div>
          {(['title', 'body'] as const).map((key) => (
            <Text
              key={key}
              label={caption(key)}
              long={key === 'body'}
              value={entry[key]}
              onChange={(v) =>
                change({
                  ...data,
                  services: {
                    ...data.services,
                    [lang]: rows.map((row, j) => (j === i ? { ...row, [key]: v } : row)),
                  },
                })
              }
            />
          ))}
        </section>
      ))}
      <div>
        <button className="ed-btn primary" onClick={add}>
          Add service
        </button>
      </div>
    </>
  );
}

export function ContactEditor({ model }: { model: EditorProps }) {
  const { data, change } = model;
  const { site } = data;
  const set = (p: Partial<Website['site']>) => change({ ...data, site: { ...site, ...p } });
  return (
    <>
      <section className="ed-panel ed-stack">
        <h2>Contact details</h2>
        <div className="ed-grid">
          <Text label="Public email" type="email" value={site.email} onChange={(email) => set({ email })} />
          <Text
            label="Telephone"
            type="tel"
            value={site.phone}
            onChange={(phone) => set({ phone, phoneHref: 'tel:' + phone.replace(/[^+0-9]/g, '') })}
          />
        </div>
        <p className="ed-hint">
          These details appear across the site. The inbox for automatic form enquiries is managed separately in
          Vercel.
        </p>
        <Text
          label="Booking link"
          value={site.bookingHref}
          placeholder="https://"
          onChange={(bookingHref) => set({ bookingHref })}
        />
      </section>
      <Block label="Social profiles">
        {site.social.map((s, i) => (
          <div key={i} className="ed-row">
            <Text
              label="Network"
              value={s.name}
              onChange={(name) => set({ social: site.social.map((a, j) => (j === i ? { ...a, name } : a)) })}
            />
            <Text
              label="Profile link"
              placeholder="https://"
              value={s.href}
              onChange={(href) => set({ social: site.social.map((a, j) => (j === i ? { ...a, href } : a)) })}
            />
            <button className="ed-btn danger" onClick={() => set({ social: site.social.filter((_, j) => i !== j) })}>
              Remove
            </button>
          </div>
        ))}
        <button className="ed-btn" onClick={() => set({ social: [...site.social, { name: '', href: '' }] })}>
          Add network
        </button>
      </Block>
      <CopyPanel model={model} groups={['contact']} />
    </>
  );
}

export function PrivacyEditor({ model }: { model: EditorProps }) {
  const { data, lang, change } = model;
  const { site, privacy } = data;
  return (
    <>
      <section className="ed-panel ed-stack">
        <h2>Business information</h2>
        {(['name', 'address', 'registration'] as const).map((key) => (
          <Text
            key={key}
            label={key === 'name' ? 'Registered business name' : caption(key)}
            value={site.legal[key]}
            onChange={(v) => change({ ...data, site: { ...site, legal: { ...site.legal, [key]: v } } })}
          />
        ))}
        <Text
          label="Policy last updated"
          type="date"
          value={data.privacyUpdated}
          onChange={(privacyUpdated) => change({ ...data, privacyUpdated })}
        />
        <p className="ed-hint">
          Keep {'{controller}'}, {'{email}'} and {'{phone}'} in the policy to use the current business and contact
          details.
        </p>
      </section>
      <CopyPanel model={model} groups={['privacy']} />
      {privacy[lang].map((section, i) => (
        <Block key={section.id} label={section.title || 'Policy section'}>
          <CopyFields
            label="Section"
            value={{ title: section.title, blocks: section.blocks }}
            onChange={(v) =>
              change({
                ...data,
                privacy: {
                  ...privacy,
                  [lang]: privacy[lang].map((s, j) => (i === j ? { ...s, ...(v as typeof s) } : s)),
                },
              })
            }
          />
        </Block>
      ))}
    </>
  );
}
