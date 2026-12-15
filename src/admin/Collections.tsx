import { useContext, useId, useState, type ReactNode } from 'react';
import type { Client } from '../content/clients';
import type { Block, Post } from '../content/posts';
import type { TeamMember } from '../content/team';
import type { Testimonial } from '../content/testimonials';
import type { MediaAsset } from '../content/types';
import { assetUrl, CopyFields, Dialog, ImageField, Source, Text, type EditorProps } from './Fields';

function move<T>(items: T[], from: number, to: number) {
  const next = items.slice();
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

function Order({
  name,
  index,
  count,
  reorder,
}: {
  name: string;
  index: number;
  count: number;
  reorder: (to: number) => void;
}) {
  return ([-1, 1] as const).map((direction) => {
    const to = index + direction;
    const label = `Move ${name} ${direction === -1 ? 'up' : 'down'}`;
    return (
      <button
        type="button"
        key={direction}
        className="ed-btn"
        aria-label={label}
        title={label}
        disabled={to < 0 || to >= count}
        onClick={() => reorder(to)}
      >
        {direction === -1 ? '↑' : '↓'}
      </button>
    );
  });
}

type Summary = { title: string; note?: string; image?: string; background?: string };
type CollectionProps<T> = {
  singular: string;
  hint: string;
  items: T[];
  save: (items: T[]) => void;
  add: (insert: (next: T) => void) => ReactNode;
  summary: (item: T) => Summary;
  children: (item: T, patch: (changes: Partial<T>) => void) => ReactNode;
};

function Collection<T>({ singular, hint, items, save, add, summary, children }: CollectionProps<T>) {
  const [active, setActive] = useState<number | null>(null);
  const mode = useContext(Source);
  function insert(next: T) {
    save([next, ...items]);
    setActive(0);
  }
  return (
    <div className="ed-stack">
      <div className="ed-row">
        {add(insert)}
        <span className="ed-hint">{hint}</span>
      </div>
      {items.map((item, i) => {
        const { title, note, image, background } = summary(item);
        const open = active === i;
        const name = title || `New ${singular}`;
        function reorder(to: number) {
          save(move(items, i, to));
          if (open) setActive(to);
          else if (active === to) setActive(i);
        }
        return (
          <section className="ed-panel ed-stack" key={i}>
            <div className="ed-row">
              <div className="ed-actions">
                {image && (
                  <img
                    className="ed-thumb"
                    src={assetUrl(image, mode)}
                    alt=""
                    loading="lazy"
                    style={{ background, objectFit: background ? 'contain' : 'cover' }}
                  />
                )}
                <div style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
                  <h3>{name}</h3>
                  {note && <span className="ed-hint">{note}</span>}
                </div>
              </div>
              <div className="ed-actions">
                <Order name={name} index={i} count={items.length} reorder={reorder} />
                <button
                  type="button"
                  className="ed-btn"
                  aria-expanded={open}
                  aria-label={`${open ? 'Close' : 'Edit'} ${name}`}
                  onClick={() => setActive(open ? null : i)}
                >
                  {open ? 'Close' : 'Edit'}
                </button>
              </div>
            </div>
            {open && (
              <>
                {children(item, (updates) =>
                  save(items.map((current, index) => (index === i ? { ...current, ...updates } : current))),
                )}
                <div className="ed-row">
                  <button
                    type="button"
                    className="ed-btn danger"
                    onClick={() => {
                      if (
                        !window.confirm(
                          `Remove “${name}” from the website in both languages? Files stay in the media library.`,
                        )
                      )
                        return;
                      save(items.filter((_, index) => index !== i));
                      setActive(null);
                    }}
                  >
                    Remove {singular}
                  </button>
                  <button className="ed-btn" type="button" onClick={() => setActive(null)}>
                    Done
                  </button>
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}

function SectionCopy({
  data,
  lang,
  change,
  sections,
}: EditorProps & {
  sections: ('team' | 'clients' | 'blog' | 'post' | 'testimonials')[];
}) {
  const copy = data.copy[lang];
  return (
    <details className="ed-fold">
      <summary>Page text and labels · {lang}</summary>
      <div className="ed-stack">
        {sections.map((section) => (
          <CopyFields
            key={section}
            label={section}
            value={copy[section]}
            onChange={(value) =>
              change({
                ...data,
                copy: { ...data.copy, [lang]: { ...copy, [section]: value } },
              })
            }
          />
        ))}
      </div>
    </details>
  );
}

const backgrounds = [
  ['Violet', 'var(--keiken-violet)', '#5331fe'],
  ['Amber', 'var(--amber)', '#f8a01b'],
  ['Pink', 'var(--pink)', '#f38590'],
  ['Lavender', 'var(--lavender)', '#ab8dbf'],
] as const;

function person(id: string, label: string): TeamMember {
  return {
    id,
    name: '',
    bio: '',
    role: '',
    backdrop: backgrounds[0][1],
    backdropTone: 'dark',
    portrait: { label, alt: '' },
  };
}

export function TeamEditor(props: EditorProps) {
  const { data, lang, change } = props;
  const people = data.team.EN.map((EN, index) => ({ EN, PL: data.team.PL[index] }));
  return (
    <div className="ed-stack">
      <SectionCopy {...props} sections={['team']} />
      <Collection
        singular="member"
        items={people}
        hint="Names and portraits are shared. Switch languages to edit roles and biographies."
        save={(rows) => change({ ...data, team: { EN: rows.map((row) => row.EN), PL: rows.map((row) => row.PL) } })}
        summary={(row) => {
          const m = row[lang];
          return {
            title: m.name,
            note: m.role,
            image: m.portrait.src || (m.photo && `${m.photo.cut}-480.webp`),
            background: backgrounds.find(([, value]) => value === m.backdrop)?.[2],
          };
        }}
        add={(insert) => (
          <button
            className="ed-btn primary"
            type="button"
            onClick={() => {
              const id = 'member-' + Date.now().toString(36);
              insert({ EN: person(id, 'Portrait'), PL: person(id, 'Portret') });
            }}
          >
            + Add member
          </button>
        )}
      >
        {(row, patch) => {
          const m = row[lang];
          const both = (update: (member: TeamMember) => Partial<TeamMember>) =>
            patch({
              EN: { ...row.EN, ...update(row.EN) },
              PL: { ...row.PL, ...update(row.PL) },
            });
          const translate = (fields: Partial<TeamMember>) => patch({ [lang]: { ...m, ...fields } });
          return (
            <>
              <div className="ed-grid">
                <Text
                  label="Full name"
                  value={m.name}
                  onChange={(name) =>
                    both((member) => ({
                      name,
                      portrait: {
                        ...member.portrait,
                        alt: !member.portrait.alt || member.portrait.alt === member.name ? name : member.portrait.alt,
                      },
                    }))
                  }
                />
                <Text label={`Role · ${lang}`} value={m.role} onChange={(role) => translate({ role })} />
              </div>
              <Text label={`Biography · ${lang}`} value={m.bio} long onChange={(bio) => translate({ bio })} />
              <div className="ed-nested ed-stack">
                <ImageField
                  label="Portrait"
                  value={m.portrait.src ?? ''}
                  optional={!!m.photo}
                  onChange={(src) =>
                    both((member) => ({ portrait: { label: member.portrait.label, alt: member.portrait.alt, src } }))
                  }
                />
                {m.photo && (
                  <span className="ed-hint">
                    {m.portrait.src
                      ? 'Remove the replacement to restore the original animated portrait.'
                      : 'This member uses an animated portrait. A replacement will be shown as a still photo.'}
                  </span>
                )}
                <div className="ed-grid">
                  <Text
                    label={`Portrait description · ${lang}`}
                    value={m.portrait.alt}
                    onChange={(alt) => translate({ portrait: { ...m.portrait, alt } })}
                  />
                  {(!m.photo || m.portrait.src) && (
                    <label className="ed-field">
                      <span>Background for transparent photos</span>
                      <select
                        value={m.backdrop}
                        onChange={(event) => {
                          const backdrop = event.target.value;
                          both(() => ({ backdrop, backdropTone: backdrop === backgrounds[0][1] ? 'dark' : 'light' }));
                        }}
                      >
                        {backgrounds.map(([name, value]) => (
                          <option key={value} value={value}>
                            {name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              </div>
            </>
          );
        }}
      </Collection>
    </div>
  );
}

function LogoFields({
  client,
  names,
  patch,
}: {
  client: Client;
  names: string[];
  patch: (fields: Partial<Client>) => void;
}) {
  const id = useId();
  const mode = useContext(Source);
  const [measure, setMeasure] = useState('');
  return (
    <>
      <div className="ed-grid">
        <label className="ed-field">
          <span>Client name</span>
          <input list={id} value={client.name} onChange={(e) => patch({ name: e.target.value })} />
          <datalist id={id}>
            {names.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <small>Match a project’s client name to link its logo to that work.</small>
        </label>
        <label className="ed-field">
          <span>Display size · {Math.round((client.scale ?? 1) * 100)}%</span>
          <input
            type="range"
            min={60}
            max={160}
            step={5}
            value={Math.round((client.scale ?? 1) * 100)}
            onChange={(e) => patch({ scale: Number(e.target.value) / 100 })}
          />
        </label>
      </div>
      <div className="ed-grid">
        <ImageField
          label="Main logo"
          value={client.logo}
          onChange={(logo) => {
            setMeasure(logo);
            patch({ logo, color: client.color === client.logo || !client.color ? logo : client.color });
          }}
        />
        <ImageField
          label="Colour logo on hover"
          value={client.color === client.logo ? '' : client.color}
          optional
          onChange={(color) => patch({ color: color || client.logo })}
        />
      </div>
      <span className="ed-hint">
        Choose a light logo for the dark strip. The main logo is used on hover unless you add a colour version.
      </span>
      {measure && measure === client.logo && (
        <img
          key={measure}
          src={assetUrl(measure, mode)}
          alt=""
          hidden
          onLoad={(event) => {
            const { naturalWidth, naturalHeight } = event.currentTarget;
            if (naturalHeight && naturalWidth) patch({ aspect: naturalWidth / naturalHeight });
            setMeasure('');
          }}
        />
      )}
    </>
  );
}

export function ClientsEditor(props: EditorProps) {
  const { data, change } = props;
  return (
    <div className="ed-stack">
      <SectionCopy {...props} sections={['clients']} />
      <Collection
        singular="logo"
        items={data.clients}
        save={(clients) => change({ ...data, clients })}
        hint="These logos appear on Home, Work and Contact."
        summary={(client) => ({ title: client.name, image: client.logo, background: '#231f20' })}
        add={(insert) => (
          <button
            className="ed-btn primary"
            type="button"
            onClick={() => insert({ name: '', logo: '', color: '', aspect: 1 })}
          >
            + Add logo
          </button>
        )}
      >
        {(client, patch) => (
          <LogoFields client={client} patch={patch} names={[...new Set(data.projects.map((p) => p.client))]} />
        )}
      </Collection>
    </div>
  );
}

function slug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replaceAll('ł', 'l')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 120)
    .replace(/^-|-$/g, '');
}

function NewArticle({ posts, insert }: { posts: Post[]; insert: (post: Post) => void }) {
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const address = slug(title);
  const duplicate = posts.some((post) => post.slug === address);
  return (
    <>
      <button
        type="button"
        className="ed-btn primary"
        onClick={() => {
          setTitle('');
          setCreating(true);
        }}
      >
        + Add article
      </button>
      {creating && (
        <Dialog title="New article" close={() => setCreating(false)}>
          <Text
            label="Article title"
            value={title}
            onChange={setTitle}
            hint={address ? `/blog/${address}` : undefined}
          />
          {duplicate && <span role="alert">An article already uses this address. Choose a different title.</span>}
          <button
            type="button"
            className="ed-btn primary"
            disabled={!address || duplicate}
            onClick={() => {
              insert({
                title: title.trim(),
                slug: address,
                category: '',
                excerpt: '',
                date: new Date().toISOString().slice(0, 10),
                cover: { alt: '', label: 'Article cover' },
                body: [{ type: 'p', text: '' }],
              });
              setCreating(false);
            }}
          >
            Create article
          </button>
        </Dialog>
      )}
    </>
  );
}

function ArticleImage({
  label,
  image,
  save,
}: {
  label: string;
  image: MediaAsset;
  save: (media: MediaAsset) => void;
}) {
  return (
    <div className="ed-stack">
      <ImageField
        label={label}
        value={image.src ?? ''}
        onChange={(src) => save({ label: image.label, src, alt: image.alt })}
      />
      <Text label="Image description" value={image.alt} onChange={(alt) => save({ ...image, alt })} />
    </div>
  );
}

const blockLabels = { p: 'Paragraph', h2: 'Heading', quote: 'Quote', image: 'Image' };
function ArticleBody({ blocks, save }: { blocks: Block[]; save: (blocks: Block[]) => void }) {
  return (
    <div className="ed-stack">
      <h3>Article body</h3>
      {blocks.map((block, i) => {
        const update = (next: Block) => save(blocks.map((b, index) => (index === i ? next : b)));
        const name = blockLabels[block.type];
        return (
          <div key={i} className="ed-nested ed-stack">
            <div className="ed-row">
              <strong>
                {i + 1}. {name}
              </strong>
              <div className="ed-actions">
                <Order
                  name={`block ${i + 1}`}
                  index={i}
                  count={blocks.length}
                  reorder={(to) => save(move(blocks, i, to))}
                />
                <button
                  type="button"
                  className="ed-btn danger"
                  disabled={blocks.length === 1}
                  aria-label={`Remove block ${i + 1}`}
                  onClick={() => {
                    if (window.confirm(`Remove ${name.toLowerCase()} ${i + 1}?`))
                      save(blocks.filter((_, index) => i !== index));
                  }}
                >
                  Remove
                </button>
              </div>
            </div>
            {block.type === 'image' ? (
              <>
                <ArticleImage
                  label="Article image"
                  image={block.media}
                  save={(media) => update({ ...block, media })}
                />
                <Text
                  label="Caption (optional)"
                  value={block.caption}
                  onChange={(caption) => update({ ...block, caption })}
                />
              </>
            ) : (
              <>
                <Text
                  label={name}
                  value={block.text}
                  long={block.type !== 'h2'}
                  onChange={(text) => update({ ...block, text })}
                />
                {block.type === 'quote' && (
                  <Text
                    label="Attribution (optional)"
                    value={block.cite}
                    onChange={(cite) => update({ ...block, cite })}
                  />
                )}
              </>
            )}
          </div>
        );
      })}
      <div className="ed-actions">
        {(Object.keys(blockLabels) as Block['type'][]).map((type) => (
          <button
            type="button"
            className="ed-btn"
            key={type}
            onClick={() =>
              save([
                ...blocks,
                type === 'image' ? { type, media: { label: 'Article image', alt: '' } } : { type, text: '' },
              ])
            }
          >
            + {blockLabels[type]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ArticlesEditor(props: EditorProps) {
  const { data, change, preview } = props;
  return (
    <div className="ed-stack">
      <SectionCopy {...props} sections={['blog', 'post']} />
      <Collection
        singular="article"
        items={data.posts}
        save={(posts) => change({ ...data, posts })}
        hint={
          data.posts.length
            ? 'The first article leads the blog. Article content is shared across languages.'
            : 'The blog appears in navigation after you publish the first article.'
        }
        summary={(post) => ({
          title: post.title,
          note: [post.date, post.category].filter(Boolean).join(' · '),
          image: post.cover.src,
        })}
        add={(insert) => <NewArticle posts={data.posts} insert={insert} />}
      >
        {(post, patch) => {
          const duplicate = data.posts.some((other) => other !== post && other.slug === post.slug);
          const valid = !duplicate && !!post.slug && post.slug === slug(post.slug);
          return (
            <>
              <div className="ed-grid">
                <Text label="Article title" value={post.title} onChange={(title) => patch({ title })} />
                <Text
                  label="Page address"
                  value={post.slug}
                  onChange={(value) => patch({ slug: value })}
                  hint="Use lowercase letters, numbers and hyphens. Changing a published address breaks its old links."
                />
                <Text label="Category" value={post.category} onChange={(category) => patch({ category })} />
                <Text label="Publication date" type="date" value={post.date} onChange={(date) => patch({ date })} />
              </div>
              {!valid && (
                <span role="alert">
                  {duplicate
                    ? 'Another article already uses this address.'
                    : 'Choose a valid address for this article.'}
                </span>
              )}
              <Text label="Short introduction" value={post.excerpt} long onChange={(excerpt) => patch({ excerpt })} />
              <ArticleImage label="Cover photo" image={post.cover} save={(cover) => patch({ cover })} />
              <ArticleBody blocks={post.body} save={(body) => patch({ body })} />
              <div className="ed-actions">
                <button
                  className="ed-btn"
                  type="button"
                  disabled={!valid}
                  onClick={() => preview('/blog/' + post.slug)}
                >
                  Preview article ↗
                </button>
              </div>
            </>
          );
        }}
      </Collection>
    </div>
  );
}

export function TestimonialsEditor(props: EditorProps) {
  const { data, change } = props;
  return (
    <div className="ed-stack">
      <SectionCopy {...props} sections={['testimonials']} />
      <Collection
        singular="testimonial"
        items={data.testimonials}
        save={(testimonials) => change({ ...data, testimonials })}
        hint="Only add approved quotes. All appear on the homepage and can also appear on a project."
        summary={(item) => ({ title: item.name, note: [item.role, item.company].filter(Boolean).join(' · ') })}
        add={(insert) => (
          <button
            className="ed-btn primary"
            type="button"
            onClick={() => insert({ quote: '', name: '', role: '', company: '' })}
          >
            + Add testimonial
          </button>
        )}
      >
        {(item: Testimonial, patch) => (
          <>
            <Text label="Quote" value={item.quote} long onChange={(quote) => patch({ quote })} />
            <div className="ed-grid">
              <Text label="Full name" value={item.name} onChange={(name) => patch({ name })} />
              <Text label="Role" value={item.role} onChange={(role) => patch({ role })} />
              <Text label="Company" value={item.company} onChange={(company) => patch({ company })} />
              <label className="ed-field">
                <span>Also show on a project</span>
                <select
                  value={item.project ?? ''}
                  onChange={(event) => patch({ project: event.target.value || undefined })}
                >
                  <option value="">Homepage only</option>
                  {data.projects.map((p) => (
                    <option value={p.slug} key={p.slug}>
                      {p.client} · {p.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
      </Collection>
    </div>
  );
}
