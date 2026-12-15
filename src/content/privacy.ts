import { website } from '../editorial';
import { site } from './site';

export const PRIVACY_UPDATED = website.privacyUpdated;

export interface PolicySection {
  id: string;
  title: string;
  /** Paragraphs. An array inside the list renders as a bulleted list. */
  blocks: (string | string[])[];
}

const { name, address, registration } = site.legal;
const fields = {
  controller: [name || 'Keiken', address, registration].filter(Boolean).join(', '),
  email: site.email,
  phone: site.phone,
};

function policyText(text: string) {
  return text.replace(/\{(controller|email|phone)\}/g, (_, key: keyof typeof fields) => fields[key]);
}

export const privacyPolicy = (lang: 'EN' | 'PL'): PolicySection[] =>
  website.privacy[lang].map((section) => ({
    ...section,
    blocks: section.blocks.map((block) => (Array.isArray(block) ? block.map(policyText) : policyText(block))),
  }));
