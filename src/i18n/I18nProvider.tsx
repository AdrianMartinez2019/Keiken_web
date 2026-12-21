import { useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { isPreview } from '../editorial';
import { I18nContext } from './context';
import { en, type Dict } from './en';
import { pl } from './pl';
import { languageFor, localizedPath } from './paths';

export type Lang = 'EN' | 'PL';

const dicts: Record<Lang, Dict> = { EN: en, PL: pl };

export function I18nProvider({ children }: { children: ReactNode }) {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  // Legacy Studio links specify the draft language at an unprefixed URL.
  const draftLang = isPreview ? new URLSearchParams(search).get('lang') : null;
  const lang = draftLang === 'en' ? 'EN' : draftLang === 'pl' ? 'PL' : languageFor(pathname);
  const setLang = useCallback((next: Lang) => {
    if (lang === next) return;
    let query = search;
    if (isPreview) {
      const params = new URLSearchParams(search);
      params.set('lang', next.toLowerCase());
      query = '?' + params;
    }
    navigate({ pathname: localizedPath(pathname, next), search: query, hash }, { preventScrollReset: true });
  }, [lang, navigate, pathname, search, hash]);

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
