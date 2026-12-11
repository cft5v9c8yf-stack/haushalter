/**
 * Figures for the planning assistant (0.6.0): looking back on the closed
 * month, the share given, an orientation for the reserve, and what is
 * different from last month for the short form. Pure functions; nothing here
 * changes the household.
 */
import { monthName } from './dates';
import { givingBookings, lastClosedMonth, potBudget, potSpent, potsOfMonth } from './ledger';
import type { Household, Month, Pot } from './model';
import { formatEuro, sum, type Cents } from './money';
import type { PlanInput } from './monthFlow';

export interface LookBack {
  month: Month;
  /** Income that came in, without adjustments. */
  income: Cents;
  given: Cents;
  /** Put aside in the month: the rates and the rests saved at the close. */
  saved: Cents;
  pots: { pot: Pot; spent: Cents; budget: Cents }[];
}

/** The closed month, as facts: no judgement, nothing marked. */
export function lookBack(h: Household, month: Month): LookBack {
  const income = sum(h.bookings.filter((b) => b.month === month.id && b.kind === 'income' && !b.adjustment).map((b) => b.amount));
  const given = sum(givingBookings(h, month.id).map((b) => b.amount));
  const saved = sum(h.savings.filter((m) => m.month === month.id && m.amount > 0 && m.source !== 'start').map((m) => m.amount));
  const pots = potsOfMonth(h, month).map((pot) => ({ pot, spent: potSpent(h, month.id, pot.id), budget: potBudget(month, pot.id) }));
  return { month, income, given, saved, pots };
}

/** The giving as a share of the income, "8,5 %"; only as information. None without income. */
export function givingShare(giving: Cents, income: Cents): string | undefined {
  if (income <= 0 || giving <= 0) return undefined;
  const pct = Math.round((giving / income) * 1000) / 10;
  return `${pct.toLocaleString('de-DE', { maximumFractionDigits: 1 })} %`;
}

/**
 * An orientation for the reserve: three months of what the house needs, the
 * fixed costs (yearly ones spread over the year) and the pots as planned.
 * Rounded to 100 €. Not a goal; only shown.
 */
export function reserveOrientation(h: Household, plan: PlanInput, months = 3): Cents {
  const fixed = sum(h.fixedCosts.filter((f) => !f.archived).map((f) => (f.rhythm === 'yearly' ? f.amount / 12 : f.amount)));
  const pots = sum(Object.values(plan.plans));
  return Math.round(((fixed + pots) * months) / 10000) * 10000;
}

/** What is different from the month before, in short sentences: for the short form. */
export function planChanges(h: Household, plan: PlanInput, available: Cents): string[] {
  const last = lastClosedMonth(h);
  if (!last) return [];
  const out: string[] = [];
  const lastAvailable = sum(Object.values(last.plans)) + sum(Object.values(last.rates)) + last.giving + sum(last.fixed.map((f) => f.amount));
  if (available !== lastAvailable)
    out.push(
      available > lastAvailable
        ? `Zum Verteilen sind ${formatEuro(available - lastAvailable)} mehr da als im ${monthName(last.id)} verteilt.`
        : `Zum Verteilen sind ${formatEuro(lastAvailable - available)} weniger da als im ${monthName(last.id)} verteilt.`,
    );
  const before = new Map(last.fixed.map((f) => [f.fixedCostId, f]));
  for (const f of plan.fixed) {
    const was = before.get(f.fixedCostId);
    const yearly = h.fixedCosts.find((x) => x.id === f.fixedCostId)?.rhythm === 'yearly';
    if (!was) out.push(`${f.name} kommt dazu${yearly ? ' (einmal im Jahr)' : ''}: ${formatEuro(f.amount)}.`);
    else if (was.amount !== f.amount) out.push(`${f.name}: ${formatEuro(f.amount)} statt ${formatEuro(was.amount)}.`);
  }
  const now = new Set(plan.fixed.map((f) => f.fixedCostId));
  for (const f of last.fixed) if (!now.has(f.fixedCostId)) out.push(`${f.name} fällt diesmal weg.`);
  return out;
}
