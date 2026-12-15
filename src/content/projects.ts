import photos from './portfolio-images.json';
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
  title: string;
  client: string;
  category: Category;
  /** One-line context under the project title. */
  context: string;
  /** Short deliverables line used on home featured cards. */
  meta?: string;
  cover: MediaAsset;
  /** Published web copy. Private Vimeo and Drive sources stay out of the build. */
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

type Photo = keyof typeof photos;
const still = (key: Photo) => {
  const { ratio, ...image } = photos[key];
  return { ...image, ratio: ratio as Ratio };
};
const entry = ({ cover, gallery = [], ...project }: Omit<Project, 'cover' | 'gallery'> & {
  cover: Photo;
  gallery?: Photo[];
}): Project => ({
  ...project,
  cover: { src: photos[cover].src, srcSet: photos[cover].srcSet, alt: photos[cover].alt, label: photos[cover].label },
  gallery: gallery.map(still),
});

export const localProjects: Project[] = [
  entry({
    filmRatio: '16 / 9',
    slug: 'burger-king-real-fame', client: 'Burger King', title: 'Real Fame', category: 'Employer branding',
    context: 'A recruitment film and photo shoot for Gen Z job seekers.',
    meta: 'Film and photography', cover: 'burger-king-crew-friends',
    challenge: 'What does a first job at Burger King feel like? For a campaign aimed at Gen Z, the people on the other side of the counter had the best answer.',
    made: 'We rolled out a red carpet across the restaurant floor. The crew took it from there, playing to a wide-angle lens in the film and in a series of close-up portraits.',
    gallery: ['burger-king-playful-portrait', 'burger-king-counter-team', 'burger-king-crew-close-up', 'burger-king-group-selfie', 'burger-king-orange-shades', 'burger-king-dining-room'],
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'porsche-creative-talks', client: 'Porsche', title: 'Creative Talks', category: 'Event coverage',
    context: 'A night with Porsche, the Creative Talks speakers and their audience.',
    meta: 'Event film', cover: 'porsche-creative-talks-night',
    challenge: 'The talks were one part of the evening. The film also needed room for the arrivals, the music and the conversations that carried on after the speakers finished.',
    made: 'The opening follows a Porsche through the city at night. Inside, the edit moves between the speakers, the audience and a DJ set beneath a glass roof.',
    gallery: ['porsche-creative-talks-speaker', 'porsche-creative-talks-dj', 'porsche-creative-talks-reception'],
  }),
  entry({
    filmRatio: '9 / 16', filmPoster: '/work-images/kfc-crew-film-poster.webp',
    slug: 'kfc-crew-reels', client: 'KFC', title: 'Meet the Crew', category: 'Employer branding',
    context: 'Short vertical portraits of the people who wear the KFC uniform.',
    meta: 'Social reels', cover: 'kfc-team-kitchen',
    challenge: 'Give each person in a recruitment series a few seconds to introduce a side of themselves that customers rarely see.',
    made: 'We built each reel around a different person. A guitar, a basketball court and a takeaway cup give the films three different starting points.',
    gallery: ['kfc-crew-reel-guitar', 'kfc-crew-reel', 'kfc-crew-reel-basketball'],
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'grupa-zywiec-careers', client: 'Grupa Żywiec', title: 'Inside the Breweries', category: 'Employer branding',
    context: 'A visit to three breweries and one office for Grupa Żywiec’s careers site.',
    meta: 'Photography and animation', cover: 'grupa-zywiec-brewery-portrait',
    challenge: 'A candidate looking at Grupa Żywiec could be headed for an office, a laboratory or a brewery floor. The careers site needed to show how different those working days can be.',
    made: 'We photographed employees across all four locations, from the production monitors to the copper brewing vessels. An animated film brings the workplaces together on the careers page.',
    gallery: ['grupa-zywiec-office', 'grupa-zywiec-kegs', 'grupa-zywiec-yard', 'grupa-zywiec-lab', 'grupa-zywiec-vessel', 'grupa-zywiec-control-room'],
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'lincoln-electric-product-films', client: 'Lincoln Electric', title: 'Product Films', category: 'Video',
    context: 'Three product films for Lincoln Electric combine camera footage with AI-generated scenes.',
    meta: 'Live action and AI', cover: 'lincoln-electric-speedtec',
    challenge: 'A welding system has details that matter up close, from the layout of its controls to the information on its display. How do you show them in a film built around industrial scale?',
    made: 'For the Speedtec film, a wide view of an aircraft hangar gives way to close-ups of the machine. Graphics beside the welding footage pick out individual features.',
    gallery: ['lincoln-electric-mountain-landscape', 'lincoln-electric-hangar', 'lincoln-electric-product-features'],
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'amrest-house-of-iconic-brands', client: 'AmRest', title: 'House of Iconic Brands', category: 'Employer branding',
    context: 'A recruitment campaign for the company behind a family of restaurant brands.',
    meta: 'Film and photography', cover: 'amrest-studio-portrait',
    challenge: 'Each restaurant brand has a familiar identity of its own. The recruitment campaign needed to make AmRest visible as the employer behind them.',
    made: 'We made the House of Iconic Brands film and photographed the team against vivid studio backdrops. The finished ads pair each portrait with a short invitation to join AmRest.',
    gallery: ['amrest-recruitment-spread-your-wings', 'amrest-recruitment-join-us', 'amrest-recruitment-team', 'amrest-recruitment-success', 'amrest-recruitment-green', 'amrest-recruitment-red'],
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'starbucks-baristas', client: 'Starbucks', title: 'Behind the Bar', category: 'Employer branding',
    context: 'Three recruitment videos and a series of reels filmed with Starbucks baristas.',
    cover: 'starbucks-barista',
    challenge: 'A customer sees the last few seconds of an order. What would someone thinking about working here want to see behind the counter?',
    made: 'We put the camera on the baristas’ side of the café. Portraits, coffee preparation and exchanges between colleagues form the material for the films and vertical edits.',
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'westfield-rebrand', client: 'Westfield', title: 'A New Look', category: 'Marketing',
    context: 'Short films for Westfield’s rebrand, created with AI.',
    cover: 'westfield-gift',
    challenge: 'How do you make a shopping centre feel surprising to someone who walks past its windows every day?',
    made: 'We played with scale across a series of short scenes. In one, a red parcel sits among miniature trees inside a pink display case.',
  }),
  entry({
    slug: 'stock-spirits-portraits', client: 'Stock Spirits Group', title: 'Team Portraits', category: 'Employer branding',
    context: 'An employer branding photo shoot and finished recruitment artwork for Stock Spirits Group.',
    meta: 'Photography and recruitment ads', cover: 'stock-spirits-portraits',
    challenge: 'Give each employee space to show their personality while making the portraits work together as one campaign.',
    made: 'A white circle frames every photograph against the same deep blue. Inside it, the colour changes with each person, along with the pose and the distance to the lens.',
    gallery: ['stock-spirits-camera', 'stock-spirits-red', 'stock-spirits-hand', 'stock-spirits-team', 'stock-spirits-yellow', 'stock-spirits-orange'],
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'mpwik-wroclaw', client: 'MPWiK Wrocław', title: 'Water for Wrocław', category: 'Video',
    context: 'A series of brand films about the city’s water supply.',
    cover: 'mpwik-wroclaw-operators',
    challenge: 'Most of the work that brings water to a city happens out of sight. Where do you start telling that story?',
    made: 'The films move from views of the river to the people watching over the network. The series includes pieces marking the utility’s 150th and 155th anniversaries.',
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'rodl-and-partner', client: 'Rödl & Partner', title: 'Who We Are', category: 'Video',
    context: 'Meet the people behind the firm’s professional services.',
    cover: 'rodl-partner-accounting',
    challenge: 'The firm works across several specialist fields. Each team needed a clear introduction for people encountering its work for the first time.',
    made: 'In Who We Are, team members address the camera as their specialisms appear behind them. Our wider work for the firm includes a product animation, recruitment films and event coverage.',
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'nie-kupuj-adoptuj', client: 'Nie kupuj – adoptuj', title: 'An Invitation to Adopt', category: 'Marketing',
    context: 'A Polish commercial encouraging people to adopt an animal from a shelter.',
    cover: 'nie-kupuj-adoptuj-campaign',
    challenge: 'Reach people who are considering bringing an animal home while they are still deciding where to look.',
    made: 'We made a commercial around the campaign’s direct invitation to adopt. A presenter addresses the viewer from a living room filled with plants.',
  }),
  entry({
    filmRatio: '40 / 17',
    slug: 'eurobank-our-people', client: 'Eurobank', title: 'Our People', category: 'Employer branding',
    context: 'An employer branding film that opens on a football pitch.',
    cover: 'eurobank-our-people',
    challenge: 'Introduce prospective colleagues to the people behind the Eurobank name, starting with the interests they bring to work.',
    made: 'The first sequence follows a footballer through training. A boot on the ball, a run between cones and a shot at goal introduce the person before their job title.',
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'jazz-nad-odra', client: 'Jazz nad Odrą', title: 'Festival Opener', category: 'Event coverage',
    context: 'An opening film for the 48th edition of Wrocław’s jazz festival.',
    cover: 'jazz-nad-odra-festival',
    challenge: 'Introduce the artists on the programme and set the mood for the festival before the first performance.',
    made: 'A single beam of light picks out a musician against a black stage. The festival name, dates and performers appear in the space around the silhouette.',
  }),
  entry({
    filmRatio: '16 / 9',
    slug: 'qubic-system-qs-v20', client: 'Qubic System', title: 'QS-V20', category: 'Video',
    context: 'A product film that takes viewers inside a motion simulator.',
    cover: 'qubic-system-qs-v20',
    challenge: 'The person in the seat can feel the movement. For a viewer watching on a screen, the mechanism underneath is the more revealing angle.',
    made: 'We followed the QS-V20 down to its moving parts, cutting between a presenter and close views of the equipment under red and violet lighting.',
  }),
];

export const projects: Project[] = cms?.projects ?? localProjects;

export const getProject = (slug: string | undefined) => projects.find((p) => p.slug === slug);

// The home page has its own shortlist. The Work index and client logos still use all projects.
// Skip unpublished entries instead of silently featuring a different campaign.
const homeProjects = [
  'burger-king-real-fame',
  'porsche-creative-talks',
  'grupa-zywiec-careers',
  'lincoln-electric-product-films',
  'amrest-house-of-iconic-brands',
  'stock-spirits-portraits',
].map(getProject).filter((project) => project !== undefined);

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
