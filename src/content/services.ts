export interface Service {
  index: string;
  title: string;
  /** Shown when the service is expanded. */
  body: string;
}

// Descriptions are drafts — awaiting the client's final copy.
const english: Service[] = [
  {
    index: '01',
    title: 'Video/film production',
    body: 'Brand films, commercials, employer branding and social cuts, from the idea and script to the final grade. One small crew runs the whole shoot.',
  },
  {
    index: '02',
    title: 'Company photo shoots',
    body: 'Portraits, team and office photos, products and behind the scenes. Consistent, on-brand images ready for your website, LinkedIn and press.',
  },
  {
    index: '03',
    title: 'Event photography',
    body: 'Conferences, launches, galas and internal events. Discreet coverage and a quick turnaround, so you can post while the event is still news.',
  },
  {
    index: '04',
    title: 'Full postproduction',
    body: 'Editing, colour grading, sound, motion graphics and retouching, for footage we shoot or material you already have.',
  },
  {
    index: '05',
    title: 'AI video production',
    body: 'AI-assisted video: generated scenes, effects and versions for different markets and formats, made faster and for less.',
  },
];

const polish: Service[] = [
  {
    index: '01',
    title: 'Produkcja filmowa',
    body: 'Tworzymy filmy wizerunkowe i rekrutacyjne, reklamy oraz krótkie wersje do mediów społecznościowych. Jedna ekipa prowadzi projekt od pomysłu i scenariusza po końcową korekcję barwną.',
  },
  {
    index: '02',
    title: 'Sesje firmowe',
    body: 'Robimy portrety, zdjęcia zespołu, biura i produktów. Pokazujemy też kulisy pracy. Dostajesz spójną serię zdjęć na stronę, na LinkedIn i do publikacji prasowych.',
  },
  {
    index: '03',
    title: 'Zdjęcia z wydarzeń',
    body: 'Fotografujemy konferencje, premiery, gale i spotkania firmowe. Pracujemy dyskretnie i szybko oddajemy zdjęcia, żeby relację można było opublikować na gorąco.',
  },
  {
    index: '04',
    title: 'Postprodukcja',
    body: 'Zajmujemy się montażem, korekcją barwną, dźwiękiem, animacją i retuszem. Możemy pracować na własnych zdjęciach i nagraniach albo na materiałach od Ciebie.',
  },
  {
    index: '05',
    title: 'Filmy z użyciem AI',
    body: 'Wykorzystujemy AI do tworzenia scen i efektów oraz przygotowywania różnych wersji filmu. Dzięki temu szybciej i taniej dopasujesz materiały do kolejnych rynków i formatów.',
  },
];

export const services = { EN: english, PL: polish };
