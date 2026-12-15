import { Readable } from 'node:stream';
import { expect, test } from '@playwright/test';
import { createContact } from '../server/contact.js';

// The contact form's server side: server/contact.js (logic) and api/contact.js (the Vercel
// Function around it). A fake transport stands in for Google Workspace SMTP.
const SITE = 'https://www.keiken.pl';
const valid = { name: 'Ann Example', company: 'Acme', email: 'ann@example.com', type: 'Video', message: 'Hello\nTwo lines' };

type Mail = { to: string; replyTo: { address: string }; subject: string; text: string };

function setup(env: Record<string, string> = {}) {
  const sent: Mail[] = [];
  const contact = createContact(env, { transport: { sendMail: async (m: object) => void sent.push(m as Mail) } });
  const post = (body: unknown, extra: Record<string, string> = {}) =>
    contact.handle({ method: 'POST', origin: SITE, host: 'www.keiken.pl', contentType: 'application/json', ip: '198.51.100.7', body, ...extra });
  return { contact, sent, post };
}

test('valid enquiry is mailed to the team with the visitor as Reply-To', async () => {
  const { sent, post } = setup();
  const res = await post({ ...valid, name: 'Ann\r\nBcc: evil@x.com' });
  expect(res.status).toBe(200);
  expect(res.headers?.['Access-Control-Allow-Origin']).toBe(SITE);
  expect(sent).toHaveLength(1);
  expect(sent[0].to).toBe('hello@keiken.pl');
  expect(sent[0].replyTo.address).toBe('ann@example.com');
  expect(sent[0].subject).toBe('Website enquiry — Ann Bcc: evil@x.com (Acme)'); // header injection flattened
  expect(sent[0].text).toBe('Hello\nTwo lines\n\n—\nName: Ann Bcc: evil@x.com\nCompany: Acme\nEmail: ann@example.com\nProject type: Video');
});

test('rejects overlong fields without sending a partial enquiry', async () => {
  const { sent, post } = setup();
  const limits = { name: 120, company: 160, email: 200, type: 80, message: 5000 };
  for (const [field, limit] of Object.entries(limits)) {
    const value = field === 'email' ? 'a'.repeat(limit - 4) + '@b.co' : 'x'.repeat(limit + 1);
    const res = await post({ ...valid, [field]: value });
    expect(res.status).toBe(400);
    expect(res.body.fields).toEqual({ [field]: 'too_long' });
  }
  expect(sent).toHaveLength(0);
});

test('keeps the last characters of a brief at the limit', async () => {
  const { sent, post } = setup();
  const message = 'x'.repeat(4996) + ' END';
  expect((await post({ ...valid, message })).status).toBe(200);
  expect(sent[0].text).toContain(message);
});

test('an empty project type is left out of the email', async () => {
  const { sent, post } = setup();
  expect((await post({ ...valid, type: '' })).status).toBe(200);
  expect(sent[0].text).not.toContain('Project type');
});

test('rejects bad input, other sites and wrong methods; honeypot pretends success', async () => {
  const { contact, sent, post } = setup();
  expect((await post({ ...valid, email: 'nope' })).status).toBe(400);
  expect((await post(valid, { origin: 'https://evil.example' })).status).toBe(403);
  expect((await post(valid, { contentType: 'text/plain' })).status).toBe(415);
  expect((await post(['not', 'an', 'object'])).status).toBe(400);
  expect((await contact.handle({ method: 'GET', origin: SITE })).status).toBe(405);
  expect((await post({ ...valid, website: 'spam.example' })).status).toBe(200);
  expect(sent).toHaveLength(0); // nothing sent
});

test("the site's own deployments are allowed (www, bare domain and previews)", async () => {
  const { post } = setup();
  expect((await post(valid, { origin: 'https://keiken.pl', host: 'www.keiken.pl' })).status).toBe(200);
  expect((await post(valid, { origin: 'https://www.keiken.pl', host: 'keiken.pl' })).status).toBe(200);
  expect((await post(valid, { origin: 'https://keiken-site-git-main-team.vercel.app', host: 'keiken-site-git-main-team.vercel.app' })).status).toBe(200);
  expect((await post(valid, { origin: 'https://keiken-site-git-main-team.vercel.app', host: 'keiken.pl' })).status).toBe(403);
});

test('rate limit per visitor', async () => {
  const { post } = setup({ RATE_LIMIT: '3' });
  const ip = { ip: '203.0.113.9' };
  for (let i = 0; i < 3; i++) expect((await post(valid, ip)).status).toBe(200);
  expect((await post(valid, ip)).status).toBe(429);
});

test('without mail settings it asks the page to use the email app instead', async () => {
  const contact = createContact({});
  expect(contact.configured).toBe(false);
  const res = await contact.handle({ method: 'POST', origin: SITE, host: 'keiken.pl', contentType: 'application/json', body: valid });
  expect(res.status).toBe(503);
  expect(res.body.fallback).toBe('mailto');
  // Invalid input is still reported as such first.
  expect((await contact.handle({ method: 'POST', origin: SITE, host: 'keiken.pl', contentType: 'application/json', body: {} })).status).toBe(400);
});

test.describe('Vercel Function adapter (api/contact.js)', () => {
  type Res = { statusCode: number; headers: Record<string, string>; body: string; setHeader(k: string, v: string): void; end(b?: string): void };
  const mockRes = (): Res => ({
    statusCode: 0,
    headers: {},
    body: '',
    setHeader(k, v) {
      this.headers[k.toLowerCase()] = v;
    },
    end(b = '') {
      this.body = b;
    },
  });
  const mockReq = (raw: string, headers: Record<string, string> = {}, parsed?: unknown) => {
    const req = Object.assign(Readable.from([Buffer.from(raw)]), {
      method: 'POST',
      headers: { origin: SITE, host: 'keiken.pl', 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(raw)), ...headers },
      socket: { remoteAddress: '192.0.2.1' },
    });
    if (parsed !== undefined) Object.defineProperty(req, 'body', { value: parsed });
    return req;
  };

  test('reads the body (raw or pre-parsed) and answers JSON', async () => {
    delete process.env.SMTP_HOST;
    const { default: handler } = await import('../api/contact.js');
    // No SMTP settings in the test environment: valid input → 503 + mailto fallback.
    let res = mockRes();
    await handler(mockReq(JSON.stringify(valid)), res);
    expect(res.statusCode).toBe(503);
    expect(res.headers['content-type']).toContain('application/json');
    expect(res.headers['cache-control']).toBe('no-store');
    expect(JSON.parse(res.body)).toMatchObject({ fallback: 'mailto' });

    res = mockRes();
    await handler(mockReq('', {}, { ...valid, email: 'nope' }), res); // body already parsed by Vercel
    expect(res.statusCode).toBe(400);

    res = mockRes();
    await handler(mockReq('{not json'), res);
    expect(res.statusCode).toBe(400);

    res = mockRes();
    await handler(mockReq(JSON.stringify({ ...valid, message: 'x'.repeat(30_000) })), res);
    expect(res.statusCode).toBe(413);

    res = mockRes();
    await handler(mockReq(JSON.stringify(valid), { origin: 'https://evil.example' }), res);
    expect(res.statusCode).toBe(403);
  });
});
