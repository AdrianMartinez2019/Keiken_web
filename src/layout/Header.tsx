import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useLocation } from 'react-router-dom';
import { Link, NavLink } from '../i18n/Links';
import { stripLanguage } from '../i18n/paths';
import { Brandmark } from '../components/Brandmark';
import { hasBlog } from '../content/posts';
import { useI18n, type Lang } from '../i18n/I18nProvider';
import { lockScroll } from '../motion/smoothScroll';
import { useHydrated, useIsomorphicLayoutEffect } from '../useHydrated';
import wordmarkOnDark from '../assets/brand/keiken-wordmark-white.svg';
import wordmarkOnLight from '../assets/brand/keiken-wordmark-black.svg';
import s from './Header.module.css';

function LangToggle({ className }: { className?: string }) {
  const { lang, setLang, t } = useI18n();
  const opt = (l: Lang) => (
    <button type="button" lang={l.toLowerCase()} className={s.lang} aria-pressed={lang === l} onClick={() => setLang(l)}>
      {l}
    </button>
  );
  return (
    <span className={className} role="group" aria-label={t.nav.language}>
      {opt('PL')}
      <span className={s.slash} aria-hidden="true">
        /
      </span>
      {opt('EN')}
    </span>
  );
}

export function Header() {
  const { t } = useI18n();
  const ref = useRef<HTMLElement>(null);
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const pathname = stripLanguage(useLocation().pathname);
  const hydrated = useHydrated();

  // Publish the real header height so the hero, rail and sticky offsets line up.
  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const set = () => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`);
    set();
    // The new height also resizes the hero. Apply it outside the observer
    // callback so rotating a phone does not trigger a second layout mid-pass.
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(set);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const desktop = window.matchMedia('(min-width: 768px)');
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    lockScroll(true);
    menuRef.current?.querySelector<HTMLElement>('a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
      }
      if (e.key === 'Tab' && menuRef.current) {
        // Keep focus inside the menu (toggle button + menu contents).
        const nodes = [toggleRef.current!, ...menuRef.current.querySelectorAll<HTMLElement>('a,button')];
        const first = nodes[0];
        const last = nodes[nodes.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      desktop.removeEventListener('change', closeOnDesktop);
      document.removeEventListener('keydown', onKey);
      lockScroll(false);
    };
  }, [open]);

  const links = [
    { to: '/work', label: t.nav.work },
    { to: '/team', label: t.nav.team },
    ...(hasBlog ? [{ to: '/blog', label: t.nav.blog }] : []),
    { to: '/contact', label: t.nav.contact },
  ];
  // The mobile menu also gets a Home link (desktop has the logo).
  const menuLinks = [{ to: '/', label: t.nav.homeLink }, ...links];
  const navClass = ({ isActive }: { isActive: boolean }) => (isActive ? `${s.link} ${s.active}` : s.link);

  return (
    <header ref={ref} className={s.header}>
      <Link to="/" className={s.home} aria-label={t.nav.home}>
        {/* Black wordmark on light pages, white on dark ones (e.g. contact) — CSS picks. */}
        <img src={wordmarkOnLight} alt="" width={110} height={20} className={`${s.wordmark} ${s.onLight}`} />
        <img src={wordmarkOnDark} alt="" width={110} height={20} className={`${s.wordmark} ${s.onDark}`} />
      </Link>

      <nav className={s.nav} aria-label={t.nav.main}>
        {links.map((l) => (
          <NavLink key={l.to} to={l.to} className={navClass}>
            {l.label}
          </NavLink>
        ))}
        <LangToggle className={s.langGroup} />
      </nav>

      <button
        ref={toggleRef}
        type="button"
        className={s.menuBtn}
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? t.nav.close : t.nav.menu}
      </button>

      {hydrated &&
        createPortal(
          // Closed = visibility:hidden (out of tab order and the a11y tree), so it can animate.
          <div id="mobile-menu" ref={menuRef} className={s.menu} data-open={open} data-lenis-prevent="">
            <Brandmark className={s.menuMark} />
            <nav className={s.menuLinks} aria-label={t.nav.main}>
              {menuLinks.map((l, i) => (
                <NavLink
                  key={l.to}
                  to={l.to}
                  end={l.to === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) => (isActive ? `${s.menuLink} ${s.active}` : s.menuLink)}
                  style={{ '--i': i } as CSSProperties}
                >
                  <span className={s.menuLinkInner}>{l.label}</span>
                </NavLink>
              ))}
            </nav>
            <LangToggle className={s.menuLang} />
          </div>,
          document.body,
        )}
    </header>
  );
}
