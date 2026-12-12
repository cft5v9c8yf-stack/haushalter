// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../../data/db';
import { exampleDecember10, exampleDecemberClosed, exampleDecemberEnd, potId } from '../../domain/example';
import { savingsBalance } from '../../domain/ledger';
import { renderPage } from '../../test/render';
import { FixedCostsPage } from '../fixed/FixedCostsPage';
import { WeekPage } from '../week/WeekPage';
import { MonthPage } from './MonthPage';
import { PlanPage } from './PlanPage';

const routes = [
  { path: '/monat', element: <MonthPage /> },
  { path: '/monat/planen', element: <PlanPage /> },
  { path: '/woche', element: <WeekPage /> },
  { path: '/mehr/feste-kosten', element: <FixedCostsPage /> },
  { path: '/', element: <p>Heute</p> },
];

const at = (iso: string) => vi.setSystemTime(new Date(iso));
// The pages write amounts with a no-break space before "€"; testing-library reads it as a plain space.
const eur = (s: string) => s.replace(' €', ' €');
// In text content and button names the no-break space stays.
const nb = (s: string) => s.replace(' €', ' €');

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Woche', () => {
  it('shows the week and what each pot allows per week', async () => {
    at('2026-12-10T10:00:00');
    await renderPage(exampleDecember10(), '/woche', routes);
    const table = await screen.findByRole('table');
    const row = within(table).getByText('Lebensmittel').closest('tr')!;
    expect(row.textContent).toContain(nb('288 €'));
    expect(row.textContent).toContain(nb('≈ 92 €'));
    // The pot for the unforeseen is no line of its own; it stays reserve.
    expect(within(table).queryByText('Unvorhergesehenes')).toBeNull();
    expect(screen.getByText(/Unvorhergesehenes bleibt Reserve: 140 €/)).toBeTruthy();
    expect(screen.getByText(/Noch 22 Tage bis zum Abschluss/)).toBeTruthy();
  });
});

describe('Feste Kosten', () => {
  it('confirms an open debit: only then it leaves the account', async () => {
    at('2026-12-15T10:00:00');
    const start = exampleDecember10();
    const { db } = await renderPage(start, '/mehr/feste-kosten', routes);
    fireEvent.click(await screen.findByRole('button', { name: nb('40,00 € bestätigen') }));
    await waitFor(async () => {
      const h = (await loadHousehold(db))!;
      const known = new Set(start.bookings.map((b) => b.id));
      const added = h.bookings.filter((b) => !known.has(b.id));
      expect(added).toHaveLength(1);
      expect(added[0]).toMatchObject({ amount: 4000, kind: 'expense', till: 'account', date: '2026-12-15', note: 'Vereine und Abos' });
    });
    expect(screen.getByRole('button', { name: nb('60,00 € bestätigen') })).toBeTruthy();
  });
});

