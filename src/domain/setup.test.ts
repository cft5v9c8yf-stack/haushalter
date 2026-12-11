import { describe, expect, it } from 'vitest';
import { balances, checksum, fixedStatus, freeMoney, openMonth, potRest, savingsBalance } from './ledger';
import { euro } from './money';
import { previewSetup, setupHousehold, type SetupInput } from './setup';

const input: SetupInput = {
  today: '2026-12-10',
  giving: euro(300),
  givenThisMonth: true,
  fixed: [
    { name: 'Miete', amount: euro(850), day: 1, rhythm: 'monthly', paidThisMonth: true },
    { name: 'Vereine und Abos', amount: euro(40), day: 15, rhythm: 'monthly', paidThisMonth: false },
    { name: 'Kfz-Versicherung', amount: euro(412), day: 2, rhythm: 'yearly', month: 1, paidThisMonth: false },
  ],
  pots: [
    { name: 'Lebensmittel', plan: euro(900), spent: euro(612) },
    { name: 'Unvorhergesehenes', plan: euro(140), spent: 0, buffer: true },
  ],
  savings: [
    { name: 'Urlaub', kind: 'goal', saved: euro(600), target: euro(1500), targetMonth: '2027-07', rate: euro(150) },
    { name: 'Rücklage', kind: 'reserve', saved: euro(380), rate: 0 },
  ],
  accounts: [{ name: 'Girokonto', balance: euro(1500) }],
  cash: euro(46.4),
};

describe('setup in the middle of a month', () => {
  const h = setupHousehold(input, '2026-12-10T08:00:00Z');
  const month = openMonth(h)!;

  it('keeps the balances exactly as entered', () => {
    expect(balances(h).account).toBe(euro(1500));
    expect(balances(h).cash).toBe(euro(46.4));
  });

  it('takes what was already spent off the pot', () => {
    const lm = h.pots.find((p) => p.name === 'Lebensmittel')!;
    expect(potRest(h, month, lm.id)).toBe(euro(288));
  });

  it('knows which fixed costs are paid and leaves the yearly one of January out of December', () => {
    expect(fixedStatus(h, month).map((s) => [s.item.name, s.state])).toEqual([
      ['Miete', 'paid'],
      ['Vereine und Abos', 'open'],
    ]);
  });

  it('records the giving as given on the 1st', () => {
    const g = h.bookings.find((b) => b.giving)!;
    expect(g.date).toBe('2026-12-01');
    expect(g.amount).toBe(euro(300));
  });

  it('puts the savings aside', () => {
    expect(savingsBalance(h, h.pots.find((p) => p.name === 'Urlaub')!.id)).toBe(euro(600));
  });

  it('keeps what is in no pot as not yet distributed, and adds up', () => {
    // 1.546,40 on hand − 980 saved − 428 rests − 40 open = 98,40 not distributed.
    expect(previewSetup(input).notDistributed).toBe(euro(98.4));
    expect(freeMoney(h, month)).toBe(euro(98.4));
    expect(checksum(h).diff).toBe(0);
  });

  it('marks the pot for the unforeseen', () => {
    expect(h.pots.filter((p) => p.buffer).map((p) => p.name)).toEqual(['Unvorhergesehenes']);
  });

  it('works also when more is planned than is there (not distributed below 0)', () => {
    const tight = setupHousehold({ ...input, accounts: [{ name: 'Girokonto', balance: euro(1000) }] }, 'x');
    expect(freeMoney(tight, openMonth(tight)!)).toBe(euro(-401.6));
    expect(checksum(tight).diff).toBe(0);
  });

  it('refuses a pot without a name', () => {
    expect(() => setupHousehold({ ...input, pots: [{ name: ' ', plan: 0, spent: 0 }] }, 'x')).toThrow('Namen');
  });
});
