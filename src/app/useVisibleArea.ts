import { useLayoutEffect, type RefObject } from 'react';

/**
 * Keep a fixed layer inside the part of the screen that is really visible.
 * On iOS the keyboard does not shrink the layout viewport, so a sheet that
 * sits at the bottom edge stays hidden behind the keyboard. The visual
 * viewport says where the visible area is; the layer follows it, and the
 * field being typed in is scrolled into view again.
 */
export function useVisibleArea(ref: RefObject<HTMLElement | null>, win: Window = window): void {
  useLayoutEffect(() => {
    const el = ref.current;
    const vv = win.visualViewport;
    if (!el || !vv) return;
    const fit = () => {
      el.style.top = `${vv.offsetTop}px`;
      el.style.height = `${vv.height}px`;
      el.style.bottom = 'auto';
      const active = win.document.activeElement;
      if (active instanceof HTMLElement && el.contains(active)) active.scrollIntoView?.({ block: 'nearest' });
    };
    fit();
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    return () => {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
    };
  }, [ref, win]);
}
