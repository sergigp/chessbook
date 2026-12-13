/** New URL of an old-layout URL (`/repertoires/…`, `/tree`, `/practice`, `/train`), other query params kept. */
export function legacyUrl(pathname: string, search: string): string {
  const params = search.replace(/^\?/, '').split('&').filter(Boolean);
  if (pathname === '/train') return withQuery('/games/train', params);
  if (pathname === '/tree') return fromParam('repertoire', params, 'tree', '/openings');
  if (pathname === '/practice') return fromParam('repertoireId', params, 'practice', '/openings/practice');
  const [, , id = '', page] = pathname.split('/');
  const tail = page === 'browse' ? '/tree' : page ? `/${page}` : '';
  return withQuery(`/openings/${id}${tail}`, params);
}

/** The repertoire of the old `name` query param moves into the path. */
function fromParam(name: string, params: readonly string[], page: string, fallback: string): string {
  const prefix = `${name}=`;
  const id = params.find((param) => param.startsWith(prefix))?.slice(prefix.length);
  const rest = params.filter((param) => !param.startsWith(prefix));
  return withQuery(id ? `/openings/${id}/${page}` : fallback, rest);
}

function withQuery(path: string, params: readonly string[]): string {
  return params.length ? `${path}?${params.join('&')}` : path;
}
