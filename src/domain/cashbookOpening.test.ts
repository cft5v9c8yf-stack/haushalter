import { describe, expect, it } from 'vitest';
import { addAccount, addBooking, RuleError } from './actions';
import { cashBook, cashMonths } from './cashbook';
import { balances, mainAccount } from './ledger';
import { euro } from './money';
import type { Household } from './model';
import { setupHousehold } from './setup';
import { upgradeHousehold } from './upgrade';

/** Set up on 12 December: giving and rent already gone, 40 € spent on food, 2.000 € on the account, 80 € in cash. */
function midMonth(): Household {
  return setupHousehold(
    {
      today: '2026-12-12',
      giving: euro(300),
      givenThisMonth: true,
      fixed: [{ name: 'Miete', amount: euro(950), day: 3, rhythm: 'monthly', paidThisMonth: true }],
      pots: [{ name: 'Lebensmittel', plan: euro(600), spent: euro(40) }],
      savings: [],
      accounts: [{ name: 'Girokonto', balance: euro(2000) }],
      cash: euro(80),
    },
    '2026-12-12T09:00:00.000Z',
  );
}

describe('the cash book opens on the day of the setup', () => {
  it('with the balance entered, and nothing from before as a row', () => {
    const h = midMonth();
    const giro = { accountId: mainAccount(h)!.id };
    const book = cashBook(h, giro, '2026-12');
    expect(book).toMatchObject({ opening: euro(2000), openingDate: '2026-12-12', openingKind: 'setup', rows: [], closing: euro(2000) });
    expect(cashBook(h, 'wallet', '2026-12')).toMatchObject({ opening: euro(80), openingDate: '2026-12-12', rows: [] });
    expect(cashMonths(h, giro, '2026-12-20')).toEqual({ first: '2026-12', last: '2026-12' });
    // The setup still books what went out before it, for the pots and the month.
    expect(h.bookings.filter((b) => b.setup)).toHaveLength(3);
  });

  it('adds up to the balance the app shows, entry by entry, and into the next month', () => {
    let h = midMonth();
    const acc = mainAccount(h)!.id;
    h = addBooking(h, { date: '2026-12-14', amount: euro(55), kind: 'expense', till: 'account', potId: h.pots[0]!.id }, '2026-12-14T10:00:00.000Z');
    h = addBooking(h, { date: '2026-12-15', amount: euro(100), kind: 'withdrawal', till: 'account' }, '2026-12-15T10:00:00.000Z');
    const giro = cashBook(h, { accountId: acc }, '2026-12');
    expect(giro.rows.map((r) => r.balance)).toEqual([euro(1945), euro(1845)]);
    expect(giro.closing).toBe(balances(h).accounts[acc]);
    expect(cashBook(h, 'wallet', '2026-12').closing).toBe(balances(h).cash);
    const jan = cashBook(h, { accountId: acc }, '2027-01');
    expect(jan).toMatchObject({ opening: giro.closing, openingDate: '2027-01-01', openingKind: 'month' });
  });

  it('takes no entry dated before the setup', () => {
    const h = midMonth();
    const before = { date: '2026-12-05', amount: euro(20), kind: 'expense' as const, till: 'account' as const, potId: h.pots[0]!.id };
    expect(() => addBooking(h, before, 'n')).toThrow(RuleError);
    expect(() => addBooking(h, before, 'n')).toThrow('Vor dem 12. Dezember trägst du nichts ein.');
    expect(() => addBooking(h, { ...before, date: '2026-12-12' }, 'n')).not.toThrow();
  });

  it('opens a later account on the day it was added', () => {
    const { household: h, account } = addAccount(midMonth(), { name: 'Tagesgeld', balance: euro(500), date: '2026-12-20' }, '2026-12-20T08:00:00.000Z');
    expect(cashBook(h, { accountId: account.id }, '2026-12')).toMatchObject({ opening: euro(500), openingDate: '2026-12-20', openingKind: 'account', rows: [] });
    const transfer = { date: '2026-12-18', amount: euro(50), kind: 'transfer' as const, till: 'account' as const, toAccountId: account.id };
    expect(() => addBooking(h, transfer, 'n')).toThrow('Tagesgeld führst du erst seit dem 20. Dezember.');
  });

  it('is brought up to date for data from before 0.15.6', () => {
    const fresh = midMonth();
    const old: Household = {
      ...fresh,
      settings: { ...fresh.settings, openedOn: undefined },
      accounts: fresh.accounts.map(({ openedOn: _, ...a }) => a),
      bookings: fresh.bookings.map(({ setup: _, ...b }) => b),
    };
    delete old.settings.openedOn;
    const { household, changed } = upgradeHousehold(old);
    expect(changed).toBe(true);
    // (The older tags step turns the note of the setup booking into its tag either way.)
    expect(household).toEqual(upgradeHousehold(fresh).household);
    expect(upgradeHousehold(household).changed).toBe(false);
  });
});
