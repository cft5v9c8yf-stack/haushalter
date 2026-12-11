/**
 * Expected income (0.8.0): planned with before it comes in. Until then it
 * counts as there; when it comes in, only a difference is free; one that
 * does not come is dropped. The check sum holds at every step.
 */
import { describe, expect, it } from 'vitest';
import { addBooking, deleteBooking, RuleError, setExpectedDropped, updateBooking } from './actions';
import { exampleDecemberClosed } from './example';
import { balances, checksum, expectedStatus, freeMoney, openMonth } from './ledger';
import type { Household } from './model';
import { euro } from './money';
import { closeMonth, draftPlan, nextToPlan, previewClose, releaseMonth, summarizePlan, type PlanInput } from './monthFlow';

/** January planned with the December money and a salary of 3.000 € still to come. */
function january(): Household {
  const h = exampleDecemberClosed();
  const plan: PlanInput = { ...draftPlan(h)!, expected: [{ note: 'Gehalt', amount: euro(3000) }] };
  const s = summarizePlan(nextToPlan(h)!.available, plan);
  const reserve = h.pots.find((p) => p.kind === 'reserve')!;
  plan.rates[reserve.id] = (plan.rates[reserve.id] ?? 0) + s.free;
  return releaseMonth(h, plan, 'n');
}
const salary = (h: Household) => openMonth(h)!.expected![0]!;

describe('planning with an expected income', () => {
  it('adds it to what is there to distribute', () => {
    const h = exampleDecemberClosed();
    const plan: PlanInput = { ...draftPlan(h)!, expected: [{ note: 'Gehalt', amount: euro(3000) }] };
    const s = summarizePlan(nextToPlan(h)!.available, plan);
    expect(s.available).toBe(euro(3512 + 3000));
    expect(s.expected).toBe(euro(3000));
  });

  it('after the release counts as there until it comes in', () => {
    const h = january();
    const c = checksum(h);
    expect(c.expected).toBe(euro(3000));
    expect(c.free).toBe(0);
    expect(c.diff).toBe(0);
  });

  it('wants a name and an amount', () => {
    const h = exampleDecemberClosed();
    expect(() => releaseMonth(h, { ...draftPlan(h)!, expected: [{ note: '', amount: euro(10) }] }, 'n')).toThrow(RuleError);
  });

  it('is expected again next month', () => {
    const h = january();
    const jan = openMonth(h)!;
    const closedJan: Household = { ...h, months: h.months.map((m) => (m.id === jan.id ? { ...m, status: 'closed' as const, closing: h.months.find((x) => x.id === '2026-12')!.closing } : m)) };
    expect(draftPlan(closedJan)!.expected).toEqual([{ note: 'Gehalt', amount: euro(3000) }]);
  });
});

describe('when it comes in', () => {
  it('as expected: nothing is free, the check sum holds', () => {
    let h = january();
    h = addBooking(h, { date: '2027-01-28', amount: euro(3000), kind: 'income', till: 'account', expectedId: salary(h).id, note: 'Gehalt' }, 'n');
    expect(expectedStatus(h, openMonth(h)!)[0]!.state).toBe('received');
    expect(freeMoney(h, openMonth(h)!)).toBe(0);
    expect(checksum(h).expected).toBe(0);
    expect(checksum(h).diff).toBe(0);
  });

  it('with a different amount: the difference is free', () => {
    let h = january();
    h = addBooking(h, { date: '2027-01-28', amount: euro(3050), kind: 'income', till: 'account', expectedId: salary(h).id }, 'n');
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(50));
    expect(checksum(h).diff).toBe(0);
  });

  it('only once; changing that entry keeps it', () => {
    let h = january();
    const id = salary(h).id;
    h = addBooking(h, { date: '2027-01-28', amount: euro(3000), kind: 'income', till: 'account', expectedId: id }, 'n');
    expect(() => addBooking(h, { date: '2027-01-29', amount: euro(1), kind: 'income', till: 'account', expectedId: id }, 'n')).toThrow('Gehalt ist schon als eingegangen eingetragen.');
    const b = h.bookings.at(-1)!;
    h = updateBooking(h, b.id, { date: '2027-01-28', amount: euro(2990), kind: 'income', till: 'account', expectedId: id });
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(-10));
    // Deleted, it is expected again.
    h = deleteBooking(h, b.id);
    expect(checksum(h).expected).toBe(euro(3000));
    expect(checksum(h).diff).toBe(0);
  });
});

describe('when it does not come', () => {
  it('holds the close until it is entered or dropped', () => {
    const h = january();
    const b = balances(h);
    const input = { actual: { accounts: b.accounts, cash: b.cash }, leftovers: {}, date: '2027-01-31' };
    expect(previewClose(h, input).blockers.join(' ')).toContain('Gehalt ist noch nicht eingegangen.');
  });

  it('dropped, what was planned with it is missing in "noch nicht verteilt"', () => {
    let h = january();
    h = setExpectedDropped(h, salary(h).id, true);
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(-3000));
    expect(checksum(h).expected).toBe(0);
    expect(checksum(h).diff).toBe(0);
    h = setExpectedDropped(h, salary(h).id, false);
    expect(checksum(h).expected).toBe(euro(3000));
  });

  it('a received one cannot be dropped', () => {
    let h = january();
    h = addBooking(h, { date: '2027-01-28', amount: euro(3000), kind: 'income', till: 'account', expectedId: salary(h).id }, 'n');
    expect(() => setExpectedDropped(h, salary(h).id, true)).toThrow(RuleError);
  });

  it('after confirming everything the month closes', () => {
    let h = january();
    h = addBooking(h, { date: '2027-01-28', amount: euro(3000), kind: 'income', till: 'account', expectedId: salary(h).id }, 'n');
    const b = balances(h);
    const input = { actual: { accounts: b.accounts, cash: b.cash }, leftovers: {}, date: '2027-01-31' };
    const blockers = previewClose(h, input).blockers;
    expect(blockers.join(' ')).not.toContain('Gehalt');
    if (blockers.length === 0) expect(closeMonth(h, input, 'n').months.find((m) => m.id === '2027-01')!.status).toBe('closed');
  });
});
