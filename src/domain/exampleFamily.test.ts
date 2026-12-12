import { describe, expect, it } from 'vitest';
import { evaluate } from './evaluation';
import { familyDecember10, familyDecemberClosed } from './exampleFamily';
import { checksum, closedMonths, openMonth } from './ledger';
import { nextToPlan } from './monthFlow';
import { euro } from './money';

describe('the family of the preview', () => {
  it('lives a year with the real rules: January to November closed, December under way', () => {
    const h = familyDecember10();
    expect(closedMonths(h).map((m) => m.id)).toEqual(Array.from({ length: 11 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`));
    expect(openMonth(h)!.id).toBe('2026-12');
    expect(checksum(h).diff).toBe(0);
    // A salary and Kindergeld for four children every month.
    const incomes = h.bookings.filter((b) => b.kind === 'income');
    expect(incomes.filter((b) => b.note === 'Kindergeld').every((b) => b.amount === euro(4 * 259))).toBe(true);
    expect(incomes.filter((b) => b.note === 'Gehalt')).toHaveLength(11);
  });

  it('comes with tags and saved evaluations over the year', () => {
    const h = familyDecember10();
    const aldi = h.settings.evaluations!.find((e) => e.name === 'Aldi im Jahr')!;
    const r = evaluate(h, aldi, '2026-12-10');
    expect(r.months).toHaveLength(12);
    expect(r.months.every((m) => m.spent > 0)).toBe(true);
  });

  it('closes December too, ready to plan January', () => {
    const h = familyDecemberClosed();
    expect(closedMonths(h)).toHaveLength(12);
    expect(nextToPlan(h)!.month).toBe('2027-01');
  });
});
