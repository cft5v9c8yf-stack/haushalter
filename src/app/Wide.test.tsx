// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exampleDecember10 } from '../domain/example';
import { renderPage } from '../test/render';
import { EntryPage } from '../features/entry/EntryPage';
import { WeekPage } from '../features/week/WeekPage';
import { Layout } from './Layout';
import { isWide } from './routes';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** A screen as wide as the iPad in landscape. */
function wideScreen() {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: true,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

describe('the iPad (0.16.0)', () => {
  it('lets Heute, Woche and the cash book use the width, the rest keeps a column', () => {
    expect(isWide('/')).toBe(true);
    expect(isWide('/woche')).toBe(true);
    expect(isWide('/mehr/kontostand/geldbeutel')).toBe(true);
    expect(isWide('/mehr/kontostand')).toBe(false);
    expect(isWide('/monat')).toBe(false);
    expect(isWide('/toepfe')).toBe(false);
  });

  it('shows the week as seven days side by side on a wide screen', async () => {
    wideScreen();
    await renderPage(exampleDecember10(), '/woche', [{ path: '/woche', element: <WeekPage /> }]);
    const week = await screen.findByRole('region', { name: 'Einträge der Woche' });
    const days = within(week).getAllByRole('heading', { level: 3 }).map((d) => d.textContent);
    expect(days).toEqual(['Mo 7.', 'Di 8.', 'Mi 9.', 'Do 10.', 'Fr 11.', 'Sa 12.', 'So 13.']);
    expect(screen.getByText(/stehen nur bei ihrem Tag/)).toBeTruthy();
  });

  it('keeps the list on a narrow screen', async () => {
    await renderPage(exampleDecember10(), '/woche', [{ path: '/woche', element: <WeekPage /> }]);
    const week = await screen.findByRole('region', { name: 'Einträge der Woche' });
    expect(within(week).queryAllByRole('heading', { level: 3 })).toHaveLength(0);
    expect(screen.getByText(/stehen nur in der Liste/)).toBeTruthy();
  });

  it('opens Eintragen with N and closes it with Escape', async () => {
    const { router } = await renderPage(exampleDecember10(), '/', [
      { path: '/', element: <Layout /> },
      { path: '/eintragen', element: <EntryPage /> },
    ]);
    await screen.findByRole('navigation', { name: 'Bereiche' });
    fireEvent.keyDown(document.body, { key: 'n' });
    await screen.findByRole('button', { name: 'Ausgabe eintragen' });
    expect(router.state.location.pathname).toBe('/eintragen');

    // In a field the letter belongs to the text; Escape still closes the window.
    fireEvent.keyDown(screen.getByPlaceholderText('Wofür, z. B. Aldi'), { key: 'n' });
    expect(router.state.location.pathname).toBe('/eintragen');
    fireEvent.keyDown(document.body, { key: 'Escape' });
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('opens Eintragen with ⌘N as well', async () => {
    const { router } = await renderPage(exampleDecember10(), '/', [
      { path: '/', element: <Layout /> },
      { path: '/eintragen', element: <EntryPage /> },
    ]);
    await screen.findByRole('navigation', { name: 'Bereiche' });
    fireEvent.keyDown(document.body, { key: 'n', metaKey: true });
    await waitFor(() => expect(router.state.location.pathname).toBe('/eintragen'));
  });
});
