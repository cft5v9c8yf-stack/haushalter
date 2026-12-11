/**
 * The rules of the concept with its own numbers. Every one of them must hold;
 * the household is played through with the real functions (example.ts).
 */
import { describe, expect, it } from 'vitest';
import { addBooking } from './actions';
import {
  exampleDecember10,
  exampleDecemberClosed,
  exampleDecemberEnd,
  exampleJanuary,
  exampleNovember,
  potId,
} from './example';
import {
  averages,
  balances,
  checksum,
  fixedStatus,
  freeMoney,
  mainAccount,
  openFixedTotal,
  openMonth,
  perWeek,
  potRest,
  restsTotal,
  savedTotal,
  savingsBalance,
} from './ledger';
import { euro, formatEuro, formatEuroWhole } from './money';
import { draftPlan, neededRate, nextToPlan, previewClose, summarizePlan } from './monthFlow';

const POTS = ['Lebensmittel', 'Tanken', 'Haushalt', 'Unvorhergesehenes'] as const;

describe('December, as it stands on 10 December', () => {
  const h = exampleDecember10();
  const month = openMonth(h)!;

  it('has the plan of the concept', () => {
    expect(month.id).toBe('2026-12');
    expect(month.giving).toBe(euro(300));
    expect(month.fixed.reduce((a, f) => a + f.amount, 0)).toBe(euro(1250));
    expect(POTS.map((p) => month.plans[potId(h, p)])).toEqual([euro(900), euro(280), euro(150), euro(140)]);
    expect(month.rates[potId(h, 'Urlaub')]).toBe(euro(150));
  });

  it('shows the rests 288 / 116 / 103 / 140, together 647', () => {
    expect(POTS.map((p) => potRest(h, month, potId(h, p)))).toEqual([euro(288), euro(116), euro(103), euro(140)]);
    expect(restsTotal(h, month)).toBe(euro(647));
  });

  it('has 1.680,60 € on the account and 46,40 € in the wallet', () => {
    const b = balances(h);
    expect(formatEuro(b.account)).toBe('1.680,60 €');
    expect(formatEuro(b.cash)).toBe('46,40 €');
  });

  it('has 980 € put aside and 100 € of fixed costs still open', () => {
    expect(savedTotal(h)).toBe(euro(980));
    expect(savingsBalance(h, potId(h, 'Urlaub'))).toBe(euro(600));
    expect(savingsBalance(h, potId(h, 'Rücklage'))).toBe(euro(380));
    expect(openFixedTotal(h, month)).toBe(euro(100));
    const open = fixedStatus(h, month).filter((s) => s.state === 'open');
    expect(open.map((s) => s.item.name)).toEqual(['Vereine und Abos', 'Bausparvertrag']);
    expect(open.every((s) => s.item.day === 15)).toBe(true);
  });

  it('adds up: account + wallet = put aside + rests + open fixed costs', () => {
    const c = checksum(h);
    expect(c.holdings).toBe(euro(1727));
    expect(c.saved + c.rests + c.openFixed).toBe(euro(1727));
    expect(c.free).toBe(0);
    expect(c.openGiving).toBe(0);
    expect(c.diff).toBe(0);
  });

  it('allows ≈ 92 € a week for Lebensmittel on 10 December (288 € over 22 days)', () => {
    expect(perWeek(euro(288), '2026-12-10')).toBe(euro(92));
    expect(formatEuroWhole(perWeek(euro(116), '2026-12-10'))).toBe('37 €');
    expect(formatEuroWhole(perWeek(euro(103), '2026-12-10'))).toBe('33 €');
  });
});

describe('Withdrawing cash', () => {
  it('changes neither the sum of account and wallet nor any pot', () => {
    const before = exampleDecember10();
    const after = addBooking(before, { date: '2026-12-10', amount: euro(300), kind: 'withdrawal', till: 'account' }, '2026-12-10T13:00:00Z');
    const b0 = balances(before);
    const b1 = balances(after);
    expect(b1.total).toBe(b0.total);
    expect(b1.account).toBe(b0.account - euro(300));
    expect(b1.cash).toBe(b0.cash + euro(300));
    const m0 = openMonth(before)!;
    const m1 = openMonth(after)!;
    for (const p of POTS) expect(potRest(after, m1, potId(after, p))).toBe(potRest(before, m0, potId(before, p)));
    expect(savedTotal(after)).toBe(savedTotal(before));
    expect(checksum(after).diff).toBe(0);
  });

  it('is always taken from the account, whatever till is passed', () => {
    const h = addBooking(exampleDecember10(), { date: '2026-12-10', amount: euro(50), kind: 'withdrawal', till: 'cash' }, 'x');
    expect(h.bookings.at(-1)!.till).toBe('account');
  });
});

