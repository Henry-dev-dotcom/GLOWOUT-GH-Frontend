import { useCallback, useEffect, useState } from 'react';

// History-based router. Maps real URL paths to the app's { view, params }
// contract so every existing navigate(view, params) call keeps working, while
// URLs become real, shareable and indexable (e.g. /product/<id>, /shop).
const BASE = import.meta.env.BASE_URL || '/';

function stripBase(pathname) {
  if (BASE !== '/' && pathname.startsWith(BASE)) return `/${pathname.slice(BASE.length)}`;
  return pathname;
}

// a mistyped or cut-off address (/product/%) must not crash the page
const decode = (part) => { try { return decodeURIComponent(part); } catch { return part; } };

export function parseLocation() {
  const params = Object.fromEntries(new URLSearchParams(window.location.search));
  const segments = stripBase(window.location.pathname).split('/').filter(Boolean);
  if (segments.length === 0) return { view: 'home', params };
  if (segments[0] === 'admin') return { view: `admin.${segments[1] || 'dashboard'}`, params };
  if (segments[0] === 'product' && segments[1]) return { view: 'product', params: { ...params, product: decode(segments[1]) } };
  return { view: segments[0], params };
}

export function routeToPath(view, params = {}) {
  const rest = { ...params };
  let path;
  if (view === 'home') path = '/';
  else if (view.startsWith('admin.')) path = `/admin/${view.slice('admin.'.length)}`;
  else if (view === 'product') { path = `/product/${encodeURIComponent(rest.product || '')}`; delete rest.product; }
  else path = `/${view}`;
  const withBase = BASE !== '/' ? `${BASE.replace(/\/$/, '')}${path}` : path;
  const query = new URLSearchParams(
    Object.entries(rest).filter(([, value]) => value !== undefined && value !== null && value !== '')
  ).toString();
  return `${withBase}${query ? `?${query}` : ''}`;
}

// A page with unsaved work (checkout) can ask before anyone leaves it. The guard resolves true to
// let the move happen. Returns a function that removes the guard.
let leaveGuard = null;
let guardedUrl = '';
export function setLeaveGuard(fn) {
  leaveGuard = fn;
  guardedUrl = window.location.href;
  return () => { if (leaveGuard === fn) leaveGuard = null; };
}

// The one-time code in a password or email link is read once, then taken out of the address bar, so it is not
// left there for the next person or copied along with the address.
function hideCode() {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('token')) return;
  url.searchParams.delete('token');
  window.history.replaceState(window.history.state, '', url);
}

export function useRouter() {
  const [route, setRoute] = useState(parseLocation);
  useEffect(hideCode, [route]);

  useEffect(() => {
    const onPop = async () => {
      if (leaveGuard) {
        // Back or Forward was pressed: put the page back first, then ask
        const guard = leaveGuard;
        window.history.pushState({}, '', guardedUrl);
        if (!(await guard())) return;
        leaveGuard = null;
        window.history.back();
        return;
      }
      setRoute(parseLocation());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const navigate = useCallback(async (view, params = {}) => {
    if (leaveGuard && !(await leaveGuard())) return;
    leaveGuard = null;
    const url = routeToPath(view, params);
    window.history.pushState({}, '', url);
    setRoute(parseLocation());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return { route, navigate };
}
