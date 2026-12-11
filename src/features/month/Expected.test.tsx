// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../../data/db';
import { exampleDecemberClosed } from '../../domain/example';
import { checksum, freeMoney, openMonth } from '../../domain/ledger';
import { euro } from '../../domain/money';
import { draftPlan, nextToPlan, releaseMonth, summarizePlan, type PlanInput } from '../../domain/monthFlow';
import { renderPage } from '../../test/render';
import { EntryPage } from '../entry/EntryPage';
import { TodayPage } from '../today/TodayPage';
import { PlanPage } from './PlanPage';

const routes = [
  { path: '/', element: <TodayPage /> },
  { path: '/eintragen', element: <EntryPage /> },
  { path: '/monat/planen', element: <PlanPage /> },
];

function january() {
  const h = exampleDecemberClosed();
  const plan: PlanInput = { ...draftPlan(h)!, expected: [{ note: 'Gehalt', amount: euro(3000) }] };
  const s = summarizePlan(nextToPlan(h)!.available, plan);
  const reserve = h.pots.find((p) => p.kind === 'reserve')!;
  plan.rates[reserve.id] = (plan.rates[reserve.id] ?? 0) + s.free;
  return releaseMonth(h, plan, 'n');
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Erwartete Einnahme', () => {
  it('is planned with in "Was anvertraut ist"', async () => {
    vi.setSystemTime(new Date('2027-01-01T08:00:00'));
    await renderPage(exampleDecemberClosed(), '/monat/planen', routes);
    fireEvent.click(await screen.findByRole('button', { name: 'Mit der Planung beginnen' }));
    fireEvent.click(screen.getByRole('button', { name: 'Weiter' }));
    fireEvent.click(screen.getByRole('button', { name: 'Erwartete Einnahme ergänzen' }));
    fireEvent.change(screen.getByLabelText('Erwartete Einnahme 1: Name'), { target: { value: 'Gehalt' } });
    fireEvent.change(screen.getByLabelText('Erwartete Einnahme 1: Betrag'), { target: { value: '3000' } });
    expect(screen.getByText(/^6\.512,00.€$/, { selector: '.big-sum' })).toBeTruthy();
  });

  it('is entered from Heute when it comes in; only a difference is free', async () => {
    vi.setSystemTime(new Date('2027-01-28T08:00:00'));
    const { db } = await renderPage(january(), '/', routes);
    fireEvent.click(await screen.findByRole('link', { name: /Erwartet: Gehalt/ }));
    expect(await screen.findByRole('heading', { name: 'Eintragen' })).toBeTruthy();
    expect((screen.getByRole('button', { name: /^Gehalt · 3\.000,00.€$/ }) as HTMLButtonElement).getAttribute('aria-pressed')).toBe('true');
    fireEvent.change(screen.getByLabelText('Betrag'), { target: { value: '3050' } });
    expect(screen.getByText(/die 50,00 € mehr bleiben bis zum Abschluss unverteilt/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Einnahme eintragen' }));
    await waitFor(async () => {
      const h = (await loadHousehold(db))!;
      expect(h.bookings.some((b) => b.kind === 'income' && b.expectedId)).toBe(true);
      expect(freeMoney(h, openMonth(h)!)).toBe(euro(50));
      expect(checksum(h).diff).toBe(0);
    });
  });
});
