// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../../data/db';
import { exampleDecember10, exampleJanuary, potId } from '../../domain/example';
import { savingsBalance } from '../../domain/ledger';
import { renderPage } from '../../test/render';
import { BackupPage } from '../more/BackupPage';
import { ReviewPage } from '../review/ReviewPage';
import { PotPage } from './PotPage';

const routes = [
  { path: '/toepfe/:id', element: <PotPage /> },
  { path: '/mehr/rueckblick', element: <ReviewPage /> },
  { path: '/mehr/sichern', element: <BackupPage /> },
];
const nb = (s: string) => s.replace(/ €/g, ' €');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('Sparziel', () => {
  it('shows Urlaub with what is open and needed per month', async () => {
    const h = exampleDecember10();
    await renderPage(h, `/toepfe/${potId(h, 'Urlaub')}`, routes);
    const card = (await screen.findByText('Noch offen')).closest('.card')!;
    expect(card.textContent).toContain(nb('600,00 € von 1.500 €'));
    expect(card.textContent).toContain(nb('Noch offen900,00 €'));
    expect(card.textContent).toContain('noch 6 Monate');
    expect(card.textContent).toContain(nb('Nötig im Monat150 €'));
  });

  it('puts an amount aside out of a pot’s plan', async () => {
    const h = exampleDecember10();
    const urlaub = potId(h, 'Urlaub');
    const { db } = await renderPage(h, `/toepfe/${urlaub}`, routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Betrag zurücklegen' }));
    fireEvent.change(screen.getByLabelText('Betrag'), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText('Woher'), { target: { value: potId(h, 'Haushalt') } });
    fireEvent.click(screen.getByRole('button', { name: nb('20,00 € zurücklegen') }));
    await waitFor(async () => {
      const after = (await loadHousehold(db))!;
      expect(savingsBalance(after, urlaub)).toBe(savingsBalance(h, urlaub) + 2000);
      expect(after.months.find((m) => m.status === 'open')!.plans[potId(h, 'Haushalt')]).toBe(13000);
    });
  });
});

describe('Topf', () => {
  it('shows the running pot with its plan and entries', async () => {
    const h = exampleDecember10();
    await renderPage(h, `/toepfe/${potId(h, 'Lebensmittel')}`, routes);
    expect(await screen.findByText('288,00 €')).toBeTruthy();
    expect(screen.getByText('Aldi · Großeinkauf')).toBeTruthy();
    expect(screen.getByRole('img', { name: /Plan 900/ })).toBeTruthy();
  });
});

describe('Rückblick', () => {
  it('shows what was given in the year', async () => {
    await renderPage(exampleJanuary(), '/mehr/rueckblick', routes);
    expect(await screen.findByText('Gegeben 2026')).toBeTruthy();
    expect(screen.getByText('900,00 €')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Spendenliste 2026 herunterladen' })).toBeTruthy();
  });
});

describe('Sichern', () => {
  it('deletes everything only after asking twice', async () => {
    const { db } = await renderPage(exampleDecember10(), '/mehr/sichern', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Alles auf diesem Gerät löschen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Weiter' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Abbrechen' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((await loadHousehold(db))!.bookings.length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Alles auf diesem Gerät löschen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Weiter' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Alles löschen' }));
    await waitFor(async () => expect(await loadHousehold(db)).toBeUndefined());
  });
});
