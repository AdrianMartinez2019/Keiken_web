import { website } from '../editorial';

// The visible number is the source of truth for both phone links. A display
// edit cannot leave the Contact page or the footer dialing an old number.
const { site: settings } = website;
export const site = {
  ...settings,
  phoneHref: `tel:${settings.phone.replace(/[^+\d]/g, '')}`,
};

export const parallaxStill = website.band;
