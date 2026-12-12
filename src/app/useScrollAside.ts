import { useEffect } from 'react';

/** How long the page must rest before the bar comes back (ms). */
export const SCROLL_REST = 300;
/** Smaller movements (the page bouncing at its end) leave the bar where it is (px). */
const SCROLL_MIN = 12;

/**
 * While the page is scrolled, the bar of the five sections steps aside, so the
 * page is seen whole; when it rests, the bar comes back. The class
 * "is-scrolling" on <html> says so. A bar that holds the keyboard focus stays.
 */
export function useScrollAside(): void {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    let start: number | null = null;
    const onScroll = () => {
      const y = window.scrollY;
      if (start === null) start = y;
      if (Math.abs(y - start) >= SCROLL_MIN && !document.querySelector('nav.tabs')?.contains(document.activeElement))
        root.classList.add('is-scrolling');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        start = null;
        root.classList.remove('is-scrolling');
      }, SCROLL_REST);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('scroll', onScroll);
      root.classList.remove('is-scrolling');
    };
  }, []);
}
