import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { hasBlog } from './content/posts';
import { Header } from './layout/Header';
import { Footer } from './layout/Footer';
import { TimelineDock } from './layout/TimelineDock';
import { ScrollProgress } from './layout/ScrollProgress';
import { CustomCursor } from './layout/CustomCursor';
import { ShutterBackdrop } from './layout/ShutterBackdrop';
import { stripLanguage } from './i18n/paths';
import { useT } from './i18n/I18nProvider';
import { useSmoothScroll, scrollToY } from './motion/smoothScroll';
import { ScrollTrigger } from './motion/gsap';
import { playAperture, startIntro, whenApertureOpen } from './motion/aperture';
import { prefersReducedMotion } from './motion/reducedMotion';
import { RouteHead } from './seo/RouteHead';
import { trackContactClicks } from './analytics';

const Home = lazy(() => import('./pages/Home'));
const Work = lazy(() => import('./pages/Work'));
const Project = lazy(() => import('./pages/Project'));
const Team = lazy(() => import('./pages/Team'));
const Blog = lazy(() => import('./pages/Blog'));
const Post = lazy(() => import('./pages/Post'));
const Contact = lazy(() => import('./pages/Contact'));
const Privacy = lazy(() => import('./pages/Privacy'));
const NotFound = lazy(() => import('./pages/NotFound'));

/** Scroll to #id once it exists (the lazily loaded page may still be on its way). */
function scrollToHash(hash: string) {
  const id = decodeURIComponent(hash.replace(/^#/, ''));
  if (!id) return;
  let tries = 0;
  const go = () => {
    const el = document.getElementById(id);
    if (el) {
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--header-h')) || 0;
      scrollToY(Math.max(0, el.getBoundingClientRect().top + window.scrollY - header - 24));
    } else if (++tries < 90) requestAnimationFrame(go);
  };
  requestAnimationFrame(go);
}

export function App() {
  const t = useT();
  const location = useLocation();
  const [shown, setShown] = useState(location);
  const shownPage = stripLanguage(shown.pathname);
  const latest = useRef(location);
  latest.current = location;
  const mainRef = useRef<HTMLElement>(null);
  useSmoothScroll();

  // First load: the CSS intro in index.html is already playing; sync with it.
  // (Must run before the page-enter effect below so that one waits for the intro.)
  useEffect(() => startIntro(), []);
  // Deep links such as /privacy#cookies.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => scrollToHash(location.hash), []);
  useEffect(() => trackContactClicks(), []);

  // Page enter (prototype's km-rise): content rises in as the aperture opens, on first
  // load and after every route swap. Query-only changes keep the same pathname: no replay.
  useEffect(() => {
    const el = mainRef.current;
    if (!el || prefersReducedMotion()) return;
    let alive = true;
    const done = () => {
      delete el.dataset.enter;
      ScrollTrigger.refresh();
    };
    whenApertureOpen().then(() => {
      if (!alive) return;
      delete el.dataset.enter;
      void el.offsetWidth; // restart the animation if it was mid-flight
      el.dataset.enter = 'true';
      el.addEventListener('animationend', done, { once: true });
    });
    return () => {
      alive = false;
      el.removeEventListener('animationend', done);
    };
  }, [shownPage]);

  // Route change: aperture closes, the route swaps underneath at 300ms, then it opens.
  // Filters and language switches keep the page mounted, including unfinished enquiries.
  useEffect(() => {
    if (stripLanguage(location.pathname) === shownPage) {
      setShown(location);
      if (location.hash && location.hash !== shown.hash) scrollToHash(location.hash);
      return;
    }
    playAperture(() => {
      setShown(latest.current);
      scrollToY(0, true);
      mainRef.current?.focus({ preventScroll: true });
      requestAnimationFrame(() => ScrollTrigger.refresh());
      scrollToHash(latest.current.hash);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location]);

  return (
    <>
      <a className="skip-link" href="#main">
        {t.nav.skip}
      </a>
      <RouteHead pathname={shown.pathname} />
      <ScrollProgress />
      {/* Inner pages only; outside <main>, whose enter animation would trap a fixed element. */}
      {shownPage !== '/' && <ShutterBackdrop key={shownPage} />}
      <Header />
      <main id="main" ref={mainRef} tabIndex={-1}>
        <Suspense fallback={null}>
          <Routes location={shown} key={shownPage}>
            <Route path="en?" caseSensitive>
              <Route index element={<Home />} />
              <Route path="work" element={<Work />} />
              <Route path="work/:slug" element={<Project />} />
              <Route path="team" element={<Team />} />
              {hasBlog && <Route path="blog" element={<Blog />} />}
              {hasBlog && <Route path="blog/:slug" element={<Post />} />}
              <Route path="contact" element={<Contact />} />
              <Route path="privacy" element={<Privacy />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </Suspense>
      </main>
      <Footer />
      <TimelineDock />
      <CustomCursor />
    </>
  );
}
