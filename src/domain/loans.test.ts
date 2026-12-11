/**
 * Loans and instalment plans (0.7.0): a fixed cost whose rate repays a debt.
 * The rate is confirmed like every debit; repaid and open follow from it.
 */
import { describe, expect, it } from 'vitest';
import { addFixedCost, addFixedToOpenMonth, confirmFixed, RuleError, setLoanOpen, updateFixedCost, type FixedCostInput } from './actions';
import { makeBackup, readBackup } from './backup';
import { exampleDecember10 } from './example';
import { checksum, fixedDue, loanStatus, loans } from './ledger';
import type { Household } from './model';
import { euro } from './money';

const car: FixedCostInput = {
  name: 'Autokredit',
  amount: euro(250),
  day: 1,
  rhythm: 'monthly',
  loan: { total: euro(6000), repaidBefore: euro(1000), start: '2025-01' },
};

function withLoan(input: FixedCostInput = car): { h: Household; id: string } {
  const r = addFixedCost(exampleDecember10(), input, 'n');
  return { h: r.household, id: r.fixedCost.id };
}

describe('a loan', () => {
  it('starts with what was repaid before', () => {
    const { h, id } = withLoan();
    const s = loanStatus(h, h.fixedCosts.find((f) => f.id === id)!)!;
    expect(s.repaid).toBe(euro(1000));
    expect(s.open).toBe(euro(5000));
    expect(s.rates).toBe(0);
  });

  it('every confirmed rate is repaid; the check sum still holds', () => {
    let { h, id } = withLoan();
    h = addFixedToOpenMonth(h, id);
    h = confirmFixed(h, id, { date: '2026-12-01' }, 'n');
    const s = loans(h)[0]!;
    expect(s.repaid).toBe(euro(1250));
    expect(s.open).toBe(euro(4750));
    expect(s.rates).toBe(1);
    expect(checksum(h).diff).toBe(0);
  });

  it('without a last month reckons the end from what is open and the rate', () => {
    const { h } = withLoan();
    const s = loans(h, '2027-01')[0]!;
    // 5.000 € at 250 €: 20 rates from January 2027.
    expect(s.end).toBe('2028-08');
    expect(s.endReckoned).toBe(true);
  });

  it('falls due only from its first to its last month', () => {
    const { h } = withLoan({ ...car, loan: { ...car.loan!, start: '2027-02', end: '2027-04' } });
    const names = (m: string) => fixedDue(h.fixedCosts, m).map((f) => f.name);
    expect(names('2027-01')).not.toContain('Autokredit');
    expect(names('2027-02')).toContain('Autokredit');
    expect(names('2027-04')).toContain('Autokredit');
    expect(names('2027-05')).not.toContain('Autokredit');
  });

  it('is set to the bank statement when interest makes the rates repay less', () => {
    let { h, id } = withLoan({ ...car, loan: { ...car.loan!, interest: 4.9 } });
    h = addFixedToOpenMonth(h, id);
    h = confirmFixed(h, id, { date: '2026-12-01' }, 'n');
    h = setLoanOpen(h, id, euro(4800));
    const f = h.fixedCosts.find((x) => x.id === id)!;
    expect(loanStatus(h, f)!.open).toBe(euro(4800));
    expect(f.loan!.repaidBefore).toBe(euro(1000));
    expect(f.loan!.correction).toBe(euro(-50));
    // Changing the rate later keeps the statement.
    h = updateFixedCost(h, id, { ...car, amount: euro(260), loan: f.loan });
    expect(loanStatus(h, h.fixedCosts.find((x) => x.id === id)!)!.open).toBe(euro(4800));
  });

  it('can be taken away from the fixed cost', () => {
    let { h, id } = withLoan();
    h = updateFixedCost(h, id, { ...car, loan: undefined });
    expect(h.fixedCosts.find((x) => x.id === id)!.loan).toBeUndefined();
    expect(loans(h)).toEqual([]);
  });

  it('refuses what does not fit', () => {
    const bad = (loan: Partial<NonNullable<FixedCostInput['loan']>>) => () => withLoan({ ...car, loan: { ...car.loan!, ...loan } });
    expect(bad({ total: 0 })).toThrow(RuleError);
    expect(bad({ repaidBefore: euro(7000) })).toThrow('Schon abbezahlt kann nicht mehr sein als der Betrag insgesamt.');
    expect(bad({ end: '2024-12' })).toThrow('Die letzte Rate liegt nach der ersten.');
    expect(bad({ interest: -1 })).toThrow(RuleError);
  });

  it('stays in the backup', () => {
    const { h } = withLoan({ ...car, loan: { ...car.loan!, end: '2028-08', interest: 3.5 } });
    expect(readBackup(JSON.stringify(makeBackup(h, 'n', '0.7.0')))).toEqual(h);
  });
});
