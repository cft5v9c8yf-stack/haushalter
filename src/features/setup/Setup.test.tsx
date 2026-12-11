// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { emptyHousehold } from '../../domain/model';
import { renderPage } from '../../test/render';
import { SetupPage } from './SetupPage';

const routes = [{ path: '/einrichtung', element: <SetupPage /> }];

beforeEach(() => {
  window.scrollTo = () => {};
  localStorage.setItem(
    'hh:setup',
    JSON.stringify({
      step: 2,
      giving: null,
      given: true,
      fixed: [{ key: 'a', name: '', amount: 70000, day: 1, rhythm: 'monthly', month: 1, paid: true }],
      pots: [],
      savings: [],
      accounts: [{ key: 'g', name: 'Girokonto', balance: null }],
      cash: null,
    }),
  );
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
});

describe('Einrichtung', () => {
  it('shows what is missing when "Weiter" is pressed too early', async () => {
    await renderPage(emptyHousehold('2026-12-11T10:00:00'), '/einrichtung', routes);
    await screen.findByText('Einrichtung · Schritt 2 von 5');
    expect(screen.queryByText('Hier fehlt noch der Name.')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(screen.getByText('Einrichtung · Schritt 2 von 5')).toBeTruthy();
    expect(screen.getByText('Hier fehlt noch der Name.')).toBeTruthy();
    const name = screen.getByLabelText('Name');
    expect(document.activeElement).toBe(name);
    fireEvent.change(name, { target: { value: 'Miete' } });
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(await screen.findByText('Einrichtung · Schritt 3 von 5')).toBeTruthy();
    expect(screen.queryByText('Hier fehlt noch der Name.')).toBeNull();
  });

  it('drops a row that was added and left empty', async () => {
    await renderPage(emptyHousehold('2026-12-11T10:00:00'), '/einrichtung', routes);
    await screen.findByText('Einrichtung · Schritt 2 von 5');
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Miete' } });
    fireEvent.click(screen.getByRole('button', { name: /Feste Ausgabe hinzufügen/ }));
    expect(screen.getAllByLabelText('Name')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    expect(await screen.findByText('Einrichtung · Schritt 3 von 5')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Zurück' }));
    expect(await screen.findAllByLabelText('Name')).toHaveLength(1);
  });
});
