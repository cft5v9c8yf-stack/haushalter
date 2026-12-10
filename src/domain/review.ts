/**
 * Looking back: what the running pots took month by month, only from closed
 * months (averages never count a running month), and what was given in a year.
 */
import { formatNumeric, monthParts, type MonthId } from './dates';
import { closedMonths, givenInYear, potRest, potSpent, potsOfMonth } from './ledger';
import type { Household, Month, Pot } from './model';
import { formatEuro, sum, type Cents } from './money';

export type ReviewRange = '3' | '6' | 'year';

/** The closed months of the range: the last 3 or 6, or those of the year of the last closed month. */
export function reviewMonths(h: Household, range: ReviewRange): Month[] {
  const closed = closedMonths(h);
  if (range === 'year') {
    const last = closed.at(-1);
    if (!last) return [];
    const year = monthParts(last.id)[0];
    return closed.filter((m) => monthParts(m.id)[0] === year);
  }
  return closed.slice(-Number(range));
}

export interface ReviewCell {
  month: MonthId;
  spent: Cents;
  /** More was spent than was in the pot that month (plan and carried). Shown neutral, with an asterisk. */
  over: boolean;
}

export interface ReviewRow {
  pot: Pot;
  cells: ReviewCell[];
  average: Cents;
}

export interface Review {
  months: Month[];
  rows: ReviewRow[];
  /** All running pots together, per month. */
  totals: { month: MonthId; spent: Cents }[];
  average: Cents;
}

export function review(h: Household, range: ReviewRange): Review {
  const months = reviewMonths(h, range);
  const ids = new Set<string>();
  const pots: Pot[] = [];
  for (const m of months)
    for (const p of potsOfMonth(h, m))
      if (!ids.has(p.id)) {
        ids.add(p.id);
        pots.push(p);
      }
  pots.sort((a, b) => a.order - b.order);
  const rows = pots.map((pot) => {
    const cells = months.map((m) => ({ month: m.id, spent: potSpent(h, m.id, pot.id), over: potRest(h, m, pot.id) < 0 }));
    const average = months.length ? Math.round(sum(cells.map((c) => c.spent)) / months.length) : 0;
    return { pot, cells, average };
  });
  const totals = months.map((m, i) => ({ month: m.id, spent: sum(rows.map((r) => r.cells[i]!.spent)) }));
  const average = months.length ? Math.round(sum(totals.map((t) => t.spent)) / months.length) : 0;
  return { months, rows, totals, average };
}

/** The years in which something was given, newest first. */
export function givingYears(h: Household): number[] {
  const years = new Set(h.bookings.filter((b) => b.giving && b.kind === 'expense').map((b) => Number(b.date.slice(0, 4))));
  return [...years].sort((a, b) => b - a);
}

/** The list of what was given in a year, for the tax return: date, amount, note; separated by semicolons. */
export function givingCsv(h: Household, year: number): string {
  const items = givenInYear(h, year);
  const lines = ['Datum;Betrag;Vermerk'];
  for (const b of items) lines.push(`${formatNumeric(b.date)};${formatEuro(b.amount).replace(/ /g, ' ')};${(b.note ?? 'Spende').replace(/;/g, ',')}`);
  lines.push(`Zusammen;${formatEuro(sum(items.map((b) => b.amount))).replace(/ /g, ' ')};`);
  return `${lines.join('\r\n')}\r\n`;
}
