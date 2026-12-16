import { createRoot } from 'react-dom/client';
import { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import type { Website } from '../editorial';
import { api, Dialog, FilmActivity, Library, Source, type Language } from './Fields';
import { HomeEditor, ServicesEditor, ContactEditor, PrivacyEditor, CopyPanel } from './Pages';
import { Featured, Projects } from './Projects';
import { ArticlesEditor, ClientsEditor, TeamEditor, TestimonialsEditor } from './Collections';
import logo from '../assets/brand/keiken-wordmark-black.svg';
import './editor.css';

const groups = [
  ['Website', ['home', 'featured', 'projects', 'services', 'team', 'contact']],
  ['Library', ['clients', 'articles', 'testimonials']],
  ['Settings', ['interface', 'seo', 'privacy']],
] as const;
const pages: Record<string, [string, string, string]> = {
  home: ['Homepage', '/', 'M3 11 12 3l9 8M5 10v11h5v-7h4v7h5V10'],
  featured: ['Featured work', '/', 'm12 3 3 6 6.5 1-4.7 4.6L18 21l-6-3.1L6 21l1.2-6.4L2.5 10 9 9Z'],
  projects: ['Projects', '/work', 'M3 5h18v14H3ZM3 9h18M7 5l3 4m4-4 3 4'],
  services: ['Services', '/', 'm12 3 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5'],
  team: [
    'Team',
    '/team',
    'M3 20v-2a5 5 0 0 1 5-5h2a5 5 0 0 1 5 5v2M9 3a4 4 0 1 0 .1 0M16 4a4 4 0 0 1 0 7m1 3q4 1 4 6',
  ],
  contact: ['Contact', '/contact', 'M3 5h18v14H3Zm0 1 9 7 9-7'],
  clients: ['Client logos', '/', 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z'],
  articles: ['Journal', '/blog', 'M5 3h14v18H5ZM8 7h8M8 11h8M8 15h4'],
  testimonials: ['Testimonials', '/', 'M3 4h18v13H9l-5 4v-4H3ZM8 9h2l-1 3m5-3h2l-1 3'],
  interface: ['Site text', '/', 'M4 7V4h16v3M12 4v16M8 20h8'],
  seo: ['Search & sharing', '/', 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6'],
  privacy: ['Privacy', '/privacy', 'M12 3 4 6v6q0 5 8 9 8-4 8-9V6ZM9 12l2 2 4-5'],
};
const icon = (path: string) => (
  <svg
    width="19"
    height="19"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.65"
    strokeLinejoin="round"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d={path} />
  </svg>
);
type Loaded = { content: Website; revision: string; mode: 'local' | 'github' };
const draftKey = 'keiken.studio.draft.v1';
const errorText = (err: unknown) => (err instanceof Error ? err.message : 'Please try again.');
function savedDraft(revision: string) {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey) ?? 'null');
    return draft?.revision === revision && draft.content?.copy?.EN && Array.isArray(draft.content.projects)
      ? (draft.content as Website)
      : null;
  } catch {
    return null;
  }
}
function saveDraft(content: Website | null, revision: string) {
  try {
    if (content) localStorage.setItem(draftKey, JSON.stringify({ content, revision }));
    else localStorage.removeItem(draftKey);
    return true;
  } catch {
    return false;
  }
}

const names = {
  copy: 'Page text',
  hero: 'Opening film',
  featured: 'Featured work',
  projects: 'Projects',
  clients: 'Logos',
  services: 'Services',
  team: 'Team',
  site: 'Business details',
  band: 'Banner',
  posts: 'Journal',
  testimonials: 'Testimonials',
  privacy: 'Privacy',
  privacyUpdated: 'Policy date',
};
const sections = Object.keys(names) as Array<keyof Website>;

// Section editors keep untouched references. Only compare edited sections by value
// so reversing a change (including a gallery reorder) clears the unsaved state.
function changes(current: Website, next: Website) {
  return sections.filter(
    (key) => current[key] !== next[key] && JSON.stringify(current[key]) !== JSON.stringify(next[key]),
  );
}

function collectImages(value: unknown, urls: Set<string>) {
  if (typeof value === 'string') {
    if (/^\/(?!\/)[\w./-]+\.(webp|svg|jpe?g|png|avif)$/i.test(value)) urls.add(value);
  } else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectImages(item, urls);
  }
}

