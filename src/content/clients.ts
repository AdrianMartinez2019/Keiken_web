import { website } from '../editorial';
import cms from 'virtual:cms';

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

// Stable public paths keep the same logo available in the editor and the site.
export const localClients: Client[] = website.clients;
export const clients: Client[] = cms?.clients ?? localClients;
