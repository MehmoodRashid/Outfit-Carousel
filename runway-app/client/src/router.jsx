// Tiny history router: enough for a handful of flat pages, no dependency.
import { useEffect, useState } from 'react';

export function navigate(to) {
  history.pushState(null, '', to);
  dispatchEvent(new PopStateEvent('popstate'));
  scrollTo(0, 0);
}

export function useLocation() {
  const read = () => ({ path: location.pathname.replace(/\/+$/, '') || '/', search: location.search });
  const [loc, setLoc] = useState(read);
  useEffect(() => {
    const on = () => setLoc(read());
    addEventListener('popstate', on);
    return () => removeEventListener('popstate', on);
  }, []);
  return loc;
}

// A normal <a> that navigates in-app; modified clicks (new tab etc.) keep browser behaviour.
export function Link({ to, onClick, ...props }) {
  return (
    <a href={to} {...props} onClick={e => {
      onClick?.(e);
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navigate(to);
    }} />
  );
}
