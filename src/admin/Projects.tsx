import { useContext, useLayoutEffect, useRef, useState } from 'react';
import type { Website } from '../editorial';
import filmStore from '../film-store.json';
import type { Ratio } from '../content/types';
import { assetUrl, FilmActivity, filmName, FilmUpload, ImageField, Source, Text, type EditorProps as Props } from './Fields';
import s from './Projects.module.css';

type Project = Website['projects'][number];
type Photo = Project['gallery'][number];
type Result = NonNullable<Project['results']>[number];
type EditorProps = { item: Project; polish: boolean; patch: (fields: Partial<Project>) => void };

function replace<T>(list: T[], index: number, next: T) {
  return list.map((row, i) => (i === index ? next : row));
}
function move<T>(list: T[], from: number, to: number) {
  const next = list.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}
function without<T>(list: T[], index: number) {
  return list.filter((_, i) => i !== index);
}
function slugify(value: string) {
  return value
    .toLowerCase()
    .replaceAll('ł', 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
function projectName(p: Project, lang: Props['lang']) {
  return lang === 'PL' ? p.pl.title || p.title : p.title;
}

// Resolve the destination after React commits the new order. Gallery moves
// can replace the entire page, so the original button may no longer exist.
function useOrder<T extends HTMLElement>(items: readonly unknown[], offset = 0) {
  const list = useRef<T>(null);
  const pending = useRef<{ to: number; direction?: number } | null>(null);
  const [lastMove, setLastMove] = useState<{ item: unknown; to: number; name: string }>();

  function follow(to: number, move?: { from: number; name: string }) {
    pending.current = { to, direction: move && Math.sign(to - move.from) };
    setLastMove(move && { item: items[move.from], to, name: move.name });
  }

  useLayoutEffect(() => {
    if (!pending.current) return;
    const { to, direction } = pending.current;
    pending.current = null;
    const row = list.current?.children[to - offset] as HTMLElement | undefined;
    if (!row) return;
    // At the first and last positions only the opposite arrow is enabled.
    const arrow = direction && (
      row.querySelector<HTMLButtonElement>(`button[data-move="${direction}"]:enabled`) ??
      row.querySelector<HTMLButtonElement>('button[data-move]:enabled')
    );
    (arrow || row).focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
    // A photo card can be taller than the space below the sticky toolbar.
    if (arrow) arrow.scrollIntoView({ block: 'nearest' });
  }, [items, offset]);

  const announcement = (
    <span className={s.announcement} aria-live="polite" aria-atomic="true">
      {lastMove && items[lastMove.to] === lastMove.item &&
        `${lastMove.name} moved to position ${lastMove.to + 1} of ${items.length}.`}
    </span>
  );
  return { list, follow, announcement };
}

function Order({
  label,
  index,
  count,
  onMove,
}: {
  label: string;
  index: number;
  count: number;
  onMove: (to: number) => void;
}) {
  return (
    <div className={s.order}>
      {([-1, 1] as const).map((delta) => {
        const to = index + delta;
        const name = `Move ${label} ${delta < 0 ? 'up' : 'down'}`;
        return (
          <button
            key={delta}
            type="button"
            title={name}
            aria-label={name}
            data-move={delta}
            disabled={to < 0 || to >= count}
            onClick={() => onMove(to)}
          >
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.7"
            >
              <path d={delta < 0 ? 'M5 12l5-5 5 5' : 'M5 8l5 5 5-5'} />
            </svg>
          </button>
        );
      })}
    </div>
  );
}

const slots = [
  'Lead project',
  'First tile',
  'Second tile',
  'Third tile',
  'More projects · first',
  'More projects · second',
];
export function Featured({ data, lang, change, preview }: Props) {
  const mode = useContext(Source);
  const { busy } = useContext(FilmActivity);
  const { featured, projects } = data;
  const order = useOrder<HTMLOListElement>(featured);

  function choose(index: number, slug: string) {
    // Choosing an occupied slot swaps the two projects in one edit.
    const next = replace(featured, index, slug);
    const other = featured.indexOf(slug);
    if (other !== -1) next[other] = featured[index];
    change({ ...data, featured: next });
  }
  return (
    <section className="ed-panel">
      <div className={s.bar}>
        <p className="ed-hint">
          Use the arrows to reorder the six homepage projects. Choose a project in the list to replace or swap it.
        </p>
        <button type="button" className="ed-btn" disabled={busy} onClick={() => preview('/')}>
          Preview homepage ↗
        </button>
      </div>
      {order.announcement}
      <ol className={s.featured} ref={order.list}>
        {featured.map((slug, i) => {
          const project = projects.find((p) => p.slug === slug);
          return (
            <li key={slug}>
              <div className={s.thumbnail}>
                {project?.cover.src && <img src={assetUrl(project.cover.src, mode)} alt="" />}
              </div>
              <label className="ed-field">
                <span>
                  {i + 1}. {slots[i]}
                </span>
                <select value={slug} onChange={(e) => choose(i, e.target.value)}>
                  {projects.map((p) => (
                    <option value={p.slug} key={p.slug}>
                      {p.client} · {projectName(p, lang)}
                    </option>
                  ))}
                </select>
              </label>
              <Order
                label={project?.client || slots[i]}
                index={i}
                count={featured.length}
                onMove={(to) => {
                  order.follow(to, { from: i, name: project?.client || slug });
                  choose(to, slug);
                }}
              />
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function CreateProject({
  existing,
  onCreate,
  cancel,
}: {
  existing: Project[];
  onCreate: (p: Project) => void;
  cancel: () => void;
}) {
  const [client, setClient] = useState('');
  const [title, setTitle] = useState('');
  const base = slugify(`${client} ${title}`);
  let slug = base;
  for (let n = 2; existing.some((p) => p.slug === slug); n++) slug = `${base}-${n}`;
  return (
    <div className={`ed-panel ${s.stack}`}>
      <h2>New project</h2>
      <div className="ed-grid">
        <label className="ed-field">
          Client
          <input autoFocus value={client} onChange={(e) => setClient(e.target.value)} />
        </label>
        <label className="ed-field">
          English project title
          <input value={title} onChange={(e) => setTitle(e.target.value)} />
        </label>
      </div>
      <p className="ed-hint">
        The project will appear at the end of Work. {slug && <span className={s.address}>/work/{slug}</span>}
      </p>
      <div className={s.actions}>
        <button
          type="button"
          className="ed-btn primary"
          disabled={!client.trim() || !title.trim() || !base}
          onClick={() =>
            onCreate({
              client: client.trim(),
              title: title.trim(),
              category: 'Video',
              slug,
              context: '',
              challenge: '',
              made: '',
              cover: { label: 'Project image', alt: '' },
              gallery: [],
              pl: {},
            })
          }
        >
          Create project
        </button>
        <button type="button" className="ed-btn" onClick={cancel}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function ProjectList({ data, lang, change, open }: Props & { open: (slug: string) => void }) {
  const mode = useContext(Source);
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const { projects, featured } = data;
  const order = useOrder<HTMLDivElement>(projects);
  const query = search.trim().toLowerCase();
  const matches = projects
    .map((item, index) => ({ item, index }))
    .filter(({ item: p }) =>
      [p.client, p.title, p.pl.title, p.slug, p.category, data.copy[lang].categories[p.category]]
        .join(' ')
        .toLowerCase()
        .includes(query),
    );
  if (creating)
    return (
      <CreateProject
        existing={projects}
        cancel={() => setCreating(false)}
        onCreate={(p) => {
          change({ ...data, projects: [...projects, p] });
          open(p.slug);
        }}
      />
    );
  return (
    <div className={s.stack}>
      <div className={s.toolbar}>
        <label className={s.search}>
          <svg
            aria-hidden="true"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="10.5" cy="10.5" r="7" />
            <path d="M16 16l5 5" />
          </svg>
          <input
            type="search"
            aria-label="Search projects"
            placeholder="Search by client, title or category"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <button type="button" className="ed-btn primary" onClick={() => setCreating(true)}>
          + Add project
        </button>
      </div>
      {matches.length === 0 ? (
        <div className="ed-panel">
          <p>No matching projects.</p>
          <button type="button" className="ed-btn" onClick={() => setSearch('')}>
            Clear search
          </button>
        </div>
      ) : (
        <>
          <div className={s.bar}>
            <p className="ed-hint" aria-live="polite">
              {matches.length} of {projects.length} projects
            </p>
            {query ? (
              <button type="button" className={s.text} onClick={() => setSearch('')}>
                Clear search to reorder
              </button>
            ) : (
              <p className="ed-hint">Use the arrows to change the order on Work.</p>
            )}
          </div>
          {order.announcement}
          <div className={s.grid} ref={order.list}>
            {matches.map(({ item: p, index }) => (
              <article key={p.slug} className={s.project}>
                <button
                  type="button"
                  className={s.open}
                  onClick={() => open(p.slug)}
                  aria-label={`Edit ${p.client} · ${projectName(p, lang)}`}
                >
                  <span className={s.art}>
                    {p.cover.src ? (
                      <img
                        src={assetUrl(p.cover.src, mode)}
                        loading="lazy"
                        decoding="async"
                        srcSet={p.cover.srcSet}
                        sizes="(max-width: 600px) 100vw, 370px"
                        alt=""
                      />
                    ) : (
                      <span>Choose cover</span>
                    )}
                  </span>
                  <strong>{p.client}</strong>
                  <span>{projectName(p, lang)}</span>
                </button>
                <div className={s.meta}>
                  <span>{p.film ? 'Film' : 'Photos'}</span>
                  {featured.includes(p.slug) && <span className={s.dot}>Homepage</span>}
                  {!query && (
                    <Order
                      label={p.client}
                      index={index}
                      count={projects.length}
                      onMove={(to) => {
                        order.follow(to, { from: index, name: p.client });
                        change({ ...data, projects: move(projects, index, to) });
                      }}
                    />
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Address({ item, data, rename }: { item: Project; data: Website; rename: (slug: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const slug = slugify(draft ?? '');
  const exists = data.projects.some((p) => p !== item && p.slug === slug);
  return draft === null ? (
    <div className={s.bar}>
      <span className={s.address}>/work/{item.slug}</span>
      <button type="button" className={s.text} onClick={() => setDraft(item.slug)}>
        Edit address
      </button>
    </div>
  ) : (
    <div className={s.stack}>
      <label className="ed-field">
        Page address
        <input value={draft} onChange={(e) => setDraft(e.target.value)} autoFocus />
      </label>
      <p className="ed-hint">
        Changing the address breaks existing links. The new page will be at{' '}
        <span className={s.address}>/work/{slug}</span>
      </p>
      {exists && <p role="alert">Another project uses this address.</p>}
      <div className={s.actions}>
        <button
          type="button"
          className="ed-btn"
          disabled={!slug || exists || slug === item.slug}
          onClick={() => rename(slug)}
        >
          Apply address
        </button>
        <button type="button" className="ed-btn" onClick={() => setDraft(null)}>
          Cancel
        </button>
      </div>
    </div>
  );
}

const storyFields = [
  ['title', 'Project title', 1],
  ['meta', 'Deliverables · optional', 1],
  ['context', 'Short introduction', 2],
  ['challenge', 'Challenge', 4],
  ['made', 'What we made', 4],
] as const;

function Story({
  data,
  item,
  polish,
  patch,
  rename,
}: EditorProps & { data: Website; rename: (slug: string) => void }) {
  const names = data.copy[polish ? 'PL' : 'EN'].categories;
  return (
    <div className={s.stack}>
      <div className={`ed-panel ${s.stack}`}>
        <div className="ed-grid">
          <label className="ed-field">
            Client
            <input value={item.client} onChange={(e) => patch({ client: e.target.value })} />
          </label>
          <label className="ed-field">
            Category
            <select
              value={item.category}
              onChange={(e) => patch({ category: e.target.value as Project['category'] })}
            >
              {Object.entries(names).map(([key, label]) => (
                <option value={key} key={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <Address item={item} data={data} rename={rename} />
      </div>
      <div className={`ed-panel ${s.stack}`}>
        <h3>{polish ? 'Polish' : 'English'} case study</h3>
        {storyFields.map(([field, label, rows]) => {
          const input = {
            value: (polish ? item.pl[field] : item[field]) ?? '',
            placeholder: polish ? item[field] : undefined,
            onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
              const value = e.target.value;
              patch(polish ? { pl: { ...item.pl, [field]: value || undefined } } : { [field]: value });
            },
          };
          return (
            <label className="ed-field" key={field}>
              {label}
              {rows === 1 ? <input {...input} /> : <textarea rows={rows} {...input} />}
            </label>
          );
        })}
      </div>
    </div>
  );
}

const crops: Record<Ratio, string> = {
  '3/2': 'Landscape · 3:2',
  '4/3': 'Landscape · 4:3',
  '16/9': 'Wide · 16:9',
  '1/1': 'Square',
  '4/5': 'Portrait · 4:5',
  '9/16': 'Vertical · 9:16',
};
const photosPerPage = 12;

function Photos({ item, patch, polish }: EditorProps) {
  const photos = item.gallery;
  const [page, setPage] = useState(0);
  // Discarding a draft or undoing an addition can remove the current page.
  const pages = Math.max(1, Math.ceil(photos.length / photosPerPage));
  const current = Math.min(page, pages - 1);
  const offset = current * photosPerPage;
  const visible = photos.slice(offset, offset + photosPerPage).map((photo, slot) => ({ photo, i: offset + slot }));
  const order = useOrder<HTMLDivElement>(photos, offset);
  function jump(to: number) {
    setPage(to);
    order.list.current?.scrollIntoView({ block: 'start' });
  }
  function followPhoto(i: number, from?: number) {
    if (i < 0) return;
    order.follow(i, from === undefined ? undefined : { from, name: `Photo ${from + 1}` });
    setPage(Math.floor(i / photosPerPage));
  }
  const translations: Photo[] = photos.map(
    (p, i) => item.pl.gallery?.[i] ?? { label: 'Zdjęcie z projektu', alt: '', ratio: p.ratio },
  );
  function setGallery(gallery: Photo[], pl: Photo[]) {
    patch({ gallery, pl: { ...item.pl, gallery: pl } });
  }
  const nextTranslation = { label: 'Zdjęcie z projektu', alt: '' };
  const lang = polish ? 'Polish' : 'English';
  return (
    <div className={s.stack}>
      <section className={`ed-panel ${s.stack}`}>
        <ImageField
          label="Project cover"
          value={item.cover.src || ''}
          srcSet={item.cover.srcSet}
          onChange={(src) => patch({ cover: { src, label: item.cover.label, alt: item.cover.alt } })}
        />
        <label className="ed-field">
          Cover description · {lang}
          <input
            value={(polish ? item.pl.cover?.alt : item.cover.alt) ?? ''}
            placeholder={polish ? item.cover.alt : 'Describe this image for screen readers'}
            onChange={(e) =>
              patch(
                polish
                  ? { pl: { ...item.pl, cover: { ...nextTranslation, alt: e.target.value } } }
                  : { cover: { ...item.cover, alt: e.target.value } },
              )
            }
          />
        </label>
      </section>
      <div className={`ed-panel ${s.bar}`}>
        <div className={s.heading}>
          <h3>Gallery · {photos.length}</h3>
          <span className="ed-hint">Photo order is shared across languages.</span>
        </div>
        <ImageField
          label="Add gallery photo"
          value=""
          onChange={(src) => {
            if (!src) return;
            followPhoto(photos.length);
            setGallery(
              [...photos, { src, alt: '', label: 'Project image', ratio: '3/2' }],
              [...translations, { ...nextTranslation, ratio: '3/2' }],
            );
          }}
        />
      </div>
      {order.announcement}
      {pages > 1 && (
        <div className={s.photoPager} role="group" aria-label="Gallery pages">
          <button type="button" className="ed-btn" aria-label="Previous gallery page" disabled={!current} onClick={() => jump(current - 1)}>
            ←
          </button>
          <div className="ed-field">
            <select aria-label="Jump to photos" value={current} onChange={(event) => jump(Number(event.target.value))}>
              {Array.from({ length: pages }, (_, n) => (
                <option key={n} value={n}>
                  Photos {n * photosPerPage + 1}–{Math.min(photos.length, (n + 1) * photosPerPage)} of {photos.length}
                </option>
              ))}
            </select>
          </div>
          <button type="button" className="ed-btn" aria-label="Next gallery page" disabled={current === pages - 1} onClick={() => jump(current + 1)}>
            →
          </button>
        </div>
      )}
      <div className={s.photoCards} ref={order.list}>
        {visible.map(({ photo, i }) => (
          <section key={i} className={`ed-panel ${s.stack}`} aria-label={`Gallery photo ${i + 1}`} tabIndex={-1}>
            <div className={s.bar}>
              <Order
                label={`photo ${i + 1}`}
                index={i}
                count={photos.length}
                onMove={(to) => {
                  followPhoto(to, i);
                  setGallery(move(photos, i, to), move(translations, i, to));
                }}
              />
              <button
                type="button"
                className={s.text}
                onClick={() => {
                  if (window.confirm(`Remove photo ${i + 1} from both galleries? The file stays in the library.`)) {
                    followPhoto(Math.min(i, photos.length - 2));
                    setGallery(without(photos, i), without(translations, i));
                  }
                }}
              >
                Remove photo
              </button>
            </div>
            <ImageField
              label={`Gallery photo ${i + 1}`}
              value={photo.src ?? ''}
              srcSet={photo.srcSet}
              onChange={(src) =>
                setGallery(
                  replace(photos, i, { src, alt: photo.alt, label: photo.label, ratio: photo.ratio }),
                  translations,
                )
              }
            />
            <div className="ed-grid">
              <label className="ed-field">
                Photo description · {lang}
                <textarea
                  rows={2}
                  value={polish ? translations[i].alt : photo.alt}
                  placeholder={polish ? photo.alt : 'Describe the photo'}
                  onChange={(e) => {
                    const alt = e.target.value;
                    if (polish) setGallery(photos, replace(translations, i, { ...translations[i], alt }));
                    else setGallery(replace(photos, i, { ...photo, alt }), translations);
                  }}
                />
              </label>
              <label className="ed-field">
                Image shape
                <select
                  value={photo.ratio}
                  onChange={(e) => {
                    const ratio = e.target.value as Ratio;
                    setGallery(
                      replace(photos, i, { ...photo, ratio }),
                      replace(translations, i, { ...translations[i], ratio }),
                    );
                  }}
                >
                  {!crops[photo.ratio] && (
                    <option value={photo.ratio}>Current · {photo.ratio.replace('/', ' × ')}</option>
                  )}
                  {Object.entries(crops).map(([ratio, label]) => (
                    <option key={ratio} value={ratio}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

const formats = {
  '16 / 9': 'Landscape · 16:9',
  '9 / 16': 'Portrait · 9:16',
  '40 / 17': 'Cinema · 40:17',
  '4 / 3': 'Standard · 4:3',
  '1 / 1': 'Square · 1:1',
  '4 / 5': 'Portrait · 4:5',
};
const filmPath = /^\/video\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9][A-Za-z0-9_.-]*\.mp4$/i;
function Film({ item, patch, catalog }: EditorProps & { catalog: Project[] }) {
  const [path, setPath] = useState('');
  const mode = useContext(Source);
  const { busy } = useContext(FilmActivity);
  const films = new Map(catalog.filter((p) => p.film).map((p) => [p.film!, p]));
  const poster = item.filmPoster || item.cover.src;
  function select(film: string) {
    const source = films.get(film);
    patch({
      film: film || undefined,
      filmRatio: film ? source?.filmRatio || '16 / 9' : undefined,
      filmPoster: source?.filmPoster,
    });
  }
  return (
    <div className={`ed-panel ${s.stack}`}>
      <label className="ed-field">
        <span>Project film</span>
        <select disabled={busy} value={item.film || ''} onChange={(e) => select(e.target.value)}>
          <option value="">Photos only</option>
          {[...films].map(([url, film]) => (
            <option key={url} value={url}>
              {film.client} · {filmName(url)}
            </option>
          ))}
        </select>
      </label>
      <p className="ed-hint">Website films are visible to visitors. Private Vimeo files stay private.</p>
      <FilmUpload selected={item.film} onSelect={(film, filmRatio) => patch({ film, filmRatio, filmPoster: undefined })} />
      {item.film && (filmPath.test(item.film) || item.film.startsWith(filmStore.origin + '/films/')) && (
        <>
          <video
            key={item.film}
            className={s.film}
            aria-label={`${item.client} film preview`}
            src={item.film}
            controls
            playsInline
            preload={item.film.startsWith('https:') ? 'metadata' : 'none'}
            poster={poster && (!item.film.startsWith('https:') || item.filmPoster) ? assetUrl(poster, mode) : undefined}
            style={{ aspectRatio: item.filmRatio }}
          />
          <label className="ed-field">
            Film shape
            <select value={item.filmRatio} onChange={(e) => patch({ filmRatio: e.target.value })}>
              {item.filmRatio && !Object.hasOwn(formats, item.filmRatio) && (
                <option value={item.filmRatio}>Original · {item.filmRatio}</option>
              )}
              {Object.entries(formats).map(([ratio, label]) => (
                <option key={ratio} value={ratio}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <ImageField
            label="Film poster · uses the project cover when empty"
            value={item.filmPoster || ''}
            optional
            onChange={(filmPoster) => patch({ filmPoster: filmPoster || undefined })}
          />
        </>
      )}
      {mode === 'local' && <details className={s.more}>
        <summary>Use a different MP4 file</summary>
        <div className={s.stack}>
          <Text
            label="Website film path"
            placeholder="/video/projects/project-name.mp4"
            value={path}
            onChange={setPath}
            hint="The optimized MP4 must already be in the website’s video folder. Choose its shape after adding the file."
          />
          {path && !filmPath.test(path) && (
            <span role="alert">Start with /video/ and finish with .mp4. Avoid spaces or external links.</span>
          )}
          <button
            className="ed-btn"
            type="button"
            disabled={!filmPath.test(path)}
            onClick={() => {
              select(path);
              setPath('');
            }}
          >
            Use this file
          </button>
        </div>
      </details>}
    </div>
  );
}

function Results({ item, patch, polish }: EditorProps) {
  const results = (polish ? (item.pl.results ?? item.results) : item.results) ?? [];
  function setResults(next: Result[]) {
    patch(polish ? { pl: { ...item.pl, results: next } } : { results: next });
  }
  return (
    <section className={`ed-panel ${s.stack}`}>
      <h3>{polish ? 'Polish' : 'English'} results</h3>
      <p className="ed-hint">Add confirmed figures only. Leave the list empty to hide it on this project.</p>
      {polish && item.pl.results === undefined && results.length > 0 && (
        <p className="ed-hint">These results use the English copy until you edit them.</p>
      )}
      {results.map((result, i) => (
        <div className={s.result} key={i}>
          <Text
            label="Metric"
            placeholder="Turnaround"
            value={result.label}
            onChange={(label) => setResults(replace(results, i, { ...result, label }))}
          />
          <Text
            label="Value"
            placeholder="4 days"
            value={result.value}
            onChange={(value) => setResults(replace(results, i, { ...result, value }))}
          />
          <button
            type="button"
            className={s.text}
            onClick={() => {
              if (window.confirm('Remove this result?')) setResults(without(results, i));
            }}
          >
            Remove
          </button>
        </div>
      ))}
      <div className={s.actions}>
        <button type="button" className="ed-btn" onClick={() => setResults([...results, { label: '', value: '' }])}>
          + Add result
        </button>
        {polish && item.pl.results && (
          <button
            type="button"
            className="ed-btn"
            onClick={() => {
              if (window.confirm('Replace the Polish results with the English version?'))
                patch({ pl: { ...item.pl, results: undefined } });
            }}
          >
            Use English results
          </button>
        )}
      </div>
    </section>
  );
}

const sections = ['Story', 'Photos', 'Film', 'Results'] as const;
export function Projects(props: Props) {
  const { data, change, lang, preview } = props;
  const { busy } = useContext(FilmActivity);
  const [originals] = useState(data.projects);
  const [selected, setSelected] = useState('');
  const [section, setSection] = useState<(typeof sections)[number]>('Story');
  const item = data.projects.find((p) => p.slug === selected);
  if (!item)
    return (
      <ProjectList
        {...props}
        open={(slug) => {
          setSection('Story');
          setSelected(slug);
          window.scrollTo(0, 0);
        }}
      />
    );
  const i = data.projects.indexOf(item);
  const propsForSection: EditorProps = {
    item,
    polish: lang === 'PL',
    patch: (fields) => change({ ...data, projects: replace(data.projects, i, { ...item, ...fields }) }),
  };
  function rename(slug: string) {
    change({
      ...data,
      projects: replace(data.projects, i, { ...data.projects[i], slug }),
      featured: data.featured.map((value) => (value === selected ? slug : value)),
      testimonials: data.testimonials.map((t) => (t.project === selected ? { ...t, project: slug } : t)),
    });
    setSelected(slug);
  }
  const featured = data.featured.includes(selected);
  const ready =
    item.cover.src &&
    [item.client, item.title, item.context, item.challenge, item.made].every((value) => value.trim());
  return (
    <div className={s.stack} key={selected}>
      <div className={s.bar}>
        <button type="button" className={s.text} disabled={busy} onClick={() => setSelected('')}>
          ← All projects
        </button>
        <button type="button" className="ed-btn" disabled={busy} onClick={() => preview('/work/' + selected)}>
          Preview project ↗
        </button>
      </div>
      <div className={s.heading}>
        <h2>{item.client || 'New project'}</h2>
        <p>{projectName(item, lang)}</p>
      </div>
      <div className={s.tabs} role="group" aria-label="Project sections">
        {sections.map((name) => (
          <button type="button" key={name} disabled={busy} aria-pressed={section === name} onClick={() => setSection(name)}>
            {name}
          </button>
        ))}
      </div>
      {!ready && (
        <p className="ed-hint">Before saving, complete the English story and choose a cover under Photos.</p>
      )}
      {section === 'Story' && <Story {...propsForSection} data={data} rename={rename} />}
      {section === 'Photos' && <Photos {...propsForSection} />}
      {section === 'Film' && <Film {...propsForSection} catalog={[...data.projects, ...originals]} />}
      {section === 'Results' && <Results {...propsForSection} />}
      <div className={s.bar}>
        {featured ? (
          <p className="ed-hint">Replace this project on the homepage before removing it.</p>
        ) : (
          <button
            className="ed-btn danger"
            type="button"
            onClick={() => {
              if (
                !window.confirm(
                  `Remove ${item.client} from Work in both languages? Photos and films will stay in the library.`,
                )
              )
                return;
              change({
                ...data,
                projects: without(data.projects, i),
                testimonials: data.testimonials.map((t) =>
                  t.project === selected ? { ...t, project: undefined } : t,
                ),
              });
              setSelected('');
            }}
          >
            Remove project
          </button>
        )}
      </div>
    </div>
  );
}
