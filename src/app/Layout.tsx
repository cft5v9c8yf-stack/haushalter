import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { Icon } from '../ui/Icons';
import { HeadContext, type HeadSlots } from '../ui/PageHeader';
import { DemoBanner } from '../demo/DemoBanner';
import { UpdateBanner } from './UpdateBanner';
import { inSection, isWide, SECTIONS } from './routes';
import { useSettledViewport } from './useSettledViewport';
import { useTyping } from './useTyping';
import { useScrollAside } from './useScrollAside';
import { useNewEntryKey } from './useKeys';
import { SHOWS_EXAMPLE } from './preview';

export function Layout() {
  const { pathname } = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);
  const [slots, setSlots] = useState<HeadSlots>({ back: null, title: null, line: null, action: null });
  const section = SECTIONS.find((s) => inSection(s, pathname));
  // Stable refs: called once when the head is there, never on every render.
  const backRef = useCallback((back: HTMLElement | null) => setSlots((s) => (s.back === back ? s : { ...s, back })), []);
  const titleRef = useCallback((title: HTMLElement | null) => setSlots((s) => (s.title === title ? s : { ...s, title })), []);
  const lineRef = useCallback((line: HTMLElement | null) => setSlots((s) => (s.line === line ? s : { ...s, line })), []);
  const actionRef = useCallback((action: HTMLElement | null) => setSlots((s) => (s.action === action ? s : { ...s, action })), []);
  useSettledViewport();
  useTyping();
  useScrollAside();
  useNewEntryKey();

  // On a new page: back to the top, and focus where the page begins.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    window.scrollTo(0, 0);
    mainRef.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">
        Zum Inhalt
      </a>
      <HeadContext.Provider value={slots}>
        <div className={isWide(pathname) ? 'wrap wide' : 'wrap'}>
          <header className="top">
            <div className="top-row">
              <span className="top-back" ref={backRef} />
              <h1
                className="top-title"
                data-default={section?.label ?? 'Haushalter'}
                ref={titleRef}
              />
              <span className="top-action" ref={actionRef} />
            </div>
            <p className="top-line" ref={lineRef} />
          </header>
          <main id="main" ref={mainRef} tabIndex={-1} style={{ outline: 'none' }}>
            {SHOWS_EXAMPLE && <DemoBanner />}
            <UpdateBanner />
            <Outlet />
          </main>
          {/* The four solas of the Reformation close the page "Mehr", as in Henoch. */}
          {pathname === '/mehr' && (
            <footer className="solas" lang="la">
              <span>Sola scriptura</span> · <span>Sola gratia</span> · <span>Sola fide</span> · <span>Solus Christus</span>
            </footer>
          )}
        </div>
      </HeadContext.Provider>
      <nav className="tabs" aria-label="Bereiche">
        <ul>
          {SECTIONS.map((s) => {
            const active = inSection(s, pathname);
            return (
              <li key={s.path}>
                <Link to={s.path} aria-current={active ? 'page' : undefined}>
                  <span className="tab-icon">
                    <Icon name={s.icon} size={34} plain />
                  </span>
                  {s.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
