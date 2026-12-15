// One-off: turn the content in src/content/ into a Sanity import file, so the CMS starts with
// everything that's on the site today (client logos are uploaded with it).
//   npm run cms:seed               → studio/seed/content.ndjson
//   cd studio && npm run seed      → imports it into the production dataset
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

// Load the TypeScript content modules exactly as the site does (asset imports included).
// The local* exports are always the files' own content, whether or not a CMS is configured.
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const load = (m) => vite.ssrLoadModule(`/src/content/${m}.ts`);
const [{ localProjects }, { localClients }, { localTestimonials }, { localPosts }] = await Promise.all(
  ['projects', 'clients', 'testimonials', 'posts'].map(load),
);
await vite.close();

const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const rank = (i) => `0|${String((i + 1) * 10000).padStart(6, '0')}:`; // orderable-document-list format
const asset = (url) => ({ _type: 'image', _sanityAsset: `image@${pathToFileURL(resolve(`${url.startsWith('/logos/') ? './public' : '.'}${url.split('?')[0]}`)).href}` });
let k = 0;
const key = () => `k${(k++).toString(36)}`;

const docs = [];
localClients.forEach((c, i) =>
  docs.push({
    _id: `client-${slug(c.name)}`,
    _type: 'client',
    orderRank: rank(i),
    name: c.name,
    showInLogos: true,
    logo: asset(c.logo),
    logoColor: asset(c.color),
    scale: c.scale ?? 1,
  }),
);
// Clients that have projects but no logo yet.
for (const name of new Set(localProjects.map((p) => p.client))) {
  if (!docs.some((d) => d._id === `client-${slug(name)}`)) docs.push({ _id: `client-${slug(name)}`, _type: 'client', orderRank: rank(docs.length), name, showInLogos: false });
}
localProjects.forEach((p, i) =>
  docs.push({
    _id: `project-${p.slug}`,
    _type: 'project',
    orderRank: rank(i),
    title: p.title,
    slug: { _type: 'slug', current: p.slug },
    client: { _type: 'reference', _ref: `client-${slug(p.client)}` },
    category: p.category,
    context: p.context,
    ...(p.meta ? { meta: p.meta } : {}),
    challenge: p.challenge,
    made: p.made,
    ...(p.results ? { results: p.results.map((r) => ({ _key: key(), ...r })) } : {}),
    // Covers, films and galleries are still placeholders on the site: added in the CMS.
  }),
);
localTestimonials.forEach((t, i) =>
  docs.push({
    _id: `testimonial-${i + 1}`,
    _type: 'testimonial',
    orderRank: rank(i),
    quote: t.quote,
    name: t.name,
    role: t.role,
    client: { _type: 'reference', _ref: `client-${slug(t.company)}` },
    ...(t.project ? { project: { _type: 'reference', _ref: `project-${t.project}` } } : {}),
  }),
);
const STYLE = { p: 'normal', h2: 'h2', quote: 'blockquote' };
localPosts.forEach((p) =>
  docs.push({
    _id: `post-${p.slug}`,
    _type: 'post',
    title: p.title,
    slug: { _type: 'slug', current: p.slug },
    category: p.category,
    date: p.date,
    excerpt: p.excerpt,
    body: p.body
      .filter((b) => b.type in STYLE)
      .map((b) => ({ _type: 'block', _key: key(), style: STYLE[b.type], markDefs: [], children: [{ _type: 'span', _key: key(), text: b.text, marks: [] }] })),
  }),
);

mkdirSync('studio/seed', { recursive: true });
writeFileSync('studio/seed/content.ndjson', docs.map((d) => JSON.stringify(d)).join('\n') + '\n');
const count = (t) => docs.filter((d) => d._type === t).length;
console.log(`seed: ${count('project')} projects, ${count('client')} clients, ${count('testimonial')} testimonials, ${count('post')} posts → studio/seed/content.ndjson`);
