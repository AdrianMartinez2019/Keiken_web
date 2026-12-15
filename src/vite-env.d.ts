/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public form endpoint that accepts a JSON POST (Formspree, Basin, own API…). Optional. */
  readonly VITE_CONTACT_ENDPOINT?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Content from Sanity (see vite.config.ts), or null when the CMS isn't configured. */
declare module 'virtual:cms' {
  const content: {
    projects: import('./content/projects').Project[];
    clients: import('./content/clients').Client[];
    testimonials: import('./content/testimonials').Testimonial[];
    posts: import('./content/posts').Post[];
  } | null;
  export default content;
}