describe('Monat abschließen', () => {
  it('reconciles, puts Haushalt aside for Urlaub and leaves 3.512,00 € for January', async () => {
    at('2026-12-31T18:00:00');
    const start = exampleDecemberEnd();
    const { db, router } = await renderPage(start, '/monat', routes);
    expect(await screen.findByText(eur('4.657,00 €'))).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Konto tatsächlich'), { target: { value: '4651,50' } });
    expect(screen.getByText(/5,50 € weniger als in der App/)).toBeTruthy();
    const haushalt = screen.getByRole('group', { name: 'Haushalt: was mit dem Rest geschieht' });
    fireEvent.click(within(haushalt).getByRole('button', { name: 'Zurücklegen' }));
    expect((screen.getByLabelText('Zurücklegen für') as HTMLSelectElement).selectedOptions[0]!.textContent).toBe('Urlaub');
    const total = screen.getByText('Für Januar zu verteilen').closest('.kv')!;
    expect(total.textContent).toContain(nb('3.512,00 €'));
    fireEvent.click(screen.getByRole('button', { name: 'Abschließen und Januar planen' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Dezember abschließen' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/monat/planen'));
    const h = (await loadHousehold(db))!;
    const dec = h.months.find((m) => m.id === '2026-12')!;
    expect(dec.status).toBe('closed');
    expect(dec.closing!.nextAvailable).toBe(351200);
    expect(dec.closing!.carry).toEqual({
      [potId(h, 'Lebensmittel')]: 1200,
      [potId(h, 'Tanken')]: 3800,
      [potId(h, 'Unvorhergesehenes')]: 8900,
    });
    expect(savingsBalance(h, potId(h, 'Urlaub')) - savingsBalance(start, potId(start, 'Urlaub'))).toBe(4100);
  });
});

describe('Monat planen (Assistent)', () => {
  const weiter = () => fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));

  it('goes from word and prayer through the eight steps to the release and the promise', async () => {
    at('2027-01-01T08:00:00');
    const { db, router } = await renderPage(exampleDecemberClosed(), '/monat/planen', routes);
    // 1: first the word and the prayer, no number.
    expect(await screen.findByText(/Die Erde ist des HERRN/)).toBeTruthy();
    expect(screen.getByText('Unser täglich Brot gib uns heute.')).toBeTruthy();
    expect(screen.queryByText(/€/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Mit der Planung beginnen' }));
    // 2: looking back, and what we thank for.
    expect(screen.getByRole('heading', { name: 'Zurückschauen und danken' })).toBeTruthy();
    expect(screen.getByText('Eingegangen').closest('.kv')!.textContent).toContain(nb('3.512,00 €'));
    fireEvent.change(screen.getByLabelText('Wofür ich danke (freiwillig)'), { target: { value: 'Gesundheit und Arbeit' } });
    weiter();
    // 3: what is entrusted.
    expect(screen.getByText(eur('3.512,00 €'), { selector: '.big-sum' })).toBeTruthy();
    weiter();
    // 4: first give; the share only as information.
    expect(screen.getByText(/Ehre den HERRN von deinem Gut/)).toBeTruthy();
    expect(screen.getByText(/8,5 % von dem, was im Dezember eingegangen ist/)).toBeTruthy();
    weiter();
    // 5: the house; in January the yearly look at contracts.
    expect(screen.getByText('Kfz-Versicherung')).toBeTruthy();
    expect(screen.getByText(/Brauchen wir das noch\? Was nicht mehr gebraucht wird/)).toBeTruthy();
    weiter();
    // 6: the pots.
    const plans: [string, string][] = [
      ['Lebensmittel', '890'],
      ['Tanken', '300'],
      ['Haushalt', '120'],
      ['Unvorhergesehenes', '90'],
    ];
    for (const [pot, value] of plans) fireEvent.change(screen.getByLabelText(`${pot}: Plan`), { target: { value } });
    weiter();
    // 7: provide.
    fireEvent.change(screen.getByLabelText('Urlaub: zurücklegen'), { target: { value: '150' } });
    expect(screen.getByText(/drei Monate wären rund/)).toBeTruthy();
    weiter();
    // 8: the whole month; released only at 0,00 €.
    const free = screen.getByText('Noch frei', { selector: '.kv span' }).closest('.kv')!;
    expect(free.textContent).toContain(nb('0,00 €'));
    const release = screen.getByRole('button', { name: 'Januar freigeben' }) as HTMLButtonElement;
    expect(release.disabled).toBe(false);
    fireEvent.click(release);
    // No success screen: God's promise.
    expect(await screen.findByText(/Mein Gott aber fülle aus alle eure Notdurft/)).toBeTruthy();
    const h = (await loadHousehold(db))!;
    const jan = h.months.find((m) => m.id === '2027-01')!;
    expect(jan.status).toBe('open');
    expect(jan.plans).toEqual({
      [potId(h, 'Lebensmittel')]: 89000,
      [potId(h, 'Tanken')]: 30000,
      [potId(h, 'Haushalt')]: 12000,
      [potId(h, 'Unvorhergesehenes')]: 9000,
    });
    expect(jan.fixed.reduce((a, f) => a + f.amount, 0)).toBe(166200);
    expect(h.months.find((m) => m.id === '2026-12')!.thanks).toBe('Gesundheit und Arbeit');
    expect(localStorage.getItem('hh:plan')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Zu Heute' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/'));
  });

  it('keeps the release closed while money is free', async () => {
    at('2027-01-01T08:00:00');
    await renderPage(exampleDecemberClosed(), '/monat/planen', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Wie im Dezember planen' }));
    // "ändern" at the pots: back into the step, then on to the overview.
    fireEvent.click(screen.getAllByRole('button', { name: 'ändern' })[2]!);
    expect(screen.getByRole('heading', { name: 'Das tägliche Brot' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Lebensmittel: Plan'), { target: { value: '1' } });
    weiter();
    weiter();
    expect((screen.getByRole('button', { name: 'Januar freigeben' }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/frei\. Leg sie in einen Topf oder zurück/)).toBeTruthy();
  });

  it('the short form shows what is different and is a full plan', async () => {
    at('2027-01-01T08:00:00');
    const { db } = await renderPage(exampleDecemberClosed(), '/monat/planen', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Wie im Dezember planen' }));
    const changes = screen.getByRole('region', { name: 'Was anders ist' });
    expect(changes.textContent).toContain('Kfz-Versicherung kommt dazu (einmal im Jahr)');
    // December's values place 70 € more than there is: said plainly, the release waits.
    expect(screen.getByText(eur('70,00 € mehr verteilt, als da ist. Nimm bei einem Topf oder beim Zurücklegen etwas weg.'))).toBeTruthy();
    expect((screen.getByRole('button', { name: 'Januar freigeben' }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getAllByRole('button', { name: 'ändern' })[2]!);
    const lm = screen.getByLabelText('Lebensmittel: Plan') as HTMLInputElement;
    const value = Number(lm.value.replace('.', '').replace(',', '.'));
    fireEvent.change(lm, { target: { value: String(value - 70).replace('.', ',') } });
    weiter();
    weiter();
    const release = screen.getByRole('button', { name: 'Januar freigeben' }) as HTMLButtonElement;
    expect(release.disabled).toBe(false);
    fireEvent.click(release);
    expect(await screen.findByText(/Mein Gott aber fülle aus alle eure Notdurft/)).toBeTruthy();
    expect((await loadHousehold(db))!.months.find((m) => m.id === '2027-01')!.status).toBe('open');
  });

  it('keeps the step when planning is interrupted', async () => {
    at('2027-01-01T08:00:00');
    await renderPage(exampleDecemberClosed(), '/monat/planen', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Mit der Planung beginnen' }));
    weiter();
    weiter();
    cleanup();
    await renderPage(exampleDecemberClosed(), '/monat/planen', routes);
    expect(await screen.findByRole('heading', { name: 'Zuerst geben' })).toBeTruthy();
  });
});
