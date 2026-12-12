// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../../data/db';
import { exampleDecember10 } from '../../domain/example';
import { checksum } from '../../domain/ledger';
import { euro } from '../../domain/money';
import { renderPage } from '../../test/render';
import { TodayPage } from '../today/TodayPage';
import { EntryPage } from './EntryPage';

const routes = [
  { path: '/', element: <TodayPage /> },
  { path: '/eintragen', element: <EntryPage /> },
];

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'] }));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Erstattung', () => {
  it('is entered under Einnahme and goes back into the pot', async () => {
    vi.setSystemTime(new Date('2026-12-10T18:00:00'));
    const { db } = await renderPage(exampleDecember10(), '/eintragen', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Einnahme' }));
    fireEvent.click(within(screen.getByRole('group', { name: 'Ist das eine Erstattung?' })).getByRole('button', { name: 'Ja' }));
    fireEvent.change(screen.getByLabelText('Betrag'), { target: { value: '25' } });
    fireEvent.click(screen.getByRole('button', { name: 'Haushalt' }));
    expect(screen.getByText(/Die Erstattung bleibt nicht unverteilt/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Erstattung eintragen' }));
    await waitFor(async () => {
      const h = (await loadHousehold(db))!;
      const b = h.bookings.find((x) => x.kind === 'refund');
      expect(b?.amount).toBe(euro(25));
      expect(h.pots.find((p) => p.id === b?.potId)?.name).toBe('Haushalt');
      expect(checksum(h).diff).toBe(0);
    });
  });
});
