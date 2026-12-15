import cms from 'virtual:cms';

/**
 * Client quotes. Empty until the client supplies real, approved quotes — the section and its
 * slots on project pages render nothing while this is empty. Never invent these.
 */
export interface Testimonial {
  quote: string;
  name: string;
  role: string;
  company: string;
  /** Project slug this quote is about: also shown on that project's page. */
  project?: string;
}

export const localTestimonials: Testimonial[] = [
  // {
  //   quote: '…',
  //   name: '…',
  //   role: 'Head of Employer Branding',
  //   company: 'AmRest',
  //   project: 'amrest-academy',
  // },
];

export const testimonials: Testimonial[] = cms?.testimonials ?? localTestimonials;

export const testimonialsFor = (slug: string) => testimonials.filter((t) => t.project === slug);
