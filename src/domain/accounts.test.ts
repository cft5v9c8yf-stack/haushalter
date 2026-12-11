/**
 * Several current accounts (0.5.0): each has its balance; moving money
 * between them is no expense; the check sum holds throughout.
 */
import { describe, expect, it } from 'vitest';
import { addAccount, addBooking, confirmFixed, giveNow, RuleError, setAccountArchived, setMainAccount } from './actions';
import { makeBackup, readBackup } from './backup';
import { exampleDecember10, potId } from './example';
import { accountLabel, balances, checksum, fixedStatus, freeMoney, mainAccount, openMonth, potRest } from './ledger';
import type { Household } from './model';
import { euro } from './money';
import { closeMonth, previewClose, reconcile } from './monthFlow';
import { setupHousehold, type SetupInput } from './setup';
import { DEFAULT_ACCOUNT_ID, upgradeHousehold } from './upgrade';

const input: SetupInput = {
  today: '2026-12-10',
  giving: euro(300),
  givenThisMonth: false,
  fixed: [{ name: 'Miete', amount: euro(850), day: 15, rhythm: 'monthly', paidThisMonth: false }],
  pots: [
    { name: 'Lebensmittel', plan: euro(900), spent: euro(612) },
    { name: 'Unvorhergesehenes', plan: euro(140), spent: 0, buffer: true },
  ],
  savings: [{ name: 'Rücklage', kind: 'reserve', saved: euro(380), rate: 0 }],
  accounts: [
    { name: 'Girokonto', balance: euro(1500) },
    { name: 'Gemeinschaftskonto', balance: euro(700) },
  ],
  cash: euro(40),
};

const setup = () => setupHousehold(input, '2026-12-10T08:00:00Z');
const id = (h: Household, name: string) => h.accounts.find((a) => a.name === name)!.id;

describe('setting up with two accounts', () => {
  const h = setup();

  it('keeps each balance as entered; the first is the main account', () => {
    const b = balances(h);
    expect(b.accounts[id(h, 'Girokonto')]).toBe(euro(1500));
    expect(b.accounts[id(h, 'Gemeinschaftskonto')]).toBe(euro(700));
    expect(b.account).toBe(euro(2200));
    expect(b.total).toBe(euro(2240));
    expect(mainAccount(h)!.name).toBe('Girokonto');
  });

  it('adds up', () => {
    expect(checksum(h).diff).toBe(0);
  });

  it('calls each account by its name', () => {
    expect(accountLabel(h, id(h, 'Gemeinschaftskonto'))).toBe('Gemeinschaftskonto');
  });

  it('refuses two accounts of the same name', () => {
    expect(() =>
      setupHousehold({ ...input, accounts: [input.accounts[0]!, { name: ' girokonto ', balance: 0 }] }, 'x'),
    ).toThrow(RuleError);
  });
});

describe('one account only', () => {
  it('is just "Konto"', () => {
    const h = exampleDecember10();
    expect(accountLabel(h, mainAccount(h)!.id)).toBe('Konto');
  });
});

describe('bookings on an account', () => {
  it('an expense from the second account lowers that one and the pot', () => {
    let h = setup();
    const lm = potId(h, 'Lebensmittel');
    const before = potRest(h, openMonth(h)!, lm);
    h = addBooking(h, { date: '2026-12-11', amount: euro(80), kind: 'expense', till: 'account', accountId: id(h, 'Gemeinschaftskonto'), potId: lm }, 'n');
    expect(balances(h).accounts[id(h, 'Gemeinschaftskonto')]).toBe(euro(620));
    expect(balances(h).accounts[id(h, 'Girokonto')]).toBe(euro(1500));
    expect(potRest(h, openMonth(h)!, lm)).toBe(before - euro(80));
    expect(checksum(h).diff).toBe(0);
  });

  it('an expense on the account without naming one goes from the main account', () => {
    let h = setup();
    h = addBooking(h, { date: '2026-12-11', amount: euro(10), kind: 'expense', till: 'account', potId: potId(h, 'Lebensmittel') }, 'n');
    expect(h.bookings.at(-1)!.accountId).toBe(id(h, 'Girokonto'));
  });

  it('a withdrawal from the second account goes into the wallet', () => {
    let h = setup();
    h = addBooking(h, { date: '2026-12-11', amount: euro(50), kind: 'withdrawal', till: 'account', accountId: id(h, 'Gemeinschaftskonto') }, 'n');
    expect(balances(h).accounts[id(h, 'Gemeinschaftskonto')]).toBe(euro(650));
    expect(balances(h).cash).toBe(euro(90));
    expect(checksum(h).diff).toBe(0);
  });
});

