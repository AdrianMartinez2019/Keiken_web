import published from '../content/website.json';
import type { Client } from './content/clients';
import type { Post } from './content/posts';
import type { PolicySection } from './content/privacy';
import type { Project } from './content/projects';
import type { Service } from './content/services';
import type { TeamMember } from './content/team';
import type { Testimonial } from './content/testimonials';
import type { MediaAsset } from './content/types';

export type Dict = typeof published.copy.EN;
type Bilingual<T> = { EN: T; PL: T };

/** The serializable website document shared by the editor, prerenderer and browser. */
export interface Website {
  copy: Bilingual<Dict>;
  projects: (Project & { pl: Partial<Project> })[];
  featured: string[];
  hero: MediaAsset;
  band: MediaAsset;
  site: {
    email: string;
    phone: string;
    phoneHref: string;
    social: { name: string; href: string }[];
    bookingHref: string;
    legal: { name: string; address: string; registration: string };
    statsConfirmed: boolean;
  };
  clients: Client[];
  team: Bilingual<TeamMember[]>;
  services: Bilingual<Service[]>;
  privacy: Bilingual<PolicySection[]>;
  privacyUpdated: string;
  posts: Post[];
  testimonials: Testimonial[];
}

const query = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search);
export const isPreview = query?.get('keikenPreview') === '1';
export const previewLang = isPreview ? (query?.get('lang') === 'pl' ? 'PL' : 'EN') : null;

// A draft exists only in this tab's origin-scoped session. Ordinary visits and
// build-time rendering never read it, even after an editor previews the site.
function readPreview(): Website | null {
  if (!isPreview) return null;
  try {
    const value = sessionStorage.getItem('keiken.editor.preview');
    if (!value) return null;
    const data = JSON.parse(value);
    return data?.copy?.EN && data?.copy?.PL && Array.isArray(data?.projects) && data?.site ? data : null;
  } catch {
    return null;
  }
}

export const website: Website = readPreview() ?? (published as Website);
