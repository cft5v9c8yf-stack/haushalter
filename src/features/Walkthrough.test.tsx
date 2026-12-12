// @vitest-environment jsdom
/** Findings of the walk through the app from an empty device (0.15.4), on the pages. */
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../data/db';
import { addBooking } from '../domain/actions';
import { exampleDecember10, potId } from '../domain/example';
import { savingsBalance } from '../domain/ledger';
import { euro } from '../domain/money';
import { setupHousehold } from '../domain/setup';
import { renderPage } from '../test/render';
import { EntryPage } from './entry/EntryPage';
import { MonthPage } from './month/MonthPage';
import { PotPage } from './pots/PotPage';
import { TodayPage } from './today/TodayPage';

const routes = [
  { path: '/', element: <TodayPage /> },
  { path: '/eintragen', element: <EntryPage /> },
  { path: '/eintrag/:id', element: <EntryPage /> },
  { path: '/monat', element: <MonthPage /> },
  { path: '/toepfe/:id', element: <PotPage /> },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Eintragen', () => {
  it('leaving „Wofür“ changes nothing, so the first tap on the button saves', async () => {
    const start = exampleDecember10();
    const { db } = await renderPage(start, '/eintragen', routes);
    fireEvent.change(await screen.findByLabelText('Betrag'), { target: { value: '4,20' } });
    fireEvent.click(screen.getByRole('button', { name: /^Haushalt/ }));
    const field = screen.getByLabelText('Wofür (freiwillig)');
    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: 'Kerzen' } });
    const before = document.body.innerHTML;
    fireEvent.blur(field);
    expect(document.body.innerHTML).toBe(before);
    fireEvent.click(screen.getByRole('button', { name: /Haushalt“ eintragen/ }));
    await waitFor(async () => {
      const h = (await loadHousehold(db))!;
      const known = new Set(start.bookings.map((b) => b.id));
      expect(h.bookings.filter((b) => !known.has(b.id)).map((b) => b.tags)).toEqual([['Kerzen']]);
    });
  });
});

describe('Heute: Noch nicht verteilt', () => {
  it('opens a sheet that puts the money aside now', async () => {
    const start = addBooking(exampleDecember10(), { date: '2026-12-10', amount: euro(80), kind: 'income', till: 'account' }, 'n');
    const urlaub = potId(start, 'Urlaub');
    const { db } = await renderPage(start, '/', routes);
    fireEvent.click(await screen.findByRole('button', { name: /Noch nicht verteilt/ }));
    const sheet = await screen.findByRole('dialog');
    expect((within(sheet).getByLabelText('Betrag') as HTMLInputElement).value).toBe('80,00');
    fireEvent.change(within(sheet).getByLabelText('Zurücklegen für'), { target: { value: urlaub } });
    fireEvent.change(within(sheet).getByLabelText('Betrag'), { target: { value: '50' } });
    fireEvent.click(within(sheet).getByRole('button', { name: /zurücklegen$/ }));
    await waitFor(async () => {
      const h = (await loadHousehold(db))!;
      expect(savingsBalance(h, urlaub)).toBe(savingsBalance(start, urlaub) + euro(50));
    });
  });
});

describe('Monat abschließen', () => {
  it('says from when the month can be closed and keeps the button off until then', async () => {
    await renderPage(exampleDecember10(), '/monat', routes);
    expect(await screen.findByText(/Abschließen kannst du ab dem 27\. Dezember/)).toBeTruthy();
    expect((screen.getByRole('button', { name: /Abschließen und Januar planen/ }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('Sparziel im Monat der Einrichtung', () => {
  it('names the rate from the next month on', async () => {
    const h = setupHousehold(
      {
        today: '2026-12-10',
        giving: 0,
        givenThisMonth: false,
        fixed: [],
        pots: [{ name: 'Unvorhergesehenes', plan: euro(100), spent: 0, buffer: true }],
        savings: [{ name: 'Urlaub', kind: 'goal', saved: euro(400), target: euro(1500), targetMonth: '2027-07', rate: euro(150) }],
        accounts: [{ name: 'Girokonto', balance: euro(2000) }],
        cash: 0,
      },
      'n',
    );
    await renderPage(h, `/toepfe/${potId(h, 'Urlaub')}`, routes);
    const row = (await screen.findByText('Rate ab Januar')).closest('.kv')!;
    expect(row.textContent).toContain('150');
    expect(screen.queryByText('Rate im Dezember')).toBeNull();
  });
});

describe('deleting an entry', () => {
  it('asks nothing first and can be taken back', async () => {
    const h = exampleDecember10();
    const b = h.bookings.find((x) => x.kind === 'expense' && x.potId && !x.fixedCostId && !x.setup && x.month === '2026-12')!;
    const { db } = await renderPage(h, `/eintrag/${b.id}`, routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Eintrag löschen' }));
    await waitFor(async () => expect((await loadHousehold(db))!.bookings.some((x) => x.id === b.id)).toBe(false));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Rückgängig' }));
    await waitFor(async () => expect((await loadHousehold(db))!.bookings.find((x) => x.id === b.id)).toEqual(b));
  });
});
