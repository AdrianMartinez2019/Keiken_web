// Runs before every build / dev start. With SANITY_PROJECT_ID set, fetches the published
// content from Sanity and writes .cms/content.json, which the site imports as `virtual:cms`.
// Without it, removes that file so the site uses the content in src/content/ (the fallback).
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { mapContent } from './map.mjs';
import { QUERY } from './query.mjs';

const OUT = '.cms/content.json';
const projectId = (process.env.SANITY_PROJECT_ID ?? '').trim();
const dataset = (process.env.SANITY_DATASET ?? 'production').trim();
const token = (process.env.SANITY_READ_TOKEN ?? '').trim(); // only for a private dataset

if (!projectId) {
  rmSync('.cms', { recursive: true, force: true });
  console.log('cms: SANITY_PROJECT_ID not set — using the content in src/content/');
  process.exit(0);
}

const host = token ? 'api.sanity.io' : 'apicdn.sanity.io';
const url = `https://${projectId}.${host}/v2025-02-19/data/query/${dataset}?query=${encodeURIComponent(QUERY)}`;
const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
if (!res.ok) throw new Error(`cms: Sanity responded ${res.status}: ${await res.text()}`);
const { result } = await res.json();

const { content, problems } = mapContent(result);
problems.forEach((p) => console.warn(`cms: ${p}`));
// Never deploy an empty portfolio because of a wrong dataset or an unpublished import.
if (!content.projects.length) throw new Error(`cms: no published projects in ${projectId}/${dataset} — refusing to build an empty site`);

// An early Sanity import contains prototype projects. Enabling it must never silently
// replace the reviewed local portfolio with sample text or blank cards.
const unfinished = content.projects.filter((p) => !p.cover.src || !p.context || !p.made || !p.challenge
  || p.challenge.startsWith('The client needed recurring content for recruitment')
  || p.made.startsWith('A hero film, nine vertical cutdowns'));
if (unfinished.length) {
  throw new Error('cms: review missing case study content or replace prototype text first: ' + unfinished.map((p) => p.slug).join(', '));
}

mkdirSync('.cms', { recursive: true });
writeFileSync(OUT, JSON.stringify(content));
console.log(
  `cms: ${content.projects.length} projects, ${content.clients.length} clients, ${content.testimonials.length} testimonials, ${content.posts.length} posts from Sanity (${projectId}/${dataset})`,
);
