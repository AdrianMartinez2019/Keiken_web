import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, type Dict } from './en';
import { pl } from './pl';
import { isPreview, previewLang } from '../editorial';

export type Lang = 'EN' | 'PL';

const STORAGE_KEY = 'keiken.lang';
const dicts: Record<Lang, Dict> = { EN: en, PL: pl };

function readStoredLang(): Lang {
  try {
    const v = localStorage.getItem(STORAGE_KEY);
    return v === 'PL' ? 'PL' : 'EN';
  } catch {
    return 'EN';
  }
}

interface I18nValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: Dict;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  // Public pages hydrate in EN. A preview starts directly in the editor’s language.
  const [lang, setLangState] = useState<Lang>(previewLang ?? 'EN');
  useEffect(() => {
    if (isPreview) return;
    const stored = readStoredLang();
    // Transition: React defers it until hydration finishes instead of discarding the SSR HTML.
    if (stored !== 'EN') startTransition(() => setLangState(stored));
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    if (isPreview) return;
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      /* storage unavailable — keep in memory only */
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang.toLowerCase();
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t: dicts[lang] }), [lang, setLang]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

export function useT() {
  return useI18n().t;
}
