/**
 * The figures of the planning assistant (0.6.0) with the concept's numbers:
 * December closed, January to plan.
 */
import { describe, expect, it } from 'vitest';
import { exampleDecemberClosed } from './example';
import { givingBookings, lastClosedMonth } from './ledger';
import { euro } from './money';
import { draftPlan, nextToPlan, releaseMonth, summarizePlan, type PlanInput } from './monthFlow';
import { givingShare, lookBack, planChanges, reserveOrientation } from './planning';

const dec = () => exampleDecemberClosed();

describe('looking back on December', () => {
  it('states the facts: income, given, saved, and what each pot took', () => {
    const h = dec();
    const b = lookBack(h, lastClosedMonth(h)!);
    expect(b.income).toBe(euro(3512));
    expect(b.given).toBe(euro(300));
    expect(b.saved).toBeGreaterThan(0);
    expect(b.pots.map((p) => p.pot.name)).toContain('Lebensmittel');
    for (const p of b.pots) expect(p.budget).toBeGreaterThanOrEqual(0);
  });
});

describe('the share given', () => {
  it('is information with one decimal, none without income', () => {
    expect(givingShare(euro(300), euro(3512))).toBe('8,5 %');
    expect(givingShare(euro(350), euro(3500))).toBe('10 %');
    expect(givingShare(euro(300), 0)).toBeUndefined();
    expect(givingShare(0, euro(3000))).toBeUndefined();
  });
});

describe('orientation for the reserve', () => {
  it('is three months of fixed costs (yearly spread) and pots, in hundreds', () => {
    const h = dec();
    const v = reserveOrientation(h, draftPlan(h)!);
    expect(v % 10000).toBe(0);
    expect(v).toBeGreaterThan(euro(3000));
  });
});

describe('the short form', () => {
  it('names the yearly fixed cost that comes in January', () => {
    const h = dec();
    const plan = draftPlan(h)!;
    expect(planChanges(h, plan, nextToPlan(h)!.available).join(' ')).toContain('Kfz-Versicherung kommt dazu (einmal im Jahr)');
  });

  it('with last month’s values leaves free what is not yet placed', () => {
    const h = dec();
    const s = summarizePlan(nextToPlan(h)!.available, draftPlan(h)!);
    expect(s.distributed + s.free).toBe(euro(3512));
  });
});

describe('giving to recipients', () => {
  function janPlan(): PlanInput {
    const h = dec();
    const plan = draftPlan(h)!;
    const s = summarizePlan(nextToPlan(h)!.available, plan);
    // Place what is free with the reserve, or take it from the first pot.
    const reserve = h.pots.find((p) => p.kind === 'reserve')!;
    if (s.free >= 0) plan.rates[reserve.id] = (plan.rates[reserve.id] ?? 0) + s.free;
    else {
      const first = Object.keys(plan.plans)[0]!;
      plan.plans[first]! += s.free;
    }
    return plan;
  }

  it('books one gift per recipient, each with its name', () => {
    const h = dec();
    const plan = { ...janPlan(), givingTo: [{ name: 'Gemeinde', amount: euro(250) }, { name: 'Mission', amount: euro(50) }] };
    const next = releaseMonth(h, plan, 'n');
    const gifts = givingBookings(next, '2027-01');
    expect(gifts.map((b) => [b.note, b.amount])).toEqual([
      ['Gemeinde', euro(250)],
      ['Mission', euro(50)],
    ]);
    expect(gifts.every((b) => b.date === '2027-01-01')).toBe(true);
    // Next time the recipients come along.
    expect(draftPlan({ ...next, months: next.months.map((m) => (m.id === '2027-01' ? { ...m, status: 'closed' as const, closing: lastClosedMonth(h)!.closing } : m)) })!.givingTo).toEqual(plan.givingTo);
  });

  it('must add up to the giving', () => {
    const plan = { ...janPlan(), givingTo: [{ name: 'Gemeinde', amount: euro(200) }] };
    expect(() => releaseMonth(dec(), plan, 'n')).toThrow('Die Empfänger ergeben zusammen nicht die Spende.');
  });

  it('needs a name for each', () => {
    const plan = { ...janPlan(), givingTo: [{ name: ' ', amount: euro(300) }] };
    expect(() => releaseMonth(dec(), plan, 'n')).toThrow('Jeder Empfänger der Spende braucht einen Namen.');
  });

  it('without recipients stays one gift, as before', () => {
    const next = releaseMonth(dec(), janPlan(), 'n');
    expect(givingBookings(next, '2027-01')).toHaveLength(1);
  });
});

describe('thanks', () => {
  it('is kept with the month looked back on', () => {
    const h = dec();
    const plan: PlanInput = { ...draftPlan(h)!, thanks: '  Für das tägliche Brot.  ' };
    const s = summarizePlan(nextToPlan(h)!.available, plan);
    const reserve = h.pots.find((p) => p.kind === 'reserve')!;
    if (s.free >= 0) plan.rates[reserve.id] = (plan.rates[reserve.id] ?? 0) + s.free;
    else plan.plans[Object.keys(plan.plans)[0]!]! += s.free;
    const next = releaseMonth(h, plan, 'n');
    expect(next.months.find((m) => m.id === '2026-12')!.thanks).toBe('Für das tägliche Brot.');
  });
});
