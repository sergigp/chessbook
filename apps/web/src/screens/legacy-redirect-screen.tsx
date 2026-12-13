import { Navigate, useLocation } from 'react-router';
import { legacyUrl } from '../lib/legacy-url';

/** A URL of the old layout: replaced by its new one. */
export function LegacyRedirectScreen() {
  const { pathname, search } = useLocation();
  return <Navigate replace to={legacyUrl(pathname, search)} />;
}
