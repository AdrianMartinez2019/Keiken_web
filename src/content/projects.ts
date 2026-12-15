import { website } from '../editorial';
import cms from 'virtual:cms';
import type { MediaAsset, Ratio } from './types';

/**
 * Work categories, each colour-coded with a brand accent (swatches on cards, active filter
 * chip). `ink` is the text colour that reads on that accent when it is used as a fill.
 */
export const categories = [
  { slug: 'employer-branding', label: 'Employer branding', color: 'var(--orange)', ink: 'var(--graphite)' },
  { slug: 'event-coverage', label: 'Event coverage', color: 'var(--amber)', ink: 'var(--graphite)' },
  { slug: 'video', label: 'Video', color: 'var(--keiken-violet)', ink: '#ffffff' },
  { slug: 'marketing', label: 'Marketing', color: 'var(--pink)', ink: 'var(--graphite)' },
] as const;

export type Category = (typeof categories)[number]['label'];

/** Accent colour for a category label (for swatches). */
export const categoryColor = (label: string) => categories.find((c) => c.label === label)?.color ?? 'var(--keiken-violet)';

export interface Project {
  slug: string;
  pl?: Partial<Project>;
  title: string;
  client: string;
  category: Category;
  /** One-line context under the project title. */
  context: string;
  /** Short deliverables line used on home featured cards. */
  meta?: string;
  cover: MediaAsset;
  /** Published web copy. Private Vimeo and Drive sources stay out of the build. */
  film?: string;
  filmRatio?: string;
  filmPoster?: string;
  /** Vimeo or YouTube embed URL (player URL, not the watch page). */
  video?: string;
  challenge: string;
  made: string;
  gallery: (MediaAsset & { ratio: Ratio })[];
  /** Measurable outcomes, e.g. { value: '4 days', label: 'Shoot to delivery' }. Only real figures from the client. */
  results?: { value: string; label: string }[];
}

export const localProjects: Project[] = website.projects;
export const projects: Project[] = cms?.projects ?? localProjects;

export const getProject = (slug: string | undefined) => projects.find((p) => p.slug === slug);

// The home page has its own shortlist. The Work index and client logos still use all projects.
// Skip unpublished entries instead of silently featuring a different campaign.
const homeProjects = website.featured.map(getProject).filter((project) => project !== undefined);

export const featured = {
  lead: homeProjects[0],
  tiles: homeProjects.slice(1, 4),
  rail: homeProjects.slice(4),
};

export const categoryBySlug = (slug: string | null) => categories.find((c) => c.slug === slug);

/** "Lincoln Electric" → "lincoln-electric" (used in ?client= links). */
export const clientSlug = (name: string) =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export const projectsForClient = (slug: string | null) => (slug ? projects.filter((p) => clientSlug(p.client) === slug) : []);

/**
 * Where a client logo leads: their project if there is exactly one, the Work index filtered
 * to them if several, nothing if none yet.
 */
export function clientHref(name: string): string | null {
  const own = projectsForClient(clientSlug(name));
  if (own.length === 1) return `/work/${own[0].slug}`;
  if (own.length > 1) return `/work?client=${clientSlug(name)}`;
  return null;
}
