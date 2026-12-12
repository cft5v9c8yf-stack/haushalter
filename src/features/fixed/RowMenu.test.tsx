// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../../data/db';
import { exampleDecember10 } from '../../domain/example';
import { renderPage } from '../../test/render';
import { FixedCostsPage } from './FixedCostsPage';

const routes = [{ path: '/mehr/feste-kosten', element: <FixedCostsPage /> }];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const titles = (region: HTMLElement) => [...region.querySelectorAll('.list-title')].map((t) => t.textContent);

describe('the menu behind a fixed cost', () => {
  it('pins it to the top of its list and lets it go again', async () => {
    const { db } = await renderPage(exampleDecember10(), '/mehr/feste-kosten', routes);
    const list = await screen.findByRole('region', { name: 'Jeden Monat' });
    expect(titles(list)[0]).toBe('Miete');
    fireEvent.click(within(list).getByRole('button', { name: 'Mehr zu Bausparvertrag' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Anheften' }));
    await waitFor(() => expect(titles(list)[0]).toBe('Bausparvertrag'));
    // Also in the month's list it stands first.
    const month = screen.getByRole('region', { name: 'Feste Kosten im Dezember' });
    expect(titles(month)[0]).toBe('Bausparvertrag');
    expect((await loadHousehold(db))!.fixedCosts.find((f) => f.name === 'Bausparvertrag')?.pinned).toBe(true);

    fireEvent.click(within(list).getByRole('button', { name: 'Mehr zu Bausparvertrag' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Lösen' }));
    await waitFor(() => expect(titles(list)[0]).toBe('Miete'));
  });

  it('opens the change and archives', async () => {
    await renderPage(exampleDecember10(), '/mehr/feste-kosten', routes);
    const list = await screen.findByRole('region', { name: 'Jeden Monat' });
    fireEvent.click(within(list).getByRole('button', { name: 'Mehr zu Strom und Gas' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ändern' }));
    expect(within(screen.getByRole('dialog')).getByLabelText('Name')).toHaveProperty('value', 'Strom und Gas');
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Schließen' }));

    fireEvent.click(within(list).getByRole('button', { name: 'Mehr zu Strom und Gas' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Archivieren' }));
    const archived = await screen.findByRole('region', { name: 'Archiviert' });
    expect(titles(archived)).toContain('Strom und Gas');
    expect(titles(list)).not.toContain('Strom und Gas');
  });

  it('closes with Escape', async () => {
    await renderPage(exampleDecember10(), '/mehr/feste-kosten', routes);
    const list = await screen.findByRole('region', { name: 'Jeden Monat' });
    const dots = within(list).getByRole('button', { name: 'Mehr zu Miete' });
    fireEvent.click(dots);
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
