import { describe, expect, it } from 'vitest';
import { exampleDecember10, exampleDecemberClosed, exampleJanuary, potId } from './example';
import { balances, checksum, potRest } from './ledger';
import { formatEuroWhole } from './money';
import { reconcile } from './monthFlow';
import { givingCsv, givingYears, review, reviewMonths } from './review';

describe('Rückblick', () => {
  it('counts only closed months', () => {
    const h = exampleJanuary();
    expect(reviewMonths(h, '3').map((m) => m.id)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(reviewMonths(h, '6').map((m) => m.id)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(reviewMonths(h, 'year').map((m) => m.id)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(reviewMonths(exampleDecember10(), '3').map((m) => m.id)).toEqual(['2026-10', '2026-11']);
  });

  it('gives the averages of the concept and marks the month over the plan', () => {
    const h = exampleDecemberClosed();
    const r = review(h, '3');
    expect(r.rows.map((row) => row.pot.name)).toEqual(['Lebensmittel', 'Tanken', 'Haushalt', 'Unvorhergesehenes']);
    expect(r.rows.map((row) => formatEuroWhole(row.average))).toEqual(['888 €', '254 €', '115 €', '37 €'].map((x) => x.replace(' ', '\u00a0')));
    // November: Lebensmittel 915 € with 900 € in the pot (15 € over the plan).
    const lm = r.rows[0]!;
    expect(lm.cells.map((c) => c.over)).toEqual([false, true, false]);
    expect(r.totals.map((t) => t.spent)).toEqual(r.months.map((_, i) => r.rows.reduce((a, row) => a + row.cells[i]!.spent, 0)));
  });
});

describe('Gegeben im Jahr', () => {
  it('lists the giving of the year for the tax return', () => {
    const h = exampleJanuary();
    expect(givingYears(h)).toEqual([2027, 2026]);
    const csv = givingCsv(h, 2026);
    expect(csv.split('\r\n')).toEqual([
      'Datum;Betrag;Vermerk',
      '01.10.2026;300,00 €;Spende',
      '01.11.2026;300,00 €;Spende',
      '01.12.2026;300,00 €;Spende',
      'Zusammen;900,00 €;',
      '',
    ]);
  });
});

describe('Abgleichen im Monat', () => {
  it('books a difference in the wallet under Unvorhergesehenes; the check sum still holds', () => {
    const h = exampleDecember10();
    const before = balances(h);
    const next = reconcile(h, { accounts: before.accounts, cash: before.cash - 240 }, '2026-12-10', 'now');
    expect(balances(next).cash).toBe(before.cash - 240);
    const month = next.months.find((m) => m.status === 'open')!;
    expect(potRest(next, month, potId(next, 'Unvorhergesehenes'))).toBe(14000 - 240);
    expect(checksum(next).diff).toBe(0);
    expect(reconcile(h, { accounts: before.accounts, cash: before.cash }, '2026-12-10', 'now')).toBe(h);
  });
});
