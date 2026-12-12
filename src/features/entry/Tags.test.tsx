// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadHousehold } from '../../data/db';
import { exampleDecember10 } from '../../domain/example';
import { renderPage } from '../../test/render';
import { EvaluationPage, EvaluationsPage } from '../more/EvaluationPage';
import { EntryPage } from './EntryPage';

const routes = [
  { path: '/', element: <p>Heute</p> },
  { path: '/eintragen', element: <EntryPage /> },
  { path: '/mehr/auswertungen', element: <EvaluationsPage /> },
  { path: '/mehr/auswertungen/:id', element: <EvaluationPage /> },
];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-10T10:00:00'));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Tags beim Eintragen', () => {
  it('are offered from before, taken with a tap, and what is still typed counts too', async () => {
    const start = exampleDecember10();
    const { db } = await renderPage(start, '/eintragen', routes);
    fireEvent.change(await screen.findByLabelText('Betrag'), { target: { value: '18' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lebensmittel' }));
    const field = screen.getByLabelText('Wofür (freiwillig)');
    fireEvent.change(field, { target: { value: 'al' } });
    fireEvent.click(within(screen.getByRole('group', { name: 'Schon verwendet' })).getByRole('button', { name: 'Aldi' }));
    expect(screen.getByRole('button', { name: 'Aldi entfernen' })).toBeTruthy();
    fireEvent.change(field, { target: { value: 'Brot' } });
    fireEvent.click(screen.getByRole('button', { name: 'In „Lebensmittel“ eintragen' }));
    await waitFor(async () => {
      const h = await loadHousehold(db);
      const known = new Set(start.bookings.map((x) => x.id));
      const b = h!.bookings.filter((x) => !known.has(x.id));
      expect(b.map((x) => x.tags)).toEqual([['Aldi', 'Brot']]);
    });
  });

  it('a comma closes a tag, and a tag is taken off again', async () => {
    await renderPage(exampleDecember10(), '/eintragen', routes);
    const field = await screen.findByLabelText('Wofür (freiwillig)');
    fireEvent.change(field, { target: { value: 'Geburtstag,' } });
    fireEvent.click(screen.getByRole('button', { name: 'Geburtstag entfernen' }));
    expect(screen.queryByRole('button', { name: 'Geburtstag entfernen' })).toBeNull();
  });
});

describe('Auswertungen', () => {
  it('add up a tag, show the result first, and are saved under a name', async () => {
    const { db } = await renderPage(exampleDecember10(), '/mehr/auswertungen', routes);
    fireEvent.click(await screen.findByRole('link', { name: 'Neue Auswertung' }));
    expect(await screen.findByText('Wähle einen oder mehrere Tags.')).toBeTruthy();
    fireEvent.click(within(screen.getByRole('group', { name: 'Schon verwendet' })).getByRole('button', { name: 'Aldi' }));
    const result = screen.getByRole('region', { name: 'Ergebnis' });
    expect(within(result).getByText('399,10 €')).toBeTruthy();
    expect(within(result).getByText('Dezember 2026')).toBeTruthy();
    expect(within(screen.getByRole('region', { name: 'Einträge der Auswertung' })).getByText('Aldi · Großeinkauf')).toBeTruthy();
    // Over three months: month by month, in the same card.
    fireEvent.change(screen.getByLabelText('Zeitraum'), { target: { value: 'last3' } });
    const chart = screen.getByRole('group', { name: 'Verlauf über die Monate' });
    expect(within(chart).getByRole('button', { name: /Oktober 2026: 0,00.€/ })).toBeTruthy();
    // A tap on a month says its amount above the chart.
    fireEvent.click(within(chart).getByRole('button', { name: /Dezember 2026: 399,10.€/ }));
    expect(screen.getByText(/im Dezember 2026/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Auswertung speichern' }));
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Aldi');
    fireEvent.click(screen.getByRole('button', { name: 'Unter diesem Namen speichern' }));
    await waitFor(async () => {
      const h = await loadHousehold(db);
      expect(h!.settings.evaluations).toMatchObject([{ name: 'Aldi', tags: ['Aldi'], period: { kind: 'last3' } }]);
    });
    // Saved, it opens with its result; what it counts stands in one line.
    expect(await screen.findByText('Aldi · Letzte 3 Monate')).toBeTruthy();
    expect(screen.queryByLabelText('Zeitraum')).toBeNull();
    expect(screen.getByRole('button', { name: 'Ändern' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Auswertung löschen' })).toBeTruthy();
  });
});
