import { website } from '../editorial';
import cms from 'virtual:cms';
import type { MediaAsset } from './types';

/** Rich-text block from the CMS. Extend as the CMS schema grows. */
export type Block =
  | { type: 'p'; text: string }
  | { type: 'h2'; text: string }
  | { type: 'quote'; text: string; cite?: string }
  | { type: 'image'; media: MediaAsset; caption?: string };

export interface Post {
  slug: string;
  category: string;
  /** ISO date; formatted for display. */
  date: string;
  title: string;
  excerpt: string;
  cover: MediaAsset;
  body: Block[];
}

// This exact copy identifies unpublished blog seeds in the CMS.
const PLACEHOLDER_TEXT =
  'Body copy comes from the CMS as rich text: paragraphs, subheads, pull quotes, inline images in WebP and the occasional Vimeo embed. This block shows the reading measure and rhythm the editor will produce.';
export const localPosts: Post[] = website.posts;

/** A CMS post still holding the seed's placeholder body (never written): not published. */
const isUnwritten = (p: Post) => p.body.every((b) => b.type === 'p' && b.text === PLACEHOLDER_TEXT);

// The editor controls reading order. Its first article is featured on the blog.
export const posts: Post[] = cms ? cms.posts.filter((p) => !isUnwritten(p)) : localPosts;

/** The blog (menu links, /blog, its sitemap entries) only exists once there is a post to read. */
export const hasBlog = posts.length > 0;

export const getPost = (slug: string | undefined) => posts.find((p) => p.slug === slug);

/** "Aug 2026" in EN, "sie 2026" in PL. */
export const formatPostDate = (iso: string, lang: 'EN' | 'PL') => {
  const s = new Date(`${iso}T12:00:00Z`).toLocaleDateString(lang === 'PL' ? 'pl-PL' : 'en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return s.replace('.', '');
};
