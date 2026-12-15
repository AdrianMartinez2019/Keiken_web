// Contact-form logic, used by the Vercel function (api/contact.js) and the tests.
//   POST { name, company, email, type, message, website } → emails the enquiry to the team
// Mail goes out through the site's own mailbox (Google Workspace SMTP, see README), with the
// visitor as Reply-To. No mail settings yet → 503 with `fallback: 'mailto'`, and the page hands
// the enquiry to the visitor's email app instead, so nothing is ever silently lost.

export const MAX_BODY = 20_000;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
// Keep these limits in sync with the form. Never silently cut off part of a brief.
const FIELD_LIMITS = { name: 120, company: 160, email: 200, type: 80, message: 5000 };
const clean = (v) => (typeof v === 'string' ? v.replace(/\r/g, '').trim() : '');
const oneLine = (v) => clean(v).replace(/\n+/g, ' ');
const hostOf = (url) => {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
};

/**
 * @param {Record<string, string | undefined>} env  SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
 *   CONTACT_TO, CONTACT_FROM, ALLOWED_ORIGINS, RATE_LIMIT, CONTACT_DRY_RUN
 * @param {{ transport?: { sendMail(mail: object): Promise<unknown> } }} [options]
 */
export function createContact(env = process.env, { transport } = {}) {
  const TO = env.CONTACT_TO || 'hello@keiken.pl';
  const FROM = env.CONTACT_FROM || env.SMTP_USER || TO;
  const ORIGINS = (env.ALLOWED_ORIGINS || 'https://keiken.pl,https://www.keiken.pl')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const DRY_RUN = env.CONTACT_DRY_RUN === '1'; // tests / local: log instead of sending
  const LIMIT = { count: Number(env.RATE_LIMIT || 5), windowMs: 10 * 60_000 }; // per visitor
  const configured = DRY_RUN || Boolean(transport) || Boolean(env.SMTP_HOST && env.SMTP_USER && env.SMTP_PASS);

  let mailer = transport;
  async function getMailer() {
    if (mailer) return mailer;
    const nodemailer = (await import('nodemailer')).default;
    const port = Number(env.SMTP_PORT || 465);
    mailer = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      // Stay well inside the function's time limit and the page's 15 s timeout.
      connectionTimeout: 8_000,
      greetingTimeout: 8_000,
      socketTimeout: 12_000,
    });
    return mailer;
  }

  // Best effort on serverless (each warm instance keeps its own window); the honeypot, the
  // origin check and validation do the rest.
  const hits = new Map();
  function limited(ip) {
    const now = Date.now();
    const recent = (hits.get(ip) ?? []).filter((t) => now - t < LIMIT.windowMs);
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v[v.length - 1] > LIMIT.windowMs) hits.delete(k);
    return recent.length > LIMIT.count;
  }

  /** The site's own pages (any deployment: production, preview) and the listed origins. */
  const originAllowed = (origin, host) => ORIGINS.includes(origin) || (Boolean(host) && hostOf(origin) === host);

  /**
   * One request in, one response out.
   * @param {{ method?: string, origin?: string, host?: string, contentType?: string, ip?: string, body?: unknown }} req
   * @returns {Promise<{ status: number, body: Record<string, unknown>, headers?: Record<string, string>, mail?: object }>}
   */
  async function handle({ method = 'GET', origin = '', host = '', contentType = '', ip = '', body }) {
    const cors = origin && originAllowed(origin, host) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : undefined;

    if (method === 'OPTIONS') {
      if (!cors) return { status: 403, body: { error: 'Origin not allowed' } };
      return {
        status: 204,
        body: {},
        headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type, Accept', 'Access-Control-Max-Age': '86400' },
      };
    }
    if (method !== 'POST') return { status: 405, body: { error: 'Method not allowed' }, headers: { Allow: 'POST' } };
    // Browsers always send Origin on a fetch POST: refuse other websites.
    if (origin && !cors) return { status: 403, body: { error: 'Origin not allowed' } };
    if (!contentType.includes('application/json')) return { status: 415, body: { error: 'Send JSON' }, headers: cors };
    if (body === null || typeof body !== 'object' || Array.isArray(body)) return { status: 400, body: { error: 'Invalid request' }, headers: cors };
    if (limited(ip || 'unknown')) {
      return { status: 429, body: { error: 'Too many messages, please try again later or email us directly.' }, headers: cors };
    }

    // Honeypot: bots fill the hidden "website" field. Pretend success, send nothing.
    if (clean(body.website)) return { status: 200, body: { ok: true }, headers: cors };

    const name = oneLine(body.name);
    const company = oneLine(body.company);
    const email = oneLine(body.email);
    const type = oneLine(body.type);
    const message = clean(body.message);
    const errors = {};
    if (!name) errors.name = 'required';
    if (!EMAIL.test(email)) errors.email = 'invalid';
    if (!message) errors.message = 'required';
    for (const [field, limit] of Object.entries(FIELD_LIMITS)) {
      if (typeof body[field] === 'string' && body[field].length > limit) errors[field] = 'too_long';
    }
    if (Object.keys(errors).length) return { status: 400, body: { error: 'Invalid fields', fields: errors }, headers: cors };

    // Not set up yet: let the page open the visitor's email app with the message instead.
    if (!configured) return { status: 503, body: { error: 'Mail is not configured', fallback: 'mailto' }, headers: cors };

    const mail = {
      from: { name: 'Keiken website', address: FROM },
      to: TO,
      replyTo: { name, address: email },
      subject: `Website enquiry — ${name}${company ? ` (${company})` : ''}`,
      text: [
        message,
        '',
        '—',
        `Name: ${name}`,
        ...(company ? [`Company: ${company}`] : []),
        `Email: ${email}`,
        ...(type ? [`Project type: ${type}`] : []),
      ].join('\n'),
    };

    try {
      if (DRY_RUN) console.log(`[contact] dry run: ${JSON.stringify(mail)}`);
      else await (await getMailer()).sendMail(mail);
      return { status: 200, body: { ok: true }, headers: cors, mail };
    } catch (e) {
      console.error('[contact] send failed:', e instanceof Error ? e.message : e);
      return { status: 502, body: { error: 'Could not send right now.' }, headers: cors };
    }
  }

  return { handle, configured };
}
