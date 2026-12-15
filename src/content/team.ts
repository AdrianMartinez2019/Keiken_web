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

// Brand palette backdrops (Keiken Violet + accents). Swap order/colours freely; tone sets
// the placeholder/label colour that reads on the backdrop.
const BACKDROPS = {
  violet: { backdrop: 'var(--keiken-violet)', backdropTone: 'dark' },
  amber: { backdrop: 'var(--amber)', backdropTone: 'light' },
  pink: { backdrop: 'var(--pink)', backdropTone: 'light' },
  lavender: { backdrop: 'var(--lavender)', backdropTone: 'light' },
} as const;

const photo = (id: string) => ({ inner: `/team/${id}-inner`, cut: `/team/${id}-cut` });
const portrait = (first: string, name: string): MediaAsset => ({ label: `Portrait — ${first}`, alt: `Portrait of ${name}` });

const members = [
  { id: 'adrian', name: 'Adrian Martinez', role: 'Co-founder', bio: 'Organizes the production chaos making sure every detail is on point and in time.', photo: photo('adrian'), portrait: portrait('Adrian', 'Adrian Martinez'), ...BACKDROPS.violet },
  { id: 'adam', name: 'Adam Rudnicki', role: 'Co-Founder', bio: 'Visual mind of our projects. Delivers projects that bring real experiences to your audience.', photo: photo('adam'), portrait: portrait('Adam', 'Adam Rudnicki'), ...BACKDROPS.amber },
  { id: 'maciej', name: 'Maciej Rudnicki', role: 'Production Manager', bio: 'Every set needs a Maciek.', photo: photo('maciej'), portrait: portrait('Maciej', 'Maciej Rudnicki'), ...BACKDROPS.pink },
  { id: 'olga', name: 'Olga Sochanek', role: 'Marketing Manager', bio: 'Reels, posts and content that clicks. She makes sure that what we deliver is appealing not only to you, but also your target audience.', photo: photo('olga'), portrait: portrait('Olga', 'Olga Sochanek'), ...BACKDROPS.lavender },
] as const satisfies readonly TeamMember[];

const polish: Record<(typeof members)[number]['id'], Pick<TeamMember, 'role' | 'bio'>> = {
  adrian: {
    role: 'Współzałożyciel',
    bio: 'Panuje nad produkcyjnym chaosem. Pilnuje terminów i dba o każdy szczegół.',
  },
  adam: {
    role: 'Współzałożyciel',
    bio: 'Odpowiada za wizualną stronę naszych projektów. Wie, jak kadrem i światłem oddać atmosferę miejsca i emocje bohaterów.',
  },
  maciej: {
    role: 'Kierownik produkcji',
    bio: 'Każdy plan potrzebuje Maćka.',
  },
  olga: {
    role: 'Menedżerka marketingu',
    bio: 'Tworzy rolki i posty, które przyciągają uwagę. Dba o to, by nasze materiały trafiały w gust Twój i Twoich odbiorców.',
  },
};

export const team: Record<'EN' | 'PL', readonly TeamMember[]> = {
  EN: members,
  PL: members.map((m) => ({
    ...m,
    ...polish[m.id],
    portrait: { label: `Portret — ${m.name}`, alt: `Portret — ${m.name}` },
  })),
};
