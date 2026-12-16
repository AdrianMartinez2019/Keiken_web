import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { z } from 'zod';

export class EditorError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const derive = promisify(scrypt);
const filename = 'studio/editors-v1.json';
// Compare a stable document fingerprint in the UI and use the original
// storage ETag as the atomic condition on writes.
const fingerprint = rows => createHash('sha256').update(JSON.stringify(rows)).digest('hex');
const empty = () => ({ revision: 'empty', records: [] });
const changed = () => new EditorError(409, 'The user list changed. Refresh it before trying again.');
const unavailable = () => new EditorError(503, 'Private user storage is unavailable. Try again shortly.');
const name = z.string().trim().min(1).max(80).regex(/^[^<>\p{Cc}]+$/u);
const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const records = z.array(z.strictObject({
  id: z.string().regex(/^[a-f0-9]{32}$/), name, email, createdAt: z.iso.datetime(),
  salt: z.string().regex(/^[a-f0-9]{32}$/),
  hash: z.string().regex(/^[a-f0-9]{64}$/),
  version: z.string().regex(/^[a-f0-9]{32}$/),
})).max(100);
const randomId = () => randomBytes(16).toString('hex');
const hash = (password, salt) => derive(password, Buffer.from(salt, 'hex'), 32, {
  N: 131072, r: 8, p: 1, maxmem: 160 * 1024 * 1024,
});
const profile = ({ id, name, email, createdAt }) => ({ id, name, email, createdAt });
export const owner = { id: 'owner', name: 'Owner', role: 'owner' };

// Vite's loopback-only editor never connects to production storage.
export function temporaryUsers() {
  let state = empty();
  return {
    read: async () => structuredClone(state),
    async write(next, revision) {
      if (revision !== state.revision) throw changed();
      state = { records: structuredClone(next), revision: randomId() };
      return state.revision;
    },
  };
}

// Only the private store can hold account records. Never fall back to the
// public film store or write account data into the client's GitHub content.
export function privateUsers(storeId, storage = () => import('@vercel/blob')) {
  function access() {
    if (!storeId) throw unavailable();
    return { access: 'private', storeId, abortSignal: AbortSignal.timeout(12000) };
  }
  return {
    async read() {
      const { get } = await storage();
      const result = await get(filename, { ...access(), useCache: false });
      if (!result) return empty();
      if (!result.stream || !result.blob.etag || result.blob.size > 250_000) throw unavailable();
      const rows = records.parse(await new Response(result.stream).json());
      return { records: rows, revision: fingerprint(rows), etag: result.blob.etag };
    },
    async write(next, revision, etag) {
      if (revision !== 'empty' && !etag) throw unavailable();
      const { put, BlobPreconditionFailedError } = await storage();
      try {
        // Validation normalizes the record fields. Fingerprint the same
        // representation that a subsequent read will return.
        const rows = records.parse(next);
        await put(filename, JSON.stringify(rows), {
          ...access(), contentType: 'application/json', addRandomSuffix: false,
          ...(revision === 'empty' ? { allowOverwrite: false } : { ifMatch: etag }),
        });
        return fingerprint(rows);
      } catch (e) {
        if (e instanceof BlobPreconditionFailedError) throw changed();
        throw e;
      }
    },
  };
}

async function storageCall(call) {
  try {
    return await call();
  } catch (error) {
    if (error instanceof EditorError) throw error;
    throw unavailable();
  }
}

export function accounts(store, now) {
  const read = () => storageCall(() => store.read());
  return {
    async authenticate(address, password) {
      const normalized = email.safeParse(address);
      if (!normalized.success || typeof password !== 'string' || password.length > 256) return null;
      const { records } = await read();
      const editor = records.find(record => record.email === normalized.data);
      // Same work for an unknown address and a wrong password.
      const actual = await hash(password, editor?.salt ?? randomId());
      if (!editor || !timingSafeEqual(actual, Buffer.from(editor.hash, 'hex'))) return null;
      return editor;
    },
    async resolve(id, version) {
      const { records } = await read();
      const user = records.find(item => item.id === id && item.version === version);
      if (!user) throw new EditorError(401, 'Your access changed. Sign in again.');
      return { ...profile(user), role: 'editor' };
    },
    async manage(user, body) {
      if (user.role !== 'owner') throw new EditorError(403, 'Only the owner can manage users.');
      const { records, revision, etag } = await read();
      if (body.action === 'users') return { users: records.map(profile), revision };
      if (body.revision !== revision) throw changed();

      let index = records.findIndex(row => row.id === body.id);
      if (body.action === 'createUser') {
        const fullName = name.safeParse(body.name);
        const address = email.safeParse(body.email);
        if (!fullName.success || !address.success) throw new EditorError(400, 'Enter a name and a valid email address.');
        if (records.some(row => row.email === address.data)) throw new EditorError(409, 'That email already has an editor login.');
        if (records.length >= 100) throw new EditorError(400, 'This Studio already has 100 editors.');
        index = records.length;
        records.push({ id: randomId(), name: fullName.data, email: address.data, createdAt: new Date(now()).toISOString() });
      } else if (index === -1) {
        throw new EditorError(404, 'That editor no longer exists.');
      }

      let password;
      if (body.action === 'removeUser') {
        records.splice(index, 1);
      } else {
        password = randomBytes(24).toString('base64url');
        const salt = randomId();
        records[index] = {
          ...records[index], salt, version: randomId(), hash: (await hash(password, salt)).toString('hex'),
        };
      }
      const next = await storageCall(() => store.write(records, revision, etag));
      return { users: records.map(profile), revision: next, password };
    },
  };
}