describe('moving money between accounts', () => {
  it('changes the two accounts and nothing else', () => {
    let h = setup();
    const month = openMonth(h)!;
    const before = { total: balances(h).total, free: freeMoney(h, month), lm: potRest(h, month, potId(h, 'Lebensmittel')) };
    h = addBooking(
      h,
      { date: '2026-12-11', amount: euro(300), kind: 'transfer', till: 'account', accountId: id(h, 'Girokonto'), toAccountId: id(h, 'Gemeinschaftskonto') },
      'n',
    );
    const b = balances(h);
    expect(b.accounts[id(h, 'Girokonto')]).toBe(euro(1200));
    expect(b.accounts[id(h, 'Gemeinschaftskonto')]).toBe(euro(1000));
    expect(b.total).toBe(before.total);
    expect(freeMoney(h, openMonth(h)!)).toBe(before.free);
    expect(potRest(h, openMonth(h)!, potId(h, 'Lebensmittel'))).toBe(before.lm);
    expect(checksum(h).diff).toBe(0);
  });

  it('needs two different accounts', () => {
    const h = setup();
    const giro = id(h, 'Girokonto');
    expect(() => addBooking(h, { date: '2026-12-11', amount: euro(1), kind: 'transfer', till: 'account', accountId: giro, toAccountId: giro }, 'n')).toThrow(
      'Umbuchen geht nur zwischen zwei verschiedenen Konten.',
    );
    expect(() => addBooking(h, { date: '2026-12-11', amount: euro(1), kind: 'transfer', till: 'account', accountId: giro }, 'n')).toThrow(RuleError);
  });
});

describe('the main account', () => {
  it('pays giving and fixed costs; a fixed cost can name another account', () => {
    let h = setup();
    h = setMainAccount(h, id(h, 'Gemeinschaftskonto'));
    expect(mainAccount(h)!.name).toBe('Gemeinschaftskonto');
    h = giveNow(h, '2026-12-11', 'n');
    expect(h.bookings.at(-1)!.accountId).toBe(id(h, 'Gemeinschaftskonto'));
    const miete = fixedStatus(h, openMonth(h)!).find((s) => s.item.name === 'Miete')!;
    h = { ...h, fixedCosts: h.fixedCosts.map((f) => (f.id === miete.item.fixedCostId ? { ...f, accountId: id(h, 'Girokonto') } : f)) };
    h = confirmFixed(h, miete.item.fixedCostId, { date: '2026-12-15' }, 'n');
    expect(h.bookings.at(-1)!.accountId).toBe(id(h, 'Girokonto'));
    expect(checksum(h).diff).toBe(0);
  });
});

describe('adding an account later', () => {
  it('puts what lies on it to "noch nicht verteilt"', () => {
    let h = exampleDecember10();
    const month = openMonth(h)!;
    const free = freeMoney(h, month);
    const r = addAccount(h, { name: 'Gemeinschaftskonto', balance: euro(250) }, 'n');
    h = r.household;
    expect(balances(h).accounts[r.account.id]).toBe(euro(250));
    expect(freeMoney(h, openMonth(h)!)).toBe(free + euro(250));
    expect(checksum(h).diff).toBe(0);
    expect(accountLabel(h, mainAccount(h)!.id)).toBe('Girokonto');
  });

  it('with money on it only while a month runs; an empty one always', () => {
    const closed = { ...exampleDecember10() };
    const noMonth: Household = { ...closed, months: closed.months.map((m) => ({ ...m, status: 'closed' as const })) };
    expect(() => addAccount(noMonth, { name: 'Neu', balance: euro(1) }, 'n')).toThrow(RuleError);
    expect(addAccount(noMonth, { name: 'Neu', balance: 0 }, 'n').household.accounts).toHaveLength(2);
  });

  it('not under a name that is taken', () => {
    expect(() => addAccount(exampleDecember10(), { name: 'Girokonto', balance: 0 }, 'n')).toThrow(RuleError);
  });
});

describe('filing an account away', () => {
  it('only when it is empty and not the last one', () => {
    let h = setup();
    const gem = id(h, 'Gemeinschaftskonto');
    expect(() => setAccountArchived(h, gem, true)).toThrow(RuleError);
    h = addBooking(h, { date: '2026-12-11', amount: euro(700), kind: 'transfer', till: 'account', accountId: gem, toAccountId: id(h, 'Girokonto') }, 'n');
    h = setAccountArchived(h, gem, true);
    expect(h.accounts.find((a) => a.id === gem)!.archived).toBe(true);
    expect(() => setAccountArchived(h, id(h, 'Girokonto'), true)).toThrow(RuleError);
    expect(checksum(h).diff).toBe(0);
  });
});

