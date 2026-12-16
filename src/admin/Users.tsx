import { useEffect, useState, type FormEvent } from 'react';
import { api, Dialog } from './Fields';
import s from './Users.module.css';

type Editor = { id: string; name: string; email: string; createdAt: string };
type Directory = { users: Editor[]; revision: string };
type Pending = { action: 'createUser' } | { action: 'resetUser' | 'removeUser'; editor: Editor };
type Login = { email: string; password: string };

const date = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const message = (error: unknown) => error instanceof Error ? error.message : 'Please try again.';

function LoginDetails({ details, local, close }: { details: Login; local: boolean; close: () => void }) {
  const [show, setShow] = useState(false);
  const [feedback, setFeedback] = useState('');
  async function copy() {
    const text = [
      'Keiken Studio',
      'https://www.keiken.pl/admin',
      'Choose “Sign in as editor” and enter these details.',
      'Email: ' + details.email,
      'Password: ' + details.password,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setFeedback('Login details copied. Share them privately with this editor.');
    } catch {
      setFeedback('Clipboard unavailable. Show the password to copy it manually.');
    }
  }
  return (
    <Dialog title="Login details" close={close}>
      <p>
        {local
          ? 'This account belongs to the local preview. Create it in the hosted Studio before sharing a login.'
          : 'Share these details privately. No email was sent. This password is only visible here until you close this window.'}
      </p>
      <div className={s.details}>
        <p className={s.email}>{details.email}</p>
        <label className="ed-field">
          Generated password
          <input
            className={s.password}
            readOnly
            type={show ? 'text' : 'password'}
            value={details.password}
            autoComplete="off"
            spellCheck={false}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
        <button className="ed-link" onClick={() => setShow(!show)}>
          {show ? 'Hide password' : 'Show password'}
        </button>
      </div>
      {feedback && <p role="status">{feedback}</p>}
      <div className="ed-actions">
        {!local && <button className="ed-btn primary" onClick={copy}>Copy login details</button>}
        <button className="ed-btn" onClick={close}>Done</button>
      </div>
    </Dialog>
  );
}

function EditAccess({
  pending, revision, close, complete,
}: {
  pending: Pending;
  revision: string;
  close: () => void;
  complete: (directory: Directory, details?: Login) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const removing = pending.action === 'removeUser';
  const editor = pending.action === 'createUser' ? null : pending.editor;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    const email = editor?.email ?? String(fields.get('email')).trim().toLowerCase();
    const data = editor ? { id: editor.id } : { name: String(fields.get('name')).trim(), email };
    setError('');
    setBusy(true);
    try {
      const { users, revision: next, password } = await api<Directory & { password?: string }>({
        action: pending.action, revision, ...data,
      });
      // Keep the generated password out of the list, site content and drafts.
      complete({ users, revision: next }, password ? { email, password } : undefined);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={!editor ? 'Add editor' : removing ? 'Remove editor?' : 'Reset password?'}
      close={(event?: React.SyntheticEvent) => busy ? event?.preventDefault() : close()}
    >
      <form className="ed-stack" onSubmit={submit}>
        {editor ? (
          <>
            <p className={s.identity}><strong>{editor.name}</strong><span>{editor.email}</span></p>
            <p>
              {removing
                ? 'This editor will lose access immediately. Their published work will stay on the website.'
                : 'Their current password and active sessions will stop working. Share the new password with them privately.'}
            </p>
          </>
        ) : (
          <>
            <p>Editors can upload media and publish website changes. You’ll receive a password to share privately.</p>
            <label className="ed-field">
              Full name
              <input name="name" autoComplete="off" maxLength={80} pattern="[^<>]*[^<>\s][^<>]*" required />
            </label>
            <label className="ed-field">
              Email address
              <input type="email" name="email" autoComplete="off" maxLength={254} required />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <div className="ed-actions">
          <button type="submit" className={removing ? 'ed-btn danger' : 'ed-btn primary'} disabled={busy}>
            {busy ? 'Updating…' : !editor ? 'Create editor' : removing ? 'Remove editor' : 'Reset password'}
          </button>
          <button type="button" className="ed-btn" disabled={busy} onClick={close}>Cancel</button>
        </div>
      </form>
    </Dialog>
  );
}

export function Users({ local }: { local: boolean }) {
  const [directory, setDirectory] = useState<Directory | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<Pending | null>(null);
  const [details, setDetails] = useState<Login | null>(null);
  const [notice, setNotice] = useState('');
  async function refresh() {
    setDirectory(null);
    setNotice('');
    setError('');
    try {
      setDirectory(await api<Directory>({ action: 'users' }));
    } catch (err) {
      setError(message(err));
    }
  }
  useEffect(() => { void refresh(); }, []);
  return (
    <>
      {local && (
        <div className="ed-note">
          Local preview. These accounts stay on this computer. Use <a className="ed-link" href="https://www.keiken.pl/admin#users">the hosted Studio</a> to grant website access.
        </div>
      )}
      <section className={'ed-panel ' + s.panel}>
        <div className="ed-row">
          <h2>Editors</h2>
          <button
            className="ed-btn primary"
            disabled={!directory || directory.users.length >= 100}
            onClick={() => setPending({ action: 'createUser' })}
          >
            Add editor
          </button>
        </div>
        <p className="ed-hint">
          Editors can change and publish site content. Only the owner can manage access. Changes here take effect immediately.
        </p>
        {notice && <p role="status">{notice}</p>}
        {error ? (
          <div className="ed-row">
            <p role="alert">{error}</p>
            <button className="ed-btn" onClick={refresh}>Try again</button>
          </div>
        ) : !directory ? (
          <p role="status">Loading editors…</p>
        ) : directory.users.length === 0 ? (
          <p className={s.empty}>Only you have access. Add an editor to give them their own login.</p>
        ) : (
          <>
            {directory.users.length >= 100 && <p>Remove an editor to add another account. The limit is 100.</p>}
            <ul className={s.list}>
              {directory.users.map((editor) => (
                <li key={editor.id}>
                  <div className={s.identity}>
                    <h3>{editor.name}</h3>
                    <span>{editor.email}</span>
                    <small>Added <time dateTime={editor.createdAt}>{date.format(new Date(editor.createdAt))}</time></small>
                  </div>
                  <div className="ed-actions">
                    <button className="ed-btn" onClick={() => setPending({ action: 'resetUser', editor })}>
                      Reset password
                    </button>
                    <button className="ed-btn danger" onClick={() => setPending({ action: 'removeUser', editor })}>
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      {pending && directory && (
        <EditAccess
          pending={pending}
          revision={directory.revision}
          close={() => setPending(null)}
          complete={(next, login) => {
            setDirectory(next);
            setPending(null);
            setDetails(login ?? null);
            setNotice(pending.action === 'removeUser' ? 'Editor removed.' : '');
          }}
        />
      )}
      {details && <LoginDetails details={details} local={local} close={() => setDetails(null)} />}
    </>
  );
}
