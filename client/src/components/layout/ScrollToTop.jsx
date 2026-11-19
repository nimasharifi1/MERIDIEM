import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * React Router changes the page without a browser reload, so the scroll
 * position would otherwise carry over from the previous page.
 * "instant" overrides the smooth scrolling we set in base.css.
 */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);

  return null;
}
