import { describe, expect, it } from 'vitest';
import {
  addBooking,
  addFixedToOpenMonth,
  addPot,
  confirmFixed,
  deleteBooking,
  giveNow,
  movePot,
  putAside,
  RuleError,
  setFixedDropped,
  setPotArchived,
  setPotPlan,
  takeBack,
  unconfirmFixed,
  updateBooking,
  addFixedCost,
} from './actions';
import { exampleDecember10, exampleDecemberClosed, potId } from './example';
import { checksum, fixedStatus, freeMoney, monthlyPots, openFixedTotal, openMonth, potRest, savingsBalance } from './ledger';
import { euro } from './money';
import { previewClose } from './monthFlow';
import { setupHousehold } from './setup';

const NOW = '2026-12-10T15:00:00Z';

describe('bookings', () => {
  it('an expense lowers the pot and the till, and it still adds up', () => {
    const h0 = exampleDecember10();
    const h = addBooking(h0, { date: '2026-12-10', amount: euro(23.8), kind: 'expense', till: 'cash', potId: potId(h0, 'Lebensmittel') }, NOW);
    expect(potRest(h, openMonth(h)!, potId(h, 'Lebensmittel'))).toBe(euro(288 - 23.8));
    expect(checksum(h).diff).toBe(0);
  });

  it('an income is free money until it is distributed', () => {
    const h0 = exampleDecember10();
    const h = addBooking(h0, { date: '2026-12-10', amount: euro(50), kind: 'income', till: 'cash', potId: potId(h0, 'Lebensmittel') }, NOW);
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(50));
    expect(h.bookings.at(-1)!.potId).toBeUndefined();
    expect(checksum(h).diff).toBe(0);
  });

  it('needs a pot for an expense and a positive amount', () => {
    const h = exampleDecember10();
    expect(() => addBooking(h, { date: '2026-12-10', amount: 100, kind: 'expense', till: 'cash' }, NOW)).toThrow(RuleError);
    expect(() => addBooking(h, { date: '2026-12-10', amount: 0, kind: 'income', till: 'cash' }, NOW)).toThrow(RuleError);
    expect(() => addBooking(h, { date: '2026-12-10', amount: 1.5, kind: 'income', till: 'cash' }, NOW)).toThrow();
  });

  it('can be changed and deleted in the open month only', () => {
    const h0 = exampleDecember10();
    const h1 = addBooking(h0, { date: '2026-12-10', amount: 1000, kind: 'expense', till: 'cash', potId: potId(h0, 'Haushalt') }, NOW);
    const id = h1.bookings.at(-1)!.id;
    const h2 = updateBooking(h1, id, { date: '2026-12-09', amount: 2000, kind: 'expense', till: 'account', potId: potId(h0, 'Tanken'), tags: [' Öl '] });
    const b = h2.bookings.find((x) => x.id === id)!;
    expect([b.amount, b.till, b.potId, b.tags]).toEqual([2000, 'account', potId(h0, 'Tanken'), ['Öl']]);
    expect(deleteBooking(h2, id).bookings).toHaveLength(h0.bookings.length);
    const closed = exampleDecemberClosed();
    const old = closed.bookings.find((x) => x.month === '2026-12' && x.potId)!;
    expect(() => deleteBooking(closed, old.id)).toThrow('abgeschlossen');
  });
});

describe('fixed costs of the month', () => {
  it('leave the account only when confirmed', () => {
    const h0 = exampleDecember10();
    const month = openMonth(h0)!;
    const item = fixedStatus(h0, month).find((s) => s.state === 'open')!;
    const h = confirmFixed(h0, item.item.fixedCostId, { date: '2026-12-15' }, NOW);
    expect(openFixedTotal(h, openMonth(h)!)).toBe(euro(60));
    expect(checksum(h).diff).toBe(0);
    expect(() => confirmFixed(h, item.item.fixedCostId, { date: '2026-12-15' }, NOW)).toThrow('schon');
    expect(openFixedTotal(unconfirmFixed(h, item.item.fixedCostId), month)).toBe(euro(100));
  });

  it('a cheaper debit leaves the difference free', () => {
    const h0 = exampleDecember10();
    const item = fixedStatus(h0, openMonth(h0)!).find((s) => s.state === 'open')!;
    const h = confirmFixed(h0, item.item.fixedCostId, { date: '2026-12-15', amount: euro(35) }, NOW);
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(5));
    expect(checksum(h).diff).toBe(0);
  });

  it('one that does not fall due frees its money', () => {
    const h0 = exampleDecember10();
    const item = fixedStatus(h0, openMonth(h0)!).find((s) => s.state === 'open')!;
    const h = setFixedDropped(h0, item.item.fixedCostId, true);
    expect(freeMoney(h, openMonth(h)!)).toBe(item.item.amount);
    expect(checksum(h).diff).toBe(0);
    expect(previewClose(h, { actual: { accounts: {}, cash: 0 }, leftovers: {}, date: '2026-12-31' }).blockers).toHaveLength(1);
  });

  it('a new one can be put into the open month, paid from what is not distributed', () => {
    const h0 = exampleDecember10();
    const { household, fixedCost } = addFixedCost(h0, { name: 'Zeitung', amount: euro(20), day: 20, rhythm: 'monthly' }, NOW);
    const h = addFixedToOpenMonth(household, fixedCost.id);
    expect(openFixedTotal(h, openMonth(h)!)).toBe(euro(120));
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(-20));
    expect(checksum(h).diff).toBe(0);
  });
});

