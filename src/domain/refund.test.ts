/**
 * Refunds (0.9.0): money that comes back for something bought goes into the
 * till and back into the pot it was spent from, not into "noch nicht
 * verteilt". The check sum holds.
 */
import { describe, expect, it } from 'vitest';
import { addBooking, RuleError, updateBooking } from './actions';
import { makeBackup, readBackup } from './backup';
import { exampleDecember10 } from './example';
import { balances, checksum, freeMoney, mainAccount, openMonth, potRest, potSpent, savingsBalance } from './ledger';
import type { Household } from './model';
import { euro } from './money';

const pot = (h: Household, name: string) => h.pots.find((p) => p.name === name)!;
const refund = (h: Household, potName: string, amount: number, till: 'account' | 'cash' = 'account') =>
  addBooking(
    h,
    { date: '2026-12-10', amount: euro(amount), kind: 'refund', till, accountId: till === 'account' ? mainAccount(h)!.id : undefined, potId: pot(h, potName).id, tags: ['Rückgabe'] },
    'n',
  );

describe('refund', () => {
  it('goes back into the running pot and the till, not into "noch nicht verteilt"', () => {
    const h = exampleDecember10();
    const month = openMonth(h)!;
    const haushalt = pot(h, 'Haushalt');
    const after = refund(h, 'Haushalt', 25);
    expect(potRest(after, month, haushalt.id)).toBe(potRest(h, month, haushalt.id) + euro(25));
    expect(potSpent(after, month.id, haushalt.id)).toBe(potSpent(h, month.id, haushalt.id) - euro(25));
    expect(balances(after).accounts[mainAccount(h)!.id]).toBe(balances(h).accounts[mainAccount(h)!.id]! + euro(25));
    expect(freeMoney(after, openMonth(after)!)).toBe(freeMoney(h, month));
    expect(checksum(after).diff).toBe(0);
  });

  it('goes back into a savings goal', () => {
    const h = exampleDecember10();
    const goal = h.pots.find((p) => p.kind === 'goal')!;
    const after = refund(h, goal.name, 40, 'cash');
    expect(savingsBalance(after, goal.id)).toBe(savingsBalance(h, goal.id) + euro(40));
    expect(balances(after).cash).toBe(balances(h).cash + euro(40));
    expect(checksum(after).diff).toBe(0);
  });

  it('needs a pot', () => {
    const h = exampleDecember10();
    expect(() => addBooking(h, { date: '2026-12-10', amount: euro(5), kind: 'refund', till: 'cash' }, 'n')).toThrow(RuleError);
  });

  it('can be changed into an ordinary income', () => {
    const h = refund(exampleDecember10(), 'Haushalt', 25);
    const b = h.bookings.at(-1)!;
    const changed = updateBooking(h, b.id, { date: b.date, amount: b.amount, kind: 'income', till: 'account', accountId: b.accountId });
    expect(changed.bookings.at(-1)!.potId).toBeUndefined();
    expect(freeMoney(changed, openMonth(changed)!)).toBe(freeMoney(h, openMonth(h)!) + euro(25));
    expect(checksum(changed).diff).toBe(0);
  });

  it('survives a backup', () => {
    const h = refund(exampleDecember10(), 'Haushalt', 25);
    const back = readBackup(JSON.stringify(makeBackup(h, 'n', 'test')));
    expect(back.bookings.at(-1)).toMatchObject({ kind: 'refund', amount: euro(25) });
  });
});
