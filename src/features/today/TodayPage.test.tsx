// @vitest-environment jsdom
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { exampleDecember10 } from '../../domain/example';
import { renderPage } from '../../test/render';
import { TodayPage } from './TodayPage';
import { EntryPage } from '../entry/EntryPage';
import { loadHousehold } from '../../data/db';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const routes = [
  { path: '/', element: <TodayPage /> },
  { path: '/eintragen', element: <EntryPage /> },
];

describe('Heute', () => {
  it('shows the sums of the concept', async () => {
    await renderPage(exampleDecember10(), '/', routes);
    expect(await screen.findByText('647,00 €')).toBeTruthy();
    expect(screen.getByText('1.680,60 €')).toBeTruthy();
    expect(screen.getByText('46,40 €')).toBeTruthy();
    expect(screen.getByText('Spenden · 300 €')).toBeTruthy();
    expect(screen.getByText('Am 1. Dezember zuerst gegeben')).toBeTruthy();
    expect(screen.getByText('2 Lastschriften am 15.')).toBeTruthy();
    expect(screen.getByText('100,00 € · bestätigen, wenn abgebucht')).toBeTruthy();
    // Entering starts from the plus at the top right; the button at the foot is gone.
    expect(screen.getByRole('link', { name: 'Eintragen: Ausgabe oder Einnahme' }).getAttribute('href')).toBe('/eintragen');
    expect(screen.queryByRole('link', { name: 'Ausgabe eintragen' })).toBeNull();
  });
});

describe('Eintragen', () => {
  it('needs three taps: amount, pot, enter', async () => {
    const start = exampleDecember10();
    const { db } = await renderPage(start, '/eintragen', routes);
    const amount = await screen.findByLabelText('Betrag');
    const submit = screen.getByRole('button', { name: 'Ausgabe eintragen' }) as HTMLButtonElement;
    // Never greyed out: tapped too early, it says what is missing.
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    expect(await screen.findByText('Gib einen Betrag ein.')).toBeTruthy();
    fireEvent.change(amount, { target: { value: '23,80' } });
    fireEvent.click(submit);
    expect(await screen.findByText('Wähle den Topf, aus dem die Ausgabe geht.')).toBeTruthy();
    // Each pot says what is still in it.
    expect(screen.getByRole('button', { name: 'Lebensmittel' }).textContent).toMatch(/noch 288.€/);
    fireEvent.click(screen.getByRole('button', { name: 'Lebensmittel' }));
    expect(screen.getByText(/Im Topf Lebensmittel sind noch 288,00 €, danach 264,20 €/)).toBeTruthy();
    // The button says where the money goes.
    expect(submit.textContent).toBe('In „Lebensmittel“ eintragen');
    expect(submit.disabled).toBe(false);
    fireEvent.click(submit);
    await waitFor(async () => {
      const h = await loadHousehold(db);
      const lm = h!.pots.find((p) => p.name === 'Lebensmittel')!.id;
      const known = new Set(start.bookings.map((x) => x.id));
      const b = h!.bookings.filter((x) => !known.has(x.id));
      expect(b).toHaveLength(1);
      expect(b[0]!.amount).toBe(2380);
      expect([b[0]!.till, b[0]!.potId, b[0]!.kind, b[0]!.date]).toEqual(['cash', lm, 'expense', '2026-12-10']);
    });
  });

  it('changes the button for income and withdrawal, and offers no pot there', async () => {
    await renderPage(exampleDecember10(), '/eintragen', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Einnahme' }));
    expect(screen.getByRole('button', { name: 'Einnahme eintragen' })).toBeTruthy();
    // An income mostly comes to the account.
    expect(screen.getByRole('button', { name: 'Aufs Konto' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByRole('button', { name: 'Lebensmittel' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Abheben' }));
    expect(screen.getByRole('button', { name: 'Abhebung eintragen' })).toBeTruthy();
    expect(screen.queryByRole('group', { name: 'Bezahlt mit' })).toBeNull();
  });
});

import { setPotTile } from '../../domain/actions';

describe('a savings goal on Heute', () => {
  it('stands among the pots and shows what is saved of the target', async () => {
    await renderPage(exampleDecember10(), '/', routes);
    expect(await screen.findByRole('heading', { name: 'Töpfe und Ziele' })).toBeTruthy();
    const tile = screen.getByRole('link', { name: /Urlaub/ });
    expect(tile.className).toContain('is-goal');
    expect(tile.textContent).toMatch(/gespart von 1\.500.€/);
    expect(tile.textContent).toContain('bis Juli 2027');
    // It fills from left to right, not from below.
    const fill = tile.querySelector('.pot-tile-fill.is-across') as HTMLElement;
    expect(fill.style.width).toMatch(/^\d+(\.\d)?%$/);
    expect(fill.style.height).toBe('');
    // The reserve has no target and stays off Heute.
    expect(screen.queryByRole('link', { name: /Rücklage/ })).toBeNull();
  });

  it('can be taken off Heute like a pot', async () => {
    const h = exampleDecember10();
    const goal = h.pots.find((p) => p.kind === 'goal')!;
    await renderPage(setPotTile(h, goal.id, { pinned: false, wide: false }), '/', routes);
    await screen.findByText('Ein weiteres Sparziel steht unter „Alle Töpfe“.');
    expect(screen.queryByRole('link', { name: /Urlaub/ })).toBeNull();
  });
});