describe('plan, giving and savings in the open month', () => {
  it('a changed plan is paid from (or given back to) what is not distributed', () => {
    const h0 = exampleDecember10();
    const h = setPotPlan(h0, potId(h0, 'Tanken'), euro(300));
    expect(potRest(h, openMonth(h)!, potId(h, 'Tanken'))).toBe(euro(136));
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(-20));
    expect(checksum(h).diff).toBe(0);
  });

  it('the giving can be given later where it was not given at the start', () => {
    const h0 = setupHousehold(
      { today: '2026-12-10', giving: euro(300), givenThisMonth: false, fixed: [], pots: [{ name: 'A', plan: 0, spent: 0 }], savings: [], accounts: [{ name: 'Girokonto', balance: euro(500) }], cash: 0 },
      NOW,
    );
    expect(checksum(h0).openGiving).toBe(euro(300));
    const h = giveNow(h0, '2026-12-10', NOW);
    expect(checksum(h).openGiving).toBe(0);
    expect(checksum(h).diff).toBe(0);
    expect(() => giveNow(h, '2026-12-10', NOW)).toThrow('schon');
  });

  it('money is put aside from a pot or from free money, and taken back', () => {
    const h0 = exampleDecember10();
    const urlaub = potId(h0, 'Urlaub');
    const h1 = putAside(h0, { potId: urlaub, amount: euro(50), from: potId(h0, 'Haushalt'), date: '2026-12-10' }, NOW);
    expect(savingsBalance(h1, urlaub)).toBe(euro(650));
    expect(potRest(h1, openMonth(h1)!, potId(h1, 'Haushalt'))).toBe(euro(53));
    expect(checksum(h1).diff).toBe(0);
    expect(() => putAside(h1, { potId: urlaub, amount: euro(1), from: 'free', date: '2026-12-10' }, NOW)).toThrow('frei');
    const h2 = takeBack(h1, { potId: urlaub, amount: euro(100), date: '2026-12-10' }, NOW);
    expect(freeMoney(h2, openMonth(h2)!)).toBe(euro(100));
    expect(checksum(h2).diff).toBe(0);
    const h3 = putAside(h2, { potId: potId(h2, 'Rücklage'), amount: euro(100), from: 'free', date: '2026-12-10' }, NOW);
    expect(savingsBalance(h3, potId(h3, 'Rücklage'))).toBe(euro(480));
    expect(checksum(h3).diff).toBe(0);
  });
});

describe('pots', () => {
  it('are added, ordered and archived', () => {
    const h0 = exampleDecember10();
    const { household, pot } = addPot(h0, { name: ' Kleidung ', kind: 'monthly' }, NOW);
    expect(pot.name).toBe('Kleidung');
    expect(monthlyPots(household).at(-1)!.name).toBe('Kleidung');
    const moved = movePot(household, pot.id, -1);
    expect(monthlyPots(moved).map((p) => p.name)).toEqual(['Lebensmittel', 'Tanken', 'Haushalt', 'Kleidung', 'Unvorhergesehenes']);
    expect(monthlyPots(setPotArchived(moved, pot.id, true)).map((p) => p.name)).not.toContain('Kleidung');
    expect(() => addPot(h0, { name: 'Zweite Rücklage', kind: 'reserve' }, NOW)).toThrow('schon');
    expect(() => setPotArchived(h0, potId(h0, 'Urlaub'), true)).toThrow();
  });
});
