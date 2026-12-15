import type { Lang } from '../i18n/I18nProvider';
import type { Project } from './projects';
import type { MediaAsset } from './types';

// The image files and aspect ratios are shared. A replacement must not be
// overridden by an earlier source URL saved alongside translated captions.
function translateImage<T extends MediaAsset>(asset: T, translation?: MediaAsset): T {
  if (!translation) return asset;
  return { ...asset, alt: translation.alt || asset.alt, label: translation.label || asset.label };
}

export function localizedProject(project: Project, lang: Lang): Project {
  const { pl } = project;
  if (lang !== 'PL' || !pl) return project;
  return {
    ...project,
    title: pl.title || project.title,
    context: pl.context || project.context,
    meta: pl.meta ?? project.meta,
    challenge: pl.challenge || project.challenge,
    made: pl.made || project.made,
    results: pl.results ?? project.results,
    cover: translateImage(project.cover, pl.cover),
    gallery: project.gallery.map((image, index) => translateImage(image, pl.gallery?.[index])),
  };
}
