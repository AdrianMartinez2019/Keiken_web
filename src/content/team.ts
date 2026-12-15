import { website } from '../editorial';
import type { MediaAsset } from './types';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  bio: string;
  /** Cut-out portrait (transparent PNG/WebP) shown on the member's colour, as in the team deck. */
  portrait: MediaAsset;
  /**
   * Aperture-card layers made by scripts/team-portraits.py (public/team/<id>-{inner,cut}-{480,800}.webp):
   * `inner` is the photo tinted in the member's colour, shown inside the six blades; `cut` is the
   * person alone, shown above the blades and faded out at the chest. Without it the placeholder shows.
   */
  photo?: { inner: string; cut: string };
  /** Member colour: tints the aperture photo (and the placeholder backdrop). */
  backdrop: string;
  /** Whether the backdrop is dark (light placeholder text/label) or light. */
  backdropTone: 'dark' | 'light';
}

export const team = website.team;
