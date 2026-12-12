// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../../data/db';
import { exampleDecember10 } from '../../domain/example';
import { renderPage } from '../../test/render';
import { FixedCostsPage } from './FixedCostsPage';

const routes = [{ path: '/mehr/feste-kosten', element: <FixedCostsPage /> }];
const nb = (s: string) => s.replace(' €', ' €');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Darlehen und Raten', () => {
  it('is a fixed cost with a loan behind it: repaid, open, and the statement', async () => {
    const { db } = await renderPage(exampleDecember10(), '/mehr/feste-kosten', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Feste Ausgabe anlegen' }));
    const sheet = screen.getByRole('dialog');
    fireEvent.change(within(sheet).getByLabelText('Name'), { target: { value: 'Autokredit' } });
    fireEvent.change(within(sheet).getByLabelText('Betrag'), { target: { value: '250' } });
    fireEvent.click(within(sheet).getByLabelText('Darlehen oder Ratenplan'));
    fireEvent.change(within(sheet).getByLabelText('Betrag insgesamt'), { target: { value: '6000' } });
    fireEvent.change(within(sheet).getByLabelText('Schon abbezahlt'), { target: { value: '1000' } });
    fireEvent.change(within(sheet).getByLabelText('Erste Rate: Jahr'), { target: { value: '2025' } });
    fireEvent.change(within(sheet).getByLabelText('Erste Rate: Monat'), { target: { value: '1' } });
    fireEvent.change(within(sheet).getByLabelText('Zinssatz in % (freiwillig)'), { target: { value: '4,9' } });
    fireEvent.click(within(sheet).getByRole('button', { name: 'Feste Ausgabe anlegen' }));

    const card = await screen.findByRole('region', { name: 'Darlehen und Raten' });
    expect(card.textContent).toContain(nb('Abbezahlt 1.000,00 €'));
    expect(card.textContent).toContain(nb('Offen 5.000,00 €'));
    expect(card.textContent).toContain('seit Januar 2025');
    expect(card.textContent).toContain('4,9 % Zinsen');
    const stored = (await loadHousehold(db))!.fixedCosts.find((f) => f.name === 'Autokredit')!;
    expect(stored.loan).toEqual({ total: 600000, repaidBefore: 100000, start: '2025-01', interest: 4.9 });

    fireEvent.click(within(card).getByRole('button', { name: 'Offen laut Kontoauszug eintragen' }));
    fireEvent.change(screen.getByLabelText('Noch offen laut Kontoauszug'), { target: { value: '4900' } });
    fireEvent.click(screen.getByRole('button', { name: 'Restschuld übernehmen' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Darlehen und Raten' }).textContent).toContain(nb('Offen 4.900,00 €')));

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // The loan is changed from its card: the three dots, then "Ändern".
    const again = screen.getByRole('region', { name: 'Darlehen und Raten' });
    fireEvent.click(within(again).getByRole('button', { name: 'Mehr zu Autokredit' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Ändern' }));
    const edit = screen.getByRole('dialog');
    expect(within(edit).getByLabelText('Name')).toHaveProperty('value', 'Autokredit');
    fireEvent.change(within(edit).getByLabelText('Zinssatz in % (freiwillig)'), { target: { value: '3,5' } });
    fireEvent.click(within(edit).getByRole('button', { name: 'Änderung speichern' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Darlehen und Raten' }).textContent).toContain('3,5 % Zinsen'));
  });
});
