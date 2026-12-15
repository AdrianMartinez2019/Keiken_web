import type { Dict } from '../i18n/en';
import { site } from './site';

export type ContactFields = { name: string; company: string; email: string; type: string; message: string };

/**
 * Where enquiries go. On Vercel builds this defaults to the site's own function, /api/contact
 * (see vite.config.ts); VITE_CONTACT_ENDPOINT overrides it (see .env.example).
 */
const CONTACT_ENDPOINT = (import.meta.env.VITE_CONTACT_ENDPOINT ?? '').trim();

type SubmitResult = 'sent' | 'mailto';

/**
 * Require a 2xx response and, for our own function, explicit JSON confirmation. If the
 * endpoint says mail isn't set up yet (503 + fallback), or there is no endpoint: hand the
 * enquiry to the visitor's email app, pre-filled, so it is never silently dropped.
 */
export async function submitContact(data: ContactFields, t: Dict): Promise<SubmitResult> {
  const viaEmailApp = (): SubmitResult => {
    window.location.href = mailtoFor(data, t);
    return 'mailto';
  };
  if (!CONTACT_ENDPOINT) return viaEmailApp();
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(CONTACT_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...data, _subject: `Website enquiry — ${data.name}`, _replyto: data.email }),
      signal: ctrl.signal,
    });
    if (res.status === 503) {
      const reply = (await res.json().catch(() => null)) as { fallback?: string } | null;
      if (reply?.fallback === 'mailto') return viaEmailApp();
    }
    if (!res.ok) throw new Error(`Contact endpoint responded ${res.status}`);
    // A login redirect or an HTML fallback can also return 200. Only the built-in
    // handler promises this response shape. External form services may use 204.
    const endpoint = new URL(CONTACT_ENDPOINT, window.location.href);
    if (endpoint.origin === window.location.origin && /^\/api\/contact\/?$/.test(endpoint.pathname)) {
      const reply = (await res.json().catch(() => null)) as { ok?: unknown } | null;
      if (reply?.ok !== true) throw new Error('The contact function did not confirm delivery');
    }
    return 'sent';
  } finally {
    window.clearTimeout(timer);
  }
}

function mailtoFor(d: ContactFields, t: Dict) {
  const labels = t.contact;
  const subject = `${labels.mailSubject} — ${d.name}${d.company ? ` (${d.company})` : ''}`;
  const lines = [d.message, '', '—', `${labels.name}: ${d.name}`];
  if (d.company) lines.push(`${labels.company}: ${d.company}`);
  lines.push(`${labels.email}: ${d.email}`);
  if (d.type) {
    const category = t.categories[d.type as keyof Dict['categories']] ?? labels.typeOther;
    lines.push(`${labels.type}: ${category}`);
  }
  const body = lines.join('\n');
  return `mailto:${site.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
