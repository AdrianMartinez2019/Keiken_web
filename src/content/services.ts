import { website } from '../editorial';
export interface Service {
  index: string;
  title: string;
  /** Shown when the service is expanded. */
  body: string;
}

export const services = website.services;
