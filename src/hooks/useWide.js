import { useEffect } from 'react';

// Calls back when the window grows past 1024px, where the phone menu gives way to the full bar. A menu left
// open while the window is maximized would otherwise vanish and still hold the page's scrolling.
export function useWide(onWide) {
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 64em)');
    const change = () => { if (wide.matches) onWide(); };
    wide.addEventListener('change', change);
    return () => wide.removeEventListener('change', change);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
