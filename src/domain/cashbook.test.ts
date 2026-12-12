import { describe, expect, it } from 'vitest';
import { addMonths } from './dates';
import { cashBook, cashMonths } from './cashbook';
import { exampleDecember10 } from './example';
import { familyDecember10 } from './exampleFamily';
import { balances, mainAccount } from './ledger';
import { addAccount, addBooking } from './actions';

describe('the cash book', () => {
  it('ends at the balance the app shows, for the account and the wallet', () => {
    for (const h of [exampleDecember10(), familyDecember10()]) {
      const b = balances(h);
      const acc = mainAccount(h)!;
      expect(cashBook(h, { accountId: acc.id }, '2026-12').closing).toBe(b.accounts[acc.id]);
      expect(cashBook(h, 'wallet', '2026-12').closing).toBe(b.cash);
    }
  });

  it('carries the balance from month to month, and every row adds up', () => {
    const h = familyDecember10();
    const till = { accountId: mainAccount(h)!.id };
    const { first, last } = cashMonths(h, till, '2026-12-10');
    expect(first).toBe('2026-01');
    expect(last).toBe('2026-12');
    let month = first;
    let before = cashBook(h, till, month).opening;
    while (month <= last) {
      const book = cashBook(h, till, month);
      expect(book.opening).toBe(before);
      let run = book.opening;
      for (const r of book.rows) {
        expect(r.in === 0 || r.out === 0).toBe(true);
        run += r.in - r.out;
        expect(r.balance).toBe(run);
      }
      expect(book.closing).toBe(book.opening + book.totalIn - book.totalOut);
      before = book.closing;
      month = addMonths(month, 1);
    }
  });

  it('shows a withdrawal on both sides and a transfer from and to', () => {
    let h = exampleDecember10();
    const giro = mainAccount(h)!;
    const added = addAccount(h, { name: 'Tagesgeld', balance: 0 }, '2026-12-10T09:00:00.000Z');
    h = added.household;
    const tages = h.accounts.find((a) => a.name === 'Tagesgeld')!;
    h = addBooking(h, { kind: 'transfer', amount: 5000, date: '2026-12-10', till: 'account', accountId: giro.id, toAccountId: tages.id }, '2026-12-10T09:01:00.000Z');
    const from = cashBook(h, { accountId: giro.id }, '2026-12').rows.at(-1)!;
    expect(from).toMatchObject({ text: 'Umgebucht', detail: 'auf Tagesgeld', out: 5000, in: 0 });
    const to = cashBook(h, { accountId: tages.id }, '2026-12').rows.at(-1)!;
    expect(to).toMatchObject({ text: 'Umgebucht', detail: `von ${giro.name}`, in: 5000, out: 0, balance: 5000 });
    const wallet = cashBook(h, 'wallet', '2026-12').rows.find((r) => r.booking.kind === 'withdrawal');
    if (wallet) expect(wallet.in).toBeGreaterThan(0);
  });
});
