// English copy. Taken verbatim from the design handoff README / prototype.
// Strings marked `// added:` did not exist in the handoff and are needed for
// accessibility or form states — review them with the client.

export const en = {
  meta: {
    siteName: 'Keiken',
    home: 'Keiken — Video & photo production',
    work: 'Work',
    team: 'Team',
    blog: 'Blog',
    contact: 'Contact',
    privacy: 'Privacy policy', // added:
    notFound: 'Not found', // added:
  },
  nav: {
    work: 'Work',
    team: 'Team',
    blog: 'Blog',
    contact: 'Contact',
    home: 'Keiken home', // added: accessible name for the logo link
    homeLink: 'Home', // added: first link in the mobile menu
    main: 'Main', // added: nav landmark label
    menu: 'Menu', // added: mobile menu button
    close: 'Close', // added: mobile menu button
    skip: 'Skip to content', // added:
    language: 'Language', // added:
  },
  hero: {
    reel: 'Showreel 2026',
    strip: 'Video & photo production · Poland\u00a0/\u00a0Europe', // no-break spaces: never wrap at the slash
    // Client feedback: the service is the headline; the speed promise supports it.
    title: ['Video and photo', 'production'],
    sub: 'Delivered in days, not weeks.',
    ctaWork: 'See the work →',
    ctaTalk: "Let's talk",
    reelPlaceholder: 'Showreel frame / muted autoplay reel',
  },
  clients: {
    label: 'Clients', // added: accessible name for the logo marquee
  },
  categories: {
    'Employer branding': 'Employer branding',
    'Event coverage': 'Event coverage',
    Video: 'Video',
    Marketing: 'Marketing',
  },
  statsLabel: 'In numbers', // added: timeline-dock lane name for the stats band
  featured: {
    eyebrow: 'Selected projects',
    title: 'Featured work',
    all: 'All {count} projects →', // {count}: number of published projects
    view: 'View project →',
  },
  diffs: [
    { index: '01', title: 'Speed', body: 'Days, not months. Shoot on Tuesday, files on Friday.' },
    { index: '02', title: 'Cost', body: 'A fraction of a studio budget, with the same finish.' },
    { index: '03', title: 'Frequency', body: 'Content several times a year, not one big production.' },
  ],
  rail: {
    title: 'More projects',
    index: 'Index',
    all: ['All', 'projects →'],
    prev: 'Previous projects', // added: rail arrow
    next: 'Next projects', // added: rail arrow
  },
  services: {
    eyebrow: 'What we do',
    title: ['Our', 'services'],
    ask: 'Talk to us about this →', // added: link inside an expanded service
    lead: 'We create videos and photos on the level of the big production studios for a fraction of the cost, and deliver it in days not weeks or months.',
  },
  how: {
    eyebrow: 'How it works',
    title: ['One call', 'to delivery'],
    line: 'A shoot day is planned around your schedule, not ours. Files land while the campaign is still relevant.',
    steps: [
      { day: 'Day 0', title: 'One call', body: 'Thirty minutes to agree the goal, the locations and the deliverables list.' },
      { day: 'Day 1–3', title: 'Pre-production', body: 'Shot list, schedule and permissions. No agency layer, no deck theatre.' },
      { day: 'Day 4', title: 'The shoot', body: 'Two of us on site. Photo and video captured in the same pass.' },
      { day: 'Day 5–8', title: 'Delivery', body: 'Graded film, verticals and retouched stills in your drive, ready to publish.' },
    ],
  },
  stats: [
    { value: 120, suffix: '+', label: 'Productions delivered' },
    { value: 8, suffix: '', label: 'Day average turnaround' },
    { value: 40, suffix: '+', label: 'Brands worked with' },
    { value: 2, suffix: '', label: 'People on set' },
  ],
  band: {
    lines: ['Shot on Tuesday.', 'Delivered Friday.'],
    placeholder: 'Wide on-set still',
  },
  about: {
    eyebrow: 'Who we are / About us',
    statement: 'We believe that today you need high quality video and photo content in days not weeks or months.',
    body: 'We work with some of the most well known brands in Europe as well as medium size companies. Delivering what big production companies do in weeks and months for hundreds of thousands of dollars, but we do it fast while keeping the quality on point.',
    kicker: 'In the era of social media you need content fast and natural. You have us.',
  },
  talk: {
    word: "Let's talk",
    start: 'Start a project →',
  },
  footer: {
    claim: 'Video and photo production delivered in days, not weeks.',
    site: 'Site',
    social: 'Social',
    contact: 'Contact',
    region: 'Poland & Europe',
    copyright: '© {year} Keiken', // {year}: build year
    tagline: 'Video & photo production',
    privacy: 'Privacy',
    cookies: 'Cookies',
  },
  work: {
    title: 'Work',
    all: 'All',
    filters: 'Filter by type', // added: group label
    clearClient: 'Showing work for this client — remove filter', // added: label of the client-filter chip
    intro: 'Films and photos for brands across Poland and Europe. Each one planned, shot, edited and delivered by the same small team.', // added: review with client
  },
  project: {
    challenge: 'Challenge',
    made: 'What we made',
    videoPlaceholder: 'Film',
    galleryPlaceholder: 'Gallery',
    previous: 'Previous project', // added: accessible label
    next: 'Next project', // added: accessible label
    results: 'Results', // added: shown only when a project has results
    cta: 'Want something like this?', // added: closing call to action on every project
    ctaLink: "Let's talk →", // added:
  },
  team: {
    title: 'Team',
    // Client copy, Oct 2026.
    intro:
      'Passionate, organized and experienced. Our team guarantees the highest quality results. Creating video and photo content for some of the biggest brands in Europe has taught us one thing: creativity and passion for what we do are our two biggest assets. We use them in every project and… have fun!',
  },
  blog: {
    title: 'Blog',
    coverPlaceholder: 'Post cover',
    intro: 'Notes from the Keiken team on process, employer branding and the kit we shoot with.', // added: same line as the blog meta description
    latest: 'Latest', // added: label on the featured (newest) post
    read: 'Read →', // added:
  },
  post: {
    coverPlaceholder: 'Post cover image',
    share: 'Share',
    linkedin: 'LinkedIn',
    copy: 'Copy link',
    copied: 'Link copied', // added:
  },
  contact: {
    title: "Let's talk",
    based: 'Based in Poland · shooting across Europe',
    name: 'Name',
    namePlaceholder: 'Your name',
    company: 'Company',
    companyPlaceholder: 'Company',
    email: 'Email',
    emailPlaceholder: 'you@company.com',
    type: 'Project type',
    typeChoose: 'Choose…', // added: empty first option (the field is optional)
    typeOther: 'Other / not sure', // added:
    message: 'Message',
    messagePlaceholder: 'What are we making?',
    send: 'Send →',
    required: 'Required', // added:
    tooLong: 'Use {count} characters or fewer.',
    invalidEmail: 'Enter a valid email address', // added:
    sent: "Thanks. We'll be in touch.", // added:
    sending: 'Sending…', // added:
    mailSubject: 'Website enquiry',
    mailto: 'Your email app should now open with your message ready. Just press send.', // added: shown when no form endpoint is configured
    manualEmail: 'If no draft opens, copy your message above and email it to',
    failed: "Your message couldn't be sent. Please try again, or email us at", // added: followed by the email link
    book: 'Prefer to talk? Book a 30-minute call →', // added: shown only when site.bookingHref is set
    privacyNote: 'We use your details only to reply to your enquiry.', // added: GDPR notice under the form
    privacyLink: 'Privacy policy', // added:
  },
  testimonials: {
    eyebrow: 'What clients say', // added: shown only once testimonials exist
  },
  privacy: {
    // added: page chrome for /privacy (the policy text itself is in src/content/privacy.ts)
    title: 'Privacy policy',
    updated: 'Last updated',
  },
  dock: {
    label: 'Page timeline',
    jump: 'Jump to', // added: lane button prefix
    footer: 'Footer', // added: lane name for the footer
  },
  notFound: {
    title: 'Not found', // added:
    back: 'Back home →', // added:
  },
  // added: meta descriptions for search/social. Built from facts already on the site.
  seo: {
    work: 'Selected video and photo work for Burger King, Starbucks, KFC, AmRest, Porsche and more. Employer branding, event coverage, video and marketing.',
    blog: 'Notes from the Keiken team on process, employer branding and the kit we shoot with.',
    contact: 'Start a project with Keiken. hello@keiken.pl · +48 603 771 374. Based in Poland, shooting across Europe.',
    team: 'Meet the Keiken team: the producers, filmmakers and marketers behind our video and photo work for brands across Poland and Europe.',
    privacy: 'How Keiken handles the personal data you send through this website: what we collect, why, who processes it and your rights.',
    notFound: 'This page does not exist.',
  },
};

export type Dict = typeof en;
