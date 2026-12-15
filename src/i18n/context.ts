import { createContext } from 'react';
import type { Dict } from './en';
import type { Lang } from './I18nProvider';

// Keep this module independent of the website data. After a local CMS save,
// Vite can refresh translated components without replacing their shared context.
interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
}

export const I18nContext = createContext<I18nValue | null>(null);
