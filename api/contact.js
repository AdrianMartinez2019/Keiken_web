// Vercel Function: POST /api/contact. The logic lives in server/contact.js; this file only
// adapts Vercel's Node request/response to it. Settings: Vercel → Project → Settings →
// Environment Variables (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_TO; see README).
import { createContact, MAX_BODY } from '../server/contact.js';

const contact = createContact(process.env);

/** The JSON body, whether Vercel has already parsed it or not. Throws on bad JSON / too large. */
async function readBody(req) {
  const declared = Number(req.headers['content-length'] ?? 0);
  if (declared > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });

  let parsed;
  try {
    parsed = req.body; // Vercel's body helper parses JSON on access (and throws on bad JSON)
  } catch {
    throw Object.assign(new Error('bad json'), { status: 400 });
  }
  if (parsed !== undefined && parsed !== null && !Buffer.isBuffer(parsed)) {
    if (typeof parsed !== 'string') return parsed;
    if (parsed.length > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });
    return JSON.parse(parsed || '{}');
  }

  const chunks = [];
  let size = 0;
  if (Buffer.isBuffer(parsed)) chunks.push(parsed);
  else {
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY) throw Object.assign(new Error('too large'), { status: 413 });
      chunks.push(chunk);
    }
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw Object.assign(new Error('bad json'), { status: 400 });
  }
}

function reply(res, { status, body, headers }) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  for (const [k, v] of Object.entries(headers ?? {})) res.setHeader(k, v);
  res.end(status === 204 ? '' : JSON.stringify(body));
}

export default async function handler(req, res) {
  const first = (v) => String(Array.isArray(v) ? v[0] : (v ?? '')).split(',')[0].trim();
  const request = {
    method: req.method,
    origin: first(req.headers.origin),
    host: first(req.headers['x-forwarded-host'] ?? req.headers.host),
    contentType: first(req.headers['content-type']),
    ip: first(req.headers['x-real-ip'] ?? req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress),
  };
  if (req.method === 'POST' && request.contentType.includes('application/json')) {
    try {
      request.body = await readBody(req);
    } catch (e) {
      return reply(res, { status: e.status ?? 400, body: { error: 'Invalid request' } });
    }
  }
  return reply(res, await contact.handle(request));
}
