import cms from 'virtual:cms';

// Client logos for the home marquee. Kept out of site.ts so they load with the Home page
// only; `?no-inline` keeps each logo a separate cacheable file instead of base64 in the JS/HTML.
// Sources and licence notes: src/assets/clients/SOURCES.md.
import amrest from '../assets/clients/amrest.svg?no-inline';
import burgerKing from '../assets/clients/burger-king.svg?no-inline';
import kfc from '../assets/clients/kfc.svg?no-inline';
import lincolnElectric from '../assets/clients/lincoln-electric.svg?no-inline';
import pizzaHut from '../assets/clients/pizza-hut.svg?no-inline';
import porsche from '../assets/clients/porsche.svg?no-inline';
import starbucks from '../assets/clients/starbucks.svg?no-inline';
import amrestColor from '../assets/clients/color/amrest.svg?no-inline';
import burgerKingColor from '../assets/clients/color/burger-king.svg?no-inline';
import kfcColor from '../assets/clients/color/kfc.svg?no-inline';
import lincolnElectricColor from '../assets/clients/color/lincoln-electric.svg?no-inline';
import pizzaHutColor from '../assets/clients/color/pizza-hut.svg?no-inline';
import porscheColor from '../assets/clients/color/porsche.webp?no-inline';
import starbucksColor from '../assets/clients/color/starbucks.svg?no-inline';

export interface Client {
  name: string;
  /** Monochrome logo (#F2F2F0 ink, white areas knocked out in page black). */
  logo: string;
  /** Original brand colours, prepared for a dark page (neutral black reversed to white). */
  color: string;
  /** Width ÷ height of the mono logo's viewBox, used for optical sizing. */
  aspect: number;
  /** Optional optical correction for unusually light/heavy marks (default 1). */
  scale?: number;
}

// Fallback content, used when the CMS isn't configured (and the seed for the CMS).
export const localClients: Client[] = [
  { name: 'Burger King', logo: burgerKing, color: burgerKingColor, aspect: 0.909 },
  { name: 'Starbucks', logo: starbucks, color: starbucksColor, aspect: 1.007 },
  { name: 'KFC', logo: kfc, color: kfcColor, aspect: 3.052 },
  { name: 'AmRest', logo: amrest, color: amrestColor, aspect: 1.595, scale: 1.2 }, // thin serif reads light
  { name: 'Porsche', logo: porsche, color: porscheColor, aspect: 0.784 },
  { name: 'Lincoln Electric', logo: lincolnElectric, color: lincolnElectricColor, aspect: 2.909 },
  { name: 'Pizza Hut', logo: pizzaHut, color: pizzaHutColor, aspect: 1.186 },
];

export const clients: Client[] = cms?.clients ?? localClients;
