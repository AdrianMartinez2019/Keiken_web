/**
 * Cookie-free analytics events (Plausible API). A no-op unless the build was configured with
 * ANALYTICS_DOMAIN (see .env.example), in which case the script defines window.plausible.
 */
type Plausible = (event: string, options?: { props?: Record<string, string> }) => void;

export function track(event: string, props?: Record<string, string>) {
  (window as Window & { plausible?: Plausible }).plausible?.(event, props ? { props } : undefined);
}

/** Email / phone / booking link clicks anywhere on the site. */
export function trackContactClicks() {
  const onClick = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.('a[href]');
    const href = a?.getAttribute('href') ?? '';
    if (href.startsWith('mailto:')) track('Email click');
    else if (href.startsWith('tel:')) track('Phone click');
    else if (a?.hasAttribute('data-book')) track('Book call click');
  };
  document.addEventListener('click', onClick);
  return () => document.removeEventListener('click', onClick);
}
