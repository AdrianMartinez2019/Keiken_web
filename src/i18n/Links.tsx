import { Link as RouterLink, NavLink as RouterNavLink, parsePath, type LinkProps, type NavLinkProps } from 'react-router-dom';
import { isPreview } from '../editorial';
import { useI18n } from './I18nProvider';
import { localizedPath } from './paths';

/** Only public site links use this helper. API endpoints, files and /admin keep their own paths. */
function useDestination(to: string) {
  const { lang } = useI18n();
  const { pathname, search, hash } = parsePath(to);
  const path = localizedPath(pathname ?? '/', lang);
  if (!isPreview) return { pathname: path, search, hash };
  const params = new URLSearchParams(search);
  params.set('keikenPreview', '1');
  params.set('lang', lang.toLowerCase());
  return { pathname: path, search: '?' + params, hash };
}

export function Link({ to, ...props }: Omit<LinkProps, 'to'> & { to: string }) {
  const destination = useDestination(to);
  return <RouterLink {...props} to={destination} />;
}

export function NavLink({ to, ...props }: Omit<NavLinkProps, 'to'> & { to: string }) {
  const destination = useDestination(to);
  return <RouterNavLink {...props} to={destination} />;
}