function Studio({ initial, exit }: { initial: Loaded; exit: () => void }) {
  const { mode } = initial;
  const [saved, setSaved] = useState(initial);
  const [data, setData] = useState(() => {
    const draft = savedDraft(initial.revision);
    return draft && changes(initial.content, draft).length ? draft : initial.content;
  });
  const [history, setHistory] = useState<Website[]>([]);
  const [lang, setLang] = useState<Language>('EN');
  const [current, setPage] = useState(() =>
    Object.hasOwn(pages, location.hash.slice(1)) ? location.hash.slice(1) : 'home',
  );
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [saving, setSaving] = useState(false);
  const [filmBusy, setFilmBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(() => (data === initial.content ? '' : 'Recovered your local draft.'));
  const [persistent, setPersistent] = useState(true);
  const lastChange = useRef(0);
  const menuButton = useRef<HTMLButtonElement>(null);
  const main = useRef<HTMLElement>(null);
  const sidebar = useRef<HTMLDivElement>(null);
  const dirty = data !== saved.content;
  const initialLibrary = useMemo(() => {
    const urls = new Set<string>();
    collectImages(initial.content, urls);
    return urls;
  }, [initial]);
  const library = useMemo(() => {
    const urls = new Set(initialLibrary);
    for (const key of sections) {
      if (data[key] !== initial.content[key]) collectImages(data[key], urls);
    }
    return [...urls];
  }, [data, initial, initialLibrary]);

  useLayoutEffect(() => {
    if (!open) return;
    const background = main.current!;
    const trigger = menuButton.current;
    const desktop = window.matchMedia('(min-width: 961px)');
    const close = () => setOpen(false);
    desktop.addEventListener('change', close);
    background.inert = true;
    sidebar.current?.querySelector<HTMLElement>('[aria-current="page"]')?.focus();
    return () => {
      desktop.removeEventListener('change', close);
      background.inert = false;
      trigger?.focus({ preventScroll: true });
    };
  }, [open]);
  useEffect(() => {
    if (!filmBusy && (!dirty || persistent)) return;
    const leaving = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', leaving);
    return () => window.removeEventListener('beforeunload', leaving);
  }, [dirty, persistent, filmBusy]);
  useEffect(() => {
    const move = () => {
      const id = location.hash.slice(1);
      setPage(Object.hasOwn(pages, id) ? id : 'home');
      setOpen(false);
      window.scrollTo(0, 0);
      lastChange.current = 0;
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('hashchange', move);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('hashchange', move);
      window.removeEventListener('keydown', key);
    };
  }, []);
  function canLeaveSection() {
    return !filmBusy || confirm('Leave this section and cancel the video upload?');
  }
  function go(id: string, event?: React.MouseEvent<HTMLAnchorElement>) {
    if (event?.metaKey || event?.ctrlKey || event?.shiftKey || event?.altKey) return;
    event?.preventDefault();
    setOpen(false);
    if (current !== id && canLeaveSection()) location.hash = id;
  }
  function replace(next: Website) {
    setNotice('');
    setError('');
    const draft = changes(saved.content, next).length ? next : null;
    setData(draft ?? saved.content);
    setPersistent(saveDraft(draft, saved.revision));
  }
  function change(next: Website) {
    const now = Date.now();
    if (!history.length || now - lastChange.current > 550) setHistory((prior) => [...prior.slice(-29), data]);
    lastChange.current = now;
    replace(next);
  }
  function undo() {
    const next = history.at(-1);
    if (next) {
      replace(next);
      setHistory(history.slice(0, -1));
      lastChange.current = 0;
    }
  }
  function preview(path: string) {
    if (filmBusy || !/^\/(?!\/)/.test(path)) return;
    const tab = window.open('about:blank', '_blank');
    if (!tab) {
      setError('Allow this site to open a preview tab.');
      return;
    }
    try {
      const serialized = JSON.stringify(data, (_, v) =>
        typeof v === 'string' && mode === 'github'
          ? v.replace(/\/uploads\/[a-z0-9_-]+\.webp/gi, (u) => '/api/editor?asset=' + encodeURIComponent(u))
          : v,
      );
      tab.sessionStorage.setItem('keiken.editor.preview', serialized);
      tab.opener = null;
      tab.location.replace(path + '?keikenPreview=1&lang=' + lang.toLowerCase());
    } catch {
      tab.close();
      setError('Preview needs browser storage. Enable it and try again.');
    }
  }
  async function persist() {
    setSaving(true);
    setError('');
    try {
      const { revision } = await api<{ revision: string }>({
        action: 'save',
        revision: saved.revision,
        content: data,
      });
      setSaved({ mode, content: data, revision });
      setHistory([]);
      saveDraft(null, revision);
      setNotice(
        mode === 'local' ? 'Saved to the local website.' : 'Saved to GitHub. The live site updates after deployment.',
      );
    } catch (e) {
      setError(errorText(e));
      window.scrollTo(0, 0);
    } finally {
      setSaving(false);
      setConfirming(false);
    }
  }
  const model = { lang, data, change, preview };
  const [title, path] = pages[current];
  const view = () => {
    switch (current) {
      case 'home':
        return <HomeEditor model={model} go={go} />;
      case 'featured':
        return <Featured {...model} />;
      case 'projects':
        return <Projects {...model} />;
      case 'services':
        return <ServicesEditor model={model} />;
      case 'team':
        return <TeamEditor {...model} />;
      case 'clients':
        return <ClientsEditor {...model} />;
      case 'articles':
        return <ArticlesEditor {...model} />;
      case 'testimonials':
        return <TestimonialsEditor {...model} />;
      case 'contact':
        return <ContactEditor model={model} />;
      case 'privacy':
        return <PrivacyEditor model={model} />;
      case 'seo':
        return <CopyPanel model={model} groups={['meta', 'seo']} firstOpen />;
      default:
        return (
          <CopyPanel
            model={model}
            groups={['nav', 'footer', 'work', 'categories', 'project', 'dock', 'notFound']}
            firstOpen
          />
        );
    }
  };
  return (
    <Source.Provider value={mode}>
      <Library.Provider value={library}>
        <div className={'ed-shell' + (open ? ' expanded' : '')}>
          {open && <button tabIndex={-1} aria-hidden="true" className="ed-shade" onClick={() => setOpen(false)} />}
          <div
            ref={sidebar}
            className="ed-side"
            id="studio-menu"
            role={open ? 'dialog' : 'complementary'}
            aria-modal={open || undefined}
            aria-label={open ? 'Website sections' : undefined}
          >
            <div className="ed-logo">
              <a href="#home" onClick={(event) => go('home', event)}>
                <img src={logo} alt="Keiken" />
                <span>Studio</span>
              </a>
              {open && (
                <button className="ed-btn" aria-label="Close menu" onClick={() => setOpen(false)}>
                  {icon('M5 5l14 14M5 19 19 5')}
                </button>
              )}
            </div>
            <nav aria-label="Edit website">
              {groups.map(([name, ids]) => (
                <section key={name}>
                  <h2>{name}</h2>
                  {ids.map((id) => (
                    <a
                      key={id}
                      href={'#' + id}
                      aria-current={current === id ? 'page' : undefined}
                      onClick={(event) => go(id, event)}
                    >
                      {icon(pages[id][2])}
                      {pages[id][0]}
                      {id === 'projects' && <span>{data.projects.length}</span>}
                    </a>
                  ))}
                </section>
              ))}
            </nav>
            <div className="ed-side-end">
              <a href="/" target="_blank" rel="noreferrer">
                View website {icon('M6 18 18 6M7 6h11v11')}
              </a>
              {mode === 'github' && (
                <button
                  className="ed-link"
                  onClick={async () => {
                    if (!canLeaveSection()) return;
                    try {
                      await api({ action: 'logout' });
                      exit();
                    } catch (e) {
                      setError(errorText(e));
                    }
                  }}
                >
                  Sign out
                </button>
              )}
            </div>
          </div>
          <main className="ed-main" ref={main}>
            <header className="ed-top">
              <button
                ref={menuButton}
                className="ed-menu ed-btn"
                aria-label="Editor menu"
                aria-expanded={open}
                aria-controls="studio-menu"
                onClick={() => setOpen(!open)}
              >
                {icon('M3 5h18M3 12h18M3 19h18')}
              </button>
              <span className="ed-status" data-dirty={dirty || filmBusy} aria-live="polite">
                {filmBusy
                  ? 'Processing video…'
                  : dirty
                    ? persistent
                      ? 'Draft on this device'
                      : 'Unsaved changes'
                    : mode === 'local'
                      ? 'Local website'
                      : 'Saved to GitHub'}
              </span>
              <div className="ed-actions">
                {dirty && (
                  <button
                    className="ed-btn ed-undo"
                    title="Undo"
                    aria-label="Undo"
                    disabled={filmBusy || !history.length}
                    onClick={undo}
                  >
                    {icon('M4 10h10a6 6 0 0 1 0 12H8M9 5l-5 5 5 5')}
                  </button>
                )}
                <button
                  className="ed-btn"
                  disabled={filmBusy}
                  onClick={() => preview(current === 'articles' && !data.posts.length ? '/' : path)}
                >
                  {icon('M2 12Q6 4 12 4T22 12Q18 20 12 20T2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0')} Preview
                </button>
                <button
                  className="ed-btn primary"
                  disabled={!dirty || saving || filmBusy}
                  onClick={() => setConfirming(true)}
                >
                  Save changes
                </button>
              </div>
            </header>
            <div className="ed-page">
              <div className="ed-title ed-row">
                <h1>{title}</h1>
                <div className="ed-switch" role="group" aria-label="Content language">
                  {(['EN', 'PL'] as const).map((l) => (
                    <button
                      key={l}
                      aria-pressed={lang === l}
                      onClick={() => {
                        setLang(l);
                        lastChange.current = 0;
                      }}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
              {error && (
                <div role="alert" className="ed-note ed-row">
                  {error}
                  <button className="ed-link" onClick={() => setError('')}>
                    Dismiss
                  </button>
                </div>
              )}
              {notice && (
                <div className="ed-note ed-row" role="status">
                  {notice}
                  <button className="ed-link" onClick={() => setNotice('')}>
                    Dismiss
                  </button>
                </div>
              )}
              <div className="ed-stack" key={current}>
                <FilmActivity.Provider value={{ busy: filmBusy, setBusy: setFilmBusy }}>
                  {view()}
                </FilmActivity.Provider>
              </div>
              {dirty && (
                <button
                  className="ed-link ed-reset"
                  disabled={filmBusy}
                  onClick={() => {
                    if (confirm('Discard all edits since your last save in both languages?')) {
                      replace(saved.content);
                      setHistory([]);
                    }
                  }}
                >
                  Discard draft
                </button>
              )}
            </div>
          </main>
        </div>
        {confirming && (
          <Dialog
            title="Review changes"
            close={() => {
              if (!saving) setConfirming(false);
            }}
          >
            <p>
              {mode === 'local'
                ? 'Save these edits to this local website? The public site stays unchanged.'
                : 'Publish these changes on keiken.pl? The new version will go live after the site finishes rebuilding.'}
            </p>
            <ul>
              {changes(saved.content, data).map((k) => (
                <li key={k}>{names[k]}</li>
              ))}
            </ul>
            <div className="ed-actions">
              <button disabled={saving || filmBusy} className="ed-btn primary" onClick={() => void persist()}>
                {saving ? 'Saving…' : mode === 'local' ? 'Save locally' : 'Save to GitHub'}
              </button>
              <button disabled={saving} className="ed-btn" onClick={() => setConfirming(false)}>
                Keep editing
              </button>
            </div>
          </Dialog>
        )}
      </Library.Provider>
    </Source.Provider>
  );
}

function Session() {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [status, setStatus] = useState<'initial' | 'login' | 'error'>('initial');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function load(password?: string) {
    setBusy(true);
    setError('');
    try {
      if (password) await api({ action: 'login', password });
      setLoaded(await api<Loaded>());
    } catch (e) {
      const login = (e as { status?: number }).status === 401;
      setStatus(login ? 'login' : 'error');
      if (password || !login) setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    void load();
  }, []);
  if (loaded)
    return (
      <Studio
        initial={loaded}
        exit={() => {
          setLoaded(null);
          setStatus('login');
        }}
      />
    );
  return (
    <main className="ed-access">
      <section className="ed-panel ed-stack">
        <img width="125" src={logo} alt="Keiken" />
        <h1>Website editor</h1>
        {error && <p role="alert">{error}</p>}
        {status === 'login' ? (
          <form
            className="ed-stack"
            onSubmit={(e) => {
              e.preventDefault();
              void load(String(new FormData(e.currentTarget).get('password')));
              e.currentTarget.reset();
            }}
          >
            <label className="ed-field">
              Editor password
              <input type="password" name="password" autoComplete="current-password" required />
            </label>
            <button className="ed-btn primary" disabled={busy}>
              Sign in
            </button>
          </form>
        ) : status === 'error' ? (
          <button className="ed-btn" disabled={busy} onClick={() => void load()}>
            Try again
          </button>
        ) : (
          <div role="status">Opening studio…</div>
        )}
      </section>
    </main>
  );
}
createRoot(document.getElementById('studio')!).render(<Session />);