describe('reconciling each account', () => {
  it('books the difference of the second account as its own adjustment', () => {
    const h = setup();
    const b = balances(h);
    const gem = id(h, 'Gemeinschaftskonto');
    const next = reconcile(h, { accounts: { ...b.accounts, [gem]: euro(690) }, cash: b.cash }, '2026-12-11', 'n');
    const adj = next.bookings.at(-1)!;
    expect(adj.adjustment).toBe(true);
    expect(adj.accountId).toBe(gem);
    expect(adj.note).toBe('Ausgleich Gemeinschaftskonto');
    expect(balances(next).accounts[gem]).toBe(euro(690));
    expect(balances(next).accounts[id(h, 'Girokonto')]).toBe(euro(1500));
    expect(checksum(next).diff).toBe(0);
  });

  it('closing keeps the actual balance of every account', () => {
    let h = giveNow(setup(), '2026-12-11', 'n');
    h = confirmFixed(h, fixedStatus(h, openMonth(h)!)[0]!.item.fixedCostId, { date: '2026-12-15' }, 'n');
    const b = balances(h);
    expect(previewClose(h, { actual: { accounts: b.accounts, cash: b.cash }, leftovers: {}, date: '2026-12-31' }).blockers).toEqual([]);
    const closed = closeMonth(h, { actual: { accounts: b.accounts, cash: b.cash }, leftovers: {}, date: '2026-12-31' }, 'n');
    expect(closed.months.find((m) => m.id === '2026-12')!.closing!.actual.accounts).toEqual(b.accounts);
  });
});

describe('data from before 0.5.0', () => {
  /** The household as 0.4 stored it: one account, its opening in the settings. */
  function legacy(): Household {
    const h = exampleDecember10();
    const main = mainAccount(h)!;
    const strip = <T extends { accountId?: string }>(x: T): T => {
      const { accountId: _, ...rest } = x;
      return rest as T;
    };
    return {
      ...h,
      accounts: undefined,
      settings: { ...h.settings, opening: { account: main.opening, cash: h.settings.opening.cash } },
      bookings: h.bookings.map(strip),
      fixedCosts: h.fixedCosts.map(strip),
      months: h.months.map((m) =>
        m.closing ? { ...m, closing: { ...m.closing, actual: { account: m.closing.actual.accounts[main.id]!, cash: m.closing.actual.cash } } } : m,
      ),
    } as unknown as Household;
  }

  it('becomes one account "Girokonto" with the same balances', () => {
    const original = exampleDecember10();
    const { household: h, changed } = upgradeHousehold(legacy());
    expect(changed).toBe(true);
    expect(h.accounts).toHaveLength(1);
    expect(h.accounts[0]!.id).toBe(DEFAULT_ACCOUNT_ID);
    expect(h.accounts[0]!.name).toBe('Girokonto');
    expect(h.settings.opening).toEqual({ cash: original.settings.opening.cash });
    expect(balances(h).account).toBe(balances(original).account);
    expect(balances(h).cash).toBe(balances(original).cash);
    expect(h.bookings.filter((b) => b.till === 'account').every((b) => b.accountId === DEFAULT_ACCOUNT_ID)).toBe(true);
    const closed = h.months.find((m) => m.closing)!;
    expect(closed.closing!.actual.accounts[DEFAULT_ACCOUNT_ID]).toBeTypeOf('number');
    expect(checksum(h).diff).toBe(0);
  });

  it('upgrading twice changes nothing more', () => {
    const once = upgradeHousehold(legacy()).household;
    const twice = upgradeHousehold(once);
    expect(twice.changed).toBe(false);
    expect(twice.household).toBe(once);
  });

  it('a backup of version 1 loads', () => {
    const text = JSON.stringify({ ...makeBackup(legacy(), '2026-12-10T10:00:00Z', '0.4.2'), version: 1 });
    const h = readBackup(text);
    expect(h.accounts[0]!.name).toBe('Girokonto');
    expect(balances(h).total).toBe(balances(exampleDecember10()).total);
  });

  it('a fresh household before setup stays without account', () => {
    const fresh = upgradeHousehold({ ...exampleDecember10(), accounts: [], settings: { ...exampleDecember10().settings, setupDone: false } });
    expect(fresh.household.accounts).toEqual([]);
  });
});
