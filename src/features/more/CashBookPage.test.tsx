// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exampleDecember10 } from '../../domain/example';
import { balances } from '../../domain/ledger';
import { formatEuro } from '../../domain/money';
import { renderPage } from '../../test/render';
import { BalancePage } from './BalancePage';
import { CashBookPage } from './CashBookPage';

const routes = [
  { path: '/mehr/kontostand', element: <BalancePage /> },
  { path: '/mehr/kontostand/:till', element: <CashBookPage /> },
];
const plain = (c: number) => formatEuro(c).replace(/\s€$/, '');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Kassenbuch', () => {
  it('opens from Kontostand and ends at the balance of today', async () => {
    const h = exampleDecember10();
    await renderPage(h, '/mehr/kontostand', routes);
    const list = await screen.findByRole('region', { name: 'Kassenbuch' });
    fireEvent.click(within(list).getByRole('link', { name: /Geldbeutel/ }));
    const table = await screen.findByRole('table');
    expect(screen.getByRole('heading', { name: 'Dezember 2026' })).toBeTruthy();
    const rows = within(table).getAllByRole('row');
    expect(rows[1]!.textContent).toContain('01.12.Saldo');
    const last = rows.at(-1)!;
    expect(last.textContent).toContain('Stand heute');
    expect(last.textContent).toContain(plain(balances(h).cash));
    // Today's month is the last one: no month after it.
    expect(screen.getByRole('button', { name: 'Monat danach' })).toHaveProperty('disabled', true);
  });

  it('goes back a month, where the closing balance is the next opening', async () => {
    const h = exampleDecember10();
    const acc = h.accounts[0]!;
    await renderPage(h, `/mehr/kontostand/${acc.id}`, routes);
    const decOpening = within(await screen.findByRole('table')).getAllByRole('row')[1]!.textContent!;
    fireEvent.click(screen.getByRole('button', { name: 'Monat davor' }));
    expect(await screen.findByRole('heading', { name: 'November 2026' })).toBeTruthy();
    const last = within(screen.getByRole('table')).getAllByRole('row').at(-1)!.textContent!;
    expect(last).toContain('Endsaldo November');
    expect(last.slice(last.lastIndexOf('November') + 'November'.length)).toBe(decOpening.slice(decOpening.lastIndexOf('Saldo') + 'Saldo'.length));
  });
});
