import type { MediaAsset } from './types';

export const site = {
  email: 'hello@keiken.pl',
  phone: '+48 603 771 374',
  phoneHref: 'tel:+48603771374',
  // TODO: real profile URLs. A profile without an href is left out of the footer and of the
  // Organization structured data (the whole Social column hides while none is set).
  social: [
    { name: 'Vimeo', href: '' },
    { name: 'Instagram', href: '' },
    { name: 'LinkedIn', href: '' },
  ],
  // TODO: scheduling link (Cal.com, Calendly…). Empty: the contact page shows no booking link.
  bookingHref: '',
  /**
   * Data controller named in the privacy policy (GDPR art. 13). TODO before launch: Keiken's
   * registered company name, registered address and NIP / KRS. While empty, the policy names
   * "Keiken" with the contact details only.
   */
  legal: {
    name: '',
    address: '',
    registration: '', // e.g. 'NIP 0000000000 · KRS 0000000000'
  },
  /**
   * The stats band (120+ productions, 8-day turnaround, 40+ brands, 2 on set) still holds the
   * designer's placeholder figures. Hidden until Keiken confirms real ones: edit `stats` in
   * src/i18n/en.ts, then set this to true.
   */
  statsConfirmed: false,
};

export const parallaxStill: MediaAsset = {
  label: 'Wide on-set still',
  alt: 'Keiken crew on set',
};