describe('Closing December', () => {
  it('shows 4.657,00 € on the account by the app after the salary of 3.512,00 €', () => {
    const h = exampleDecemberEnd();
    expect(balances(h).account).toBe(euro(4657));
    expect(balances(h).cash).toBe(euro(20.5));
    expect(freeMoney(h, openMonth(h)!)).toBe(euro(3512));
    expect(checksum(h).diff).toBe(0);
  });

  it('books −5,50 € as adjustment under Unvorhergesehenes when the bank shows 4.651,50 €', () => {
    const h = exampleDecemberEnd();
    const preview = previewClose(h, { actual: { accounts: { [mainAccount(h)!.id]: euro(4651.5) }, cash: euro(20.5) }, leftovers: {}, date: '2026-12-31' });
    expect(preview.difference).toEqual({ accounts: { [mainAccount(h)!.id]: euro(-5.5) }, cash: 0 });
    expect(preview.rests.map((r) => [r.pot.name, r.rest])).toEqual([
      ['Lebensmittel', euro(12)],
      ['Tanken', euro(38)],
      ['Haushalt', euro(41)],
      ['Unvorhergesehenes', euro(89)],
    ]);
    const closed = exampleDecemberClosed();
    const adj = closed.bookings.filter((b) => b.adjustment);
    expect(adj).toHaveLength(1);
    expect(adj[0]!.amount).toBe(euro(5.5));
    expect(adj[0]!.potId).toBe(potId(closed, 'Unvorhergesehenes'));
    expect(balances(closed).account).toBe(euro(4651.5));
  });

  it('takes 139 € along, puts 41 € aside for Urlaub, and leaves 3.512,00 € for January', () => {
    const h = exampleDecemberClosed();
    const dec = h.months.find((m) => m.id === '2026-12')!;
    expect(dec.status).toBe('closed');
    const carry = dec.closing!.carry;
    expect(Object.values(carry).reduce((a, b) => a + b, 0)).toBe(euro(139));
    expect(carry[potId(h, 'Lebensmittel')]).toBe(euro(12));
    expect(carry[potId(h, 'Tanken')]).toBe(euro(38));
    expect(carry[potId(h, 'Unvorhergesehenes')]).toBe(euro(89));
    expect(dec.closing!.saved).toEqual([{ potId: potId(h, 'Haushalt'), targetId: potId(h, 'Urlaub'), amount: euro(41) }]);
    expect(savingsBalance(h, potId(h, 'Urlaub'))).toBe(euro(641));
    expect(nextToPlan(h)!.available).toBe(euro(3512));
    expect(formatEuro(nextToPlan(h)!.available)).toBe('3.512,00 €');
    // Between the close and the plan everything is still accounted for.
    expect(checksum(h).diff).toBe(0);
  });

  it('locks the closed month', () => {
    const h = exampleDecemberClosed();
    expect(openMonth(h)).toBeUndefined();
    expect(() => addBooking(h, { date: '2026-12-31', amount: 100, kind: 'expense', till: 'cash', potId: potId(h, 'Haushalt') }, 'x')).toThrow();
  });
});

describe('Planning January', () => {
  const h = exampleDecemberClosed();
  const draft = draftPlan(h)!;

  it('puts the Kfz-Versicherung (412 €) into January: fixed costs 1.662 €', () => {
    expect(draft.month).toBe('2027-01');
    expect(draft.fixed.reduce((a, f) => a + f.amount, 0)).toBe(euro(1662));
    expect(draft.fixed.some((f) => f.name === 'Kfz-Versicherung')).toBe(true);
  });

  it('averages October to December: 888 / 254 / 115 / 37', () => {
    const avg = averages(h, 3, '2027-01');
    expect(avg.months).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(POTS.map((p) => formatEuroWhole(avg.byPot[potId(h, p)]!))).toEqual(['888 €', '254 €', '115 €', '37 €']);
  });

  it('leaves 0,00 € free with giving 300, fixed 1.662, pots 1.400, Urlaub 150', () => {
    const plan = { ...draft, giving: euro(300), plans: { ...draft.plans }, rates: { ...draft.rates } };
    const values = [890, 300, 120, 90];
    POTS.forEach((p, i) => (plan.plans[potId(h, p)] = euro(values[i]!)));
    plan.rates[potId(h, 'Urlaub')] = euro(150);
    plan.rates[potId(h, 'Rücklage')] = 0;
    const s = summarizePlan(nextToPlan(h)!.available, plan);
    expect(s.giving).toBe(euro(300));
    expect(s.fixed).toBe(euro(1662));
    expect(s.pots).toBe(euro(1400));
    expect(s.rates).toBe(euro(150));
    expect(s.distributed).toBe(euro(3512));
    expect(formatEuro(s.free)).toBe('0,00 €');
  });

  it('needs 144 € a month for Urlaub from January to June (859 € open)', () => {
    const urlaub = h.pots.find((p) => p.name === 'Urlaub')!;
    expect(neededRate(h, urlaub, '2027-01')).toBe(euro(144));
  });

  it('releases January: given first, Urlaub +150, the rests carried in, and it adds up', () => {
    const jan = exampleJanuary();
    const m = openMonth(jan)!;
    expect(m.id).toBe('2027-01');
    expect(potRest(jan, m, potId(jan, 'Lebensmittel'))).toBe(euro(902));
    expect(potRest(jan, m, potId(jan, 'Haushalt'))).toBe(euro(120));
    expect(potRest(jan, m, potId(jan, 'Unvorhergesehenes'))).toBe(euro(179));
    expect(savingsBalance(jan, potId(jan, 'Urlaub'))).toBe(euro(791));
    expect(jan.bookings.filter((b) => b.giving && b.month === '2027-01')).toHaveLength(1);
    expect(openFixedTotal(jan, m)).toBe(euro(1662));
    expect(checksum(jan).diff).toBe(0);
  });
});

describe('A pot over the plan', () => {
  it('is made up from the next month instead of being carried as debt', () => {
    const h = exampleNovember();
    const nov = h.months.find((m) => m.id === '2026-11')!;
    expect(nov.closing!.covered[potId(h, 'Lebensmittel')]).toBe(euro(-15));
    expect(nov.closing!.carry[potId(h, 'Lebensmittel')]).toBeUndefined();
    expect(nov.closing!.nextAvailable).toBe(euro(3170));
  });
});
