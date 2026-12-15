import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Brandmark } from '../components/Brandmark';
import { useT } from '../i18n/I18nProvider';
import { site } from '../content/site';
import { hasBlog } from '../content/posts';
import { gsap, useGSAP } from '../motion/gsap';
import { MM } from '../motion/reducedMotion';
import wordmark from '../assets/brand/keiken-wordmark-white.svg';
import blade from '../assets/brand/keiken-play-blade.svg';
import s from './Footer.module.css';

declare const __BUILD_YEAR__: string | undefined;
/** © year, fixed at build time (vite.config.ts) so prerendered HTML and hydration agree. */
const BUILD_YEAR = typeof __BUILD_YEAR__ === 'string' ? __BUILD_YEAR__ : '2026';

export function Footer() {
  const t = useT();
  const drift = useRef<HTMLDivElement>(null);
  const social = site.social.filter((l) => l.href);

  useGSAP(() => {
    gsap.matchMedia().add(MM.motion, () => {
      gsap.fromTo(
        drift.current,
        { y: 34 },
        { y: -34, ease: 'none', scrollTrigger: { trigger: drift.current, start: 'top bottom', end: 'bottom top', scrub: true } },
      );
    });
  });

  return (
    <footer className={s.footer} data-section={t.dock.footer} data-theme="dark">
      <div className={s.top}>
        <div className={s.claimCol}>
          <Brandmark className={s.mark} />
          <p className={s.claim}>{t.footer.claim}</p>
        </div>
        <div className={s.cols}>
          <nav className={s.col} aria-label={t.footer.site}>
            <span className={s.colHead}>{t.footer.site}</span>
            <Link to="/work">{t.nav.work}</Link>
            <Link to="/team">{t.nav.team}</Link>
            {hasBlog && <Link to="/blog">{t.nav.blog}</Link>}
            <Link to="/contact">{t.nav.contact}</Link>
          </nav>
          {/* Only profiles with a real URL; the column disappears until there is one. */}
          {social.length > 0 && (
            <div className={s.col}>
              <span className={s.colHead}>{t.footer.social}</span>
              {social.map((l) => (
                <a key={l.name} href={l.href} rel="noopener me" target="_blank">
                  {l.name}
                </a>
              ))}
            </div>
          )}
          <div className={s.col}>
            <span className={s.colHead}>{t.footer.contact}</span>
            <a href={`mailto:${site.email}`} className={s.email}>
              {site.email}
            </a>
            <a href={site.phoneHref}>{site.phone}</a>
            <span className={s.muted}>{t.footer.region}</span>
          </div>
        </div>
      </div>

      <div ref={drift} className={s.wordmarkWrap} aria-hidden="true">
        <img src={wordmark} alt="" width={1000} height={182} loading="lazy" className={s.wordmark} />
        <img src={blade} alt="" width={200} height={210} loading="lazy" className={s.blade} />
      </div>

      <div className={s.bottom}>
        <span>{t.footer.copyright.replace('{year}', BUILD_YEAR)}</span>
        <span>{t.footer.tagline}</span>
        <span className={s.legal}>
          <Link to="/privacy">{t.footer.privacy}</Link>
          <Link to="/privacy#cookies">{t.footer.cookies}</Link>
        </span>
      </div>
    </footer>
  );
}
